import Redis from "ioredis";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetSeconds: number;
}

const globalForRedis = globalThis as {
  redisClient?: Redis | null;
  redisUrl?: string;
};

const fallbackHits = new Map<string, number[]>();

/** Returns a lazily connected ioredis client when REDIS_URL is set, or null. */
export function getRedisClient(): Redis | null {
  const url = process.env.REDIS_URL?.trim();
  if (!url) return null;

  if (globalForRedis.redisClient && globalForRedis.redisUrl === url) {
    return globalForRedis.redisClient;
  }

  const client = new Redis(url, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    connectTimeout: 1_500,
    enableOfflineQueue: false,
    retryStrategy: (times) => (times > 2 ? null : Math.min(times * 200, 1_000)),
  });
  client.on("error", () => {
    // Keep app requests alive when ElastiCache or local Redis is unreachable.
  });

  globalForRedis.redisClient = client;
  globalForRedis.redisUrl = url;
  return client;
}

function checkFallbackRateLimit(
  key: string,
  limit: number,
  windowSec: number,
): RateLimitResult {
  const now = Date.now();
  const windowMs = windowSec * 1_000;
  const cutoff = now - windowMs;
  const recent = (fallbackHits.get(key) ?? []).filter((ts) => ts > cutoff);

  if (recent.length >= limit) {
    fallbackHits.set(key, recent);
    const oldest = recent[0] ?? now;
    const resetSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1_000));
    return { allowed: false, remaining: 0, resetSeconds };
  }

  recent.push(now);
  fallbackHits.set(key, recent);
  return {
    allowed: true,
    remaining: Math.max(0, limit - recent.length),
    resetSeconds: windowSec,
  };
}

/** Enforces a per-key rate limit in Redis/Valkey with an in-memory fallback. */
export async function checkChatRateLimit(
  identifier: string,
  limit = 15,
  windowSec = 60,
): Promise<RateLimitResult> {
  const client = getRedisClient();
  const redisKey = `richmart:ratelimit:chat:${identifier}`;

  if (client) {
    try {
      if (client.status === "wait") {
        await client.connect();
      }
      const count = await client.incr(redisKey);
      if (count === 1) {
        await client.expire(redisKey, windowSec);
      }
      const ttl = await client.ttl(redisKey);
      const resetSeconds = ttl > 0 ? ttl : windowSec;
      return {
        allowed: count <= limit,
        remaining: Math.max(0, limit - count),
        resetSeconds,
      };
    } catch {
      // Fall back to in-memory limiting if Redis is temporarily unavailable.
    }
  }

  return checkFallbackRateLimit(identifier, limit, windowSec);
}

/** Reads a cached JSON payload from Redis/Valkey, returning null on miss or error. */
export async function getCachedJson<T>(key: string): Promise<T | null> {
  const client = getRedisClient();
  if (!client) return null;

  try {
    if (client.status === "wait") {
      await client.connect();
    }
    const raw = await client.get(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/** Stores a JSON payload in Redis/Valkey with a TTL in seconds. */
export async function setCachedJson(
  key: string,
  value: unknown,
  ttlSec = 120,
): Promise<void> {
  const client = getRedisClient();
  if (!client) return;

  try {
    if (client.status === "wait") {
      await client.connect();
    }
    await client.set(key, JSON.stringify(value), "EX", ttlSec);
  } catch {
    // Cache writes are best-effort and never block the response.
  }
}

/** Deletes cached catalog search entries for a store using non-blocking SCAN. */
export async function invalidateSearchCache(storeSlug: string): Promise<void> {
  const client = getRedisClient();
  if (!client) return;

  try {
    if (client.status === "wait") {
      await client.connect();
    }
    let cursor = "0";
    const pattern = `richmart:search:${storeSlug}:*`;
    do {
      const [nextCursor, keys] = await client.scan(
        cursor,
        "MATCH",
        pattern,
        "COUNT",
        100,
      );
      cursor = nextCursor;
      if (keys.length > 0) {
        await client.del(...keys);
      }
    } while (cursor !== "0");
  } catch {
    // Invalidation is best-effort when Redis is unreachable.
  }
}
