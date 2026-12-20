import "../config/load-env";
import { fileURLToPath } from "node:url";
import { loadConfig } from "../config/env";
import { createDatabase, type Database } from "./client";

const migrationsFolder = fileURLToPath(new URL("../../drizzle", import.meta.url));

export async function runMigrations(db: Database): Promise<void> {
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  await migrate(db, { migrationsFolder });
}

async function main(): Promise<void> {
  const config = loadConfig();
  const handle = createDatabase({ dataDir: config.dataDir, sql: config.sql });
  try {
    if (handle.mode === "cloudsql") {
      console.log("[db] Cloud SQL schema is managed via drizzle-kit push (UpdateSchema); skipping PGlite migrator");
      return;
    }
    await runMigrations(handle.db);
    console.log(`[db] migrations applied to ${config.dataDir}`);
  } finally {
    await handle.close();
  }
}

const isDirectRun = process.argv[1]?.replace(/\\/g, "/").endsWith("/src/db/migrate.ts");
if (isDirectRun) {
  main().catch((error) => {
    console.error("[db] migration failed:", error);
    process.exitCode = 1;
  });
}
