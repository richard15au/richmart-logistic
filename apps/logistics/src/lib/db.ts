import {
  createDb,
  createPool,
  type Database,
  type DatabasePool,
} from "@skateshop/db";

const globalForLogisticsDb = globalThis as {
  logisticsPool?: DatabasePool;
  logisticsDb?: Database;
};

/** Returns a lazily initialized Drizzle client for the Rich Logistics portal. */
export function getLogisticsDb(): Database {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured.");
  }

  globalForLogisticsDb.logisticsPool ??= createPool(connectionString, {
    max: 5,
  });
  globalForLogisticsDb.logisticsDb ??= createDb(
    globalForLogisticsDb.logisticsPool,
  );
  return globalForLogisticsDb.logisticsDb;
}
