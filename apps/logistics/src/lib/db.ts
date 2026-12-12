import { createDb, type Database } from "@skateshop/db";
import { Pool } from "pg";

const globalForLogisticsDb = globalThis as {
  logisticsPool?: Pool;
  logisticsDb?: Database;
};

/** Returns a lazily initialized Drizzle client for the Rich Logistics portal. */
export function getLogisticsDb(): Database {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured.");
  }

  globalForLogisticsDb.logisticsPool ??= new Pool({
    connectionString,
    max: 5,
  });
  globalForLogisticsDb.logisticsDb ??= createDb(
    globalForLogisticsDb.logisticsPool,
  );
  return globalForLogisticsDb.logisticsDb;
}
