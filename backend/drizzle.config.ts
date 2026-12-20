import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: {
    // Only used by drizzle-kit studio/push. Migrations are applied by src/db/migrate.ts
    // through the embedded PGlite client or a hosted PostgreSQL connection.
    url: process.env.DATABASE_URL ?? "postgres://localhost:5432/swasthya_setu",
  },
  verbose: true,
  strict: true,
});
