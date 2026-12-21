import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { drizzle as drizzleNodePg } from "drizzle-orm/node-postgres";
import type { PgliteDatabase } from "drizzle-orm/pglite";
import { Pool } from "pg";
import type { SqlConfig } from "../config/env";
import * as schema from "./schema";

const require = createRequire(import.meta.url);

export type Database = PgliteDatabase<typeof schema>;

export interface DatabaseHandle {
  db: Database;
  mode: "cloudsql" | "pglite";
  close: () => Promise<void>;
}

export type CreateDatabaseInput =
  | string
  | {
      dataDir: string;
      sql?: SqlConfig | null;
    };

export function createDatabase(input: CreateDatabaseInput): DatabaseHandle {
  const options = typeof input === "string" ? { dataDir: input, sql: null } : input;

  if (options.sql) {
    const pool = new Pool({
      host: options.sql.host,
      user: options.sql.user,
      password: options.sql.password,
      database: options.sql.database,
      ssl: false,
      max: 10,
      connectionTimeoutMillis: 15_000,
    });
    pool.on("error", (err) => {
      console.error("[db] unexpected error on idle Cloud SQL pool client:", err);
    });
    const db = drizzleNodePg(pool, { schema }) as unknown as Database;
    return {
      db,
      mode: "cloudsql",
      close: async () => {
        await pool.end();
      },
    };
  }

  const isMemory = options.dataDir.startsWith("memory://");
  if (!isMemory) {
    mkdirSync(resolve(options.dataDir), { recursive: true });
  }
  const { PGlite } = require("@electric-sql/pglite") as typeof import("@electric-sql/pglite");
  const { drizzle: drizzlePglite } = require("drizzle-orm/pglite") as typeof import("drizzle-orm/pglite");
  const client = new PGlite(isMemory ? options.dataDir : resolve(options.dataDir));
  const db = drizzlePglite(client, { schema });
  return {
    db,
    mode: "pglite",
    close: async () => {
      await client.close();
    },
  };
}
