import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle, type PgliteDatabase } from "drizzle-orm/pglite";
import * as schema from "./schema";

export type Database = PgliteDatabase<typeof schema>;

export interface DatabaseHandle {
  db: Database;
  client: PGlite;
  close: () => Promise<void>;
}

/**
 * Creates an embedded PostgreSQL database. PGlite runs the real PostgreSQL
 * engine compiled to WebAssembly, so the SQL and constraints are PostgreSQL.
 *
 * Pass "memory://" for tests, or a directory path for persistent local data.
 */
export function createDatabase(dataDir: string): DatabaseHandle {
  const isMemory = dataDir.startsWith("memory://");
  if (!isMemory) {
    // PGlite creates the leaf directory but not its parents.
    mkdirSync(resolve(dataDir), { recursive: true });
  }
  const client = new PGlite(isMemory ? dataDir : resolve(dataDir));
  const db = drizzle(client, { schema });
  return {
    db,
    client,
    close: async () => {
      await client.close();
    },
  };
}
