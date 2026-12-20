import { defineConfig } from "drizzle-kit";

const sqlHost = process.env["SQL_HOST"];
const sqlDbName = process.env["SQL_DB_NAME"];
const user = process.env["SQL_ADMIN_USER"] ?? process.env["SQL_USER"];
const password = process.env["SQL_ADMIN_PASSWORD"] ?? process.env["SQL_PASSWORD"];

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  schemaFilter: ["public"],
  dbCredentials:
    sqlHost && sqlDbName && user && password
      ? {
          host: sqlHost,
          user,
          password,
          database: sqlDbName,
          ssl: false,
        }
      : {
          host: "localhost",
          user: "postgres",
          password: "",
          database: "medilo",
          ssl: false,
        },
  verbose: true,
  strict: true,
});
