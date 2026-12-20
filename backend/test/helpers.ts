import type { FastifyInstance, LightMyRequestResponse } from "fastify";
import { buildApp } from "../src/app";
import { loadConfig } from "../src/config/env";
import { createDatabase, type DatabaseHandle } from "../src/db/client";
import { runMigrations } from "../src/db/migrate";
import { seedDatabase } from "../src/db/seed";

export const TEST_PASSWORD = "StrongPass!123";
export const ADMIN_EMAIL = "admin@swasthyasetu.demo";
export const ADMIN_PASSWORD = "AdminDemo!2026";
export const DEMO_PATIENT_EMAIL = "patient@swasthyasetu.demo";
export const DEMO_PATIENT_PASSWORD = "PatientDemo!2026";

export interface TestContext {
  app: FastifyInstance;
  handle: DatabaseHandle;
  close: () => Promise<void>;
}

export async function createTestContext(options: { rateLimit?: boolean } = {}): Promise<TestContext> {
  const handle = createDatabase("memory://");
  await runMigrations(handle.db);
  await seedDatabase(handle.db, { adminPassword: ADMIN_PASSWORD });
  const baseConfig = loadConfig({
    NODE_ENV: "test",
    JWT_SECRET: "test-secret-that-is-long-enough-for-hs256-signing",
  });
  const config = { ...baseConfig, rateLimitDisabled: !options.rateLimit };
  const app = await buildApp({ db: handle.db, config });
  await app.ready();
  return {
    app,
    handle,
    close: async () => {
      await app.close();
      await handle.close();
    },
  };
}

export function sessionCookie(response: LightMyRequestResponse): string {
  const cookie = response.cookies.find((item) => item.name === "swasthya_session");
  return cookie ? `swasthya_session=${cookie.value}` : "";
}

export async function registerUser(
  app: FastifyInstance,
  email: string,
  fullName = "Test Patient",
): Promise<{ cookie: string; userId: string; response: LightMyRequestResponse }> {
  const response = await app.inject({
    method: "POST",
    url: "/api/v1/auth/register",
    payload: { fullName, email, password: TEST_PASSWORD, consent: true },
  });
  const body = response.json() as { data?: { user?: { id: string } } };
  return { cookie: sessionCookie(response), userId: body.data?.user?.id ?? "", response };
}

export async function login(
  app: FastifyInstance,
  email: string,
  password: string,
): Promise<{ cookie: string; response: LightMyRequestResponse }> {
  const response = await app.inject({
    method: "POST",
    url: "/api/v1/auth/login",
    payload: { email, password },
  });
  return { cookie: sessionCookie(response), response };
}
