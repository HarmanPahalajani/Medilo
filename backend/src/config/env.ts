import { z } from "zod";

export const INTERNAL_API_PORT = 4000;

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.string().optional(),
  WEB_ORIGIN: z.string().default("http://localhost:3000"),
  JWT_SECRET: z.string().optional(),
  SEED_DEMO_ON_START: z.string().optional(),
  SEED_ADMIN_PASSWORD: z.string().optional(),
  SQL_HOST: z.string().optional(),
  SQL_USER: z.string().optional(),
  SQL_PASSWORD: z.string().optional(),
  SQL_DB_NAME: z.string().optional(),
  PGLITE_DATA_DIR: z.string().default("./.data/pgdata"),
  AI_API_KEY: z.string().optional(),
  AI_BASE_URL: z.string().default("https://api.openai.com/v1"),
  AI_MODEL: z.string().default("gpt-4o-mini"),
  OSM_NOMINATIM_URL: z.url().default("https://nominatim.openstreetmap.org"),
  OSM_OVERPASS_URL: z.url().default("https://overpass-api.de/api/interpreter"),
});

export const OSM_CONTACT_EMAIL = "contact@medilo.demo";

export interface SqlConfig {
  host: string;
  user: string;
  password: string;
  database: string;
}

export type AppConfig = {
  nodeEnv: "development" | "test" | "production";
  isProduction: boolean;
  isTest: boolean;
  port: number;
  webOrigin: string;
  allowedOrigins: string[];
  jwtSecret: string;
  seedDemoOnStart: boolean;
  seedAdminPassword: string;
  sql: SqlConfig | null;
  dataDir: string;
  rateLimitDisabled: boolean;
  openStreetMap: {
    nominatimUrl: string;
    overpassUrl: string;
    contactEmail: string | null;
  };
  ai: {
    apiKey: string | null;
    baseUrl: string;
    model: string;
  };
};

const DEV_ONLY_SECRET = "dev-only-medilo-secret-change-before-production";
const DEV_ONLY_ADMIN_PASSWORD = "AdminDemo!2026";

function normalizeOrigin(raw: string): string | null {
  try {
    const url = new URL(raw.trim());
    return url.origin;
  } catch {
    return null;
  }
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    throw new Error(`Invalid environment configuration: ${z.prettifyError(parsed.error)}`);
  }
  const value = parsed.data;
  const isProduction = value.NODE_ENV === "production";
  const isTest = value.NODE_ENV === "test";

  let jwtSecret = value.JWT_SECRET?.trim() ?? "";
  if (jwtSecret.length === 0) {
    if (isProduction) {
      throw new Error("JWT_SECRET is required in production (minimum 32 characters).");
    }
    jwtSecret = DEV_ONLY_SECRET;
  }
  if (jwtSecret.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters.");
  }

  const seedDemoOnStart = isProduction
    ? value.SEED_DEMO_ON_START?.trim().toLowerCase() === "true"
    : value.SEED_DEMO_ON_START?.trim().toLowerCase() !== "false";

  let seedAdminPassword = value.SEED_ADMIN_PASSWORD?.trim() ?? "";
  if (seedAdminPassword.length === 0) {
    if (isProduction && seedDemoOnStart) {
      throw new Error(
        "SEED_ADMIN_PASSWORD is required when SEED_DEMO_ON_START=true in production.",
      );
    }
    seedAdminPassword = DEV_ONLY_ADMIN_PASSWORD;
  }

  const sqlHost = value.SQL_HOST?.trim() || "";
  const sqlUser = value.SQL_USER?.trim() || "";
  const sqlPassword = value.SQL_PASSWORD?.trim() || "";
  const sqlDbName = value.SQL_DB_NAME?.trim() || "";
  const sql: SqlConfig | null =
    !isTest && sqlHost && sqlUser && sqlPassword && sqlDbName
      ? { host: sqlHost, user: sqlUser, password: sqlPassword, database: sqlDbName }
      : null;

  const originCandidates = [
    ...value.WEB_ORIGIN.split(","),
    ...(value.APP_URL ? [value.APP_URL] : []),
    ...(isProduction ? [] : ["http://localhost:3000", "http://127.0.0.1:3000"]),
  ];
  const allowedOrigins = [
    ...new Set(
      originCandidates
        .map(normalizeOrigin)
        .filter((origin): origin is string => origin !== null),
    ),
  ];

  return {
    nodeEnv: value.NODE_ENV,
    isProduction,
    isTest,
    port: INTERNAL_API_PORT,
    webOrigin: allowedOrigins[0] ?? "http://localhost:3000",
    allowedOrigins,
    jwtSecret,
    seedDemoOnStart,
    seedAdminPassword,
    sql,
    dataDir: value.PGLITE_DATA_DIR,
    rateLimitDisabled: isTest,
    openStreetMap: {
      nominatimUrl: value.OSM_NOMINATIM_URL.replace(/\/$/, ""),
      overpassUrl: value.OSM_OVERPASS_URL,
      contactEmail: OSM_CONTACT_EMAIL,
    },
    ai: {
      apiKey: value.AI_API_KEY?.trim() ? value.AI_API_KEY.trim() : null,
      baseUrl: value.AI_BASE_URL.replace(/\/$/, ""),
      model: value.AI_MODEL,
    },
  };
}
