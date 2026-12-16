import { migrate } from "drizzle-orm/node-postgres/migrator";

import { getUnpooledDatabaseUrl } from "./env.ts";
import { createDb } from "./index.ts";

const databaseUrl = getUnpooledDatabaseUrl();
const { hostname, port } = new URL(databaseUrl);
const db = createDb(databaseUrl);

try {
  await migrate(db, {
    migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
    migrationsSchema: "skateshop",
  });
  console.log(`Migrations applied on ${hostname}:${port || "5432"}.`);
} finally {
  await db.$client.end();
}
