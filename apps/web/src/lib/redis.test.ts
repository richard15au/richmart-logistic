import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  checkChatRateLimit,
  getCachedJson,
  getRedisClient,
  setCachedJson,
} from "./redis.ts";

describe("redis client and fallback helpers", () => {
  test("returns null client and no-ops cache when REDIS_URL is unset", async () => {
    const prev = process.env.REDIS_URL;
    delete process.env.REDIS_URL;

    try {
      assert.equal(getRedisClient(), null);
      await setCachedJson("richmart:test:key", { ok: true }, 60);
      assert.equal(await getCachedJson("richmart:test:key"), null);
    } finally {
      if (prev !== undefined) process.env.REDIS_URL = prev;
    }
  });

  test("enforces fallback rate limit and reports remaining requests", async () => {
    const prev = process.env.REDIS_URL;
    delete process.env.REDIS_URL;

    try {
      const id = `test-ip-${Date.now()}`;
      const first = await checkChatRateLimit(id, 2, 60);
      const second = await checkChatRateLimit(id, 2, 60);
      const third = await checkChatRateLimit(id, 2, 60);

      assert.equal(first.allowed, true);
      assert.equal(first.remaining, 1);
      assert.equal(second.allowed, true);
      assert.equal(second.remaining, 0);
      assert.equal(third.allowed, false);
      assert.equal(third.remaining, 0);
      assert.ok(third.resetSeconds >= 1);
    } finally {
      if (prev !== undefined) process.env.REDIS_URL = prev;
    }
  });
});
