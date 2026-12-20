import "./config/load-env";
import { loadConfig } from "./config/env";
import { createDatabase } from "./db/client";
import { runMigrations } from "./db/migrate";
import { buildApp } from "./app";

async function main(): Promise<void> {
  const config = loadConfig();
  const handle = createDatabase(config.dataDir);

  try {
    await runMigrations(handle.db);

    const app = await buildApp({ db: handle.db, config });

    const shutdown = async (signal: string) => {
      app.log.info({ signal }, "Shutting down");
      await app.close();
      await handle.close();
      process.exit(0);
    };
    process.once("SIGINT", () => void shutdown("SIGINT"));
    process.once("SIGTERM", () => void shutdown("SIGTERM"));

    await app.listen({ port: config.port, host: "0.0.0.0" });
    app.log.info(
      {
        port: config.port,
        assistant: config.ai.apiKey ? "configured" : "unavailable",
        database: "embedded PostgreSQL (PGlite)",
      },
      "Swasthya Setu API ready",
    );
  } catch (error) {
    console.error("[api] failed to start:", error);
    await handle.close().catch(() => undefined);
    process.exit(1);
  }
}

void main();
