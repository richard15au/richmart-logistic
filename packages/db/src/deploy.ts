if (
  process.env.VERCEL_ENV === "production" ||
  process.env.RUN_DB_MIGRATIONS === "true"
) {
  await import("./migrate.ts");
} else {
  console.log("Skipping migrations outside production deploys.");
}
