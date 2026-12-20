import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65_535).default(4000),
  WEB_ORIGIN: z.string().default("http://localhost:3000"),
  JWT_SECRET: z.string().optional(),
  PGLITE_DATA_DIR: z.string().default("./.data/pgdata"),
  AI_API_KEY: z.string().optional(),
  AI_BASE_URL: z.string().default("https://api.openai.com/v1"),
  AI_MODEL: z.string().default("gpt-4o-mini"),
  OSM_NOMINATIM_URL: z.url().default("https://nominatim.openstreetmap.org"),
  OSM_OVERPASS_URL: z.url().default("https://overpass-api.de/api/interpreter"),
  OSM_CONTACT_EMAIL: z.email().optional(),
});

export type AppConfig = {
  nodeEnv: "development" | "test" | "production";
  isProduction: boolean;
  isTest: boolean;
  port: number;
  webOrigin: string;
  jwtSecret: string;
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

const DEV_ONLY_SECRET = "dev-only-swasthya-setu-secret-change-before-production";

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    throw new Error(`Invalid environment configuration: ${z.prettifyError(parsed.error)}`);
  }
  const value = parsed.data;
  const isProduction = value.NODE_ENV === "production";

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

  return {
    nodeEnv: value.NODE_ENV,
    isProduction,
    isTest: value.NODE_ENV === "test",
    port: value.PORT,
    webOrigin: value.WEB_ORIGIN,
    jwtSecret,
    dataDir: value.PGLITE_DATA_DIR,
    rateLimitDisabled: value.NODE_ENV === "test",
    openStreetMap: {
      nominatimUrl: value.OSM_NOMINATIM_URL.replace(/\/$/, ""),
      overpassUrl: value.OSM_OVERPASS_URL,
      contactEmail: value.OSM_CONTACT_EMAIL?.trim() || null,
    },
    ai: {
      apiKey: value.AI_API_KEY?.trim() ? value.AI_API_KEY.trim() : null,
      baseUrl: value.AI_BASE_URL.replace(/\/$/, ""),
      model: value.AI_MODEL,
    },
  };
}
