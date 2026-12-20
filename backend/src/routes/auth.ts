import type { FastifyInstance, FastifyRequest } from "fastify";
import {
  deleteAccountSchema,
  firebaseAuthSchema,
  loginSchema,
  registerSchema,
  type PublicUser,
} from "@medilo/shared";
import { parseInput } from "../lib/validate";
import {
  clearSessionCookie,
  requireAuthUser,
  sendData,
  setSessionCookie,
} from "../lib/http";
import {
  deleteUserAccount,
  eraseUserCareData,
  loginUser,
  loginWithFirebase,
  registerUser,
} from "../services/authService";
import type { RouteDeps } from "./deps";

const sensitiveRateLimit = { rateLimit: { max: 10, timeWindow: "1 minute" } };

function wantsMobileToken(request: FastifyRequest, includeToken?: boolean): boolean {
  if (includeToken) return true;
  const clientType = request.headers["x-client-type"];
  return typeof clientType === "string" && clientType.toLowerCase() === "mobile";
}

export function registerAuthRoutes(app: FastifyInstance, deps: RouteDeps): void {
  const { db, config, guards } = deps;

  app.post("/api/v1/auth/register", { config: sensitiveRateLimit }, async (request, reply) => {
    const input = parseInput(registerSchema, request.body);
    const { user, token } = await registerUser(db, config, input);
    setSessionCookie(reply, token, config);
    reply.code(201);
    return sendData(reply, wantsMobileToken(request, input.includeToken) ? { user, token } : { user });
  });

  app.post("/api/v1/auth/login", { config: sensitiveRateLimit }, async (request, reply) => {
    const input = parseInput(loginSchema, request.body);
    const { user, token } = await loginUser(db, config, input);
    setSessionCookie(reply, token, config);
    return sendData(reply, wantsMobileToken(request, input.includeToken) ? { user, token } : { user });
  });

  app.post("/api/v1/auth/firebase", { config: sensitiveRateLimit }, async (request, reply) => {
    const input = parseInput(firebaseAuthSchema, request.body);
    const { user, token } = await loginWithFirebase(db, config, input.idToken);
    setSessionCookie(reply, token, config);
    return sendData(reply, wantsMobileToken(request, input.includeToken) ? { user, token } : { user });
  });

  app.post("/api/v1/auth/logout", async (_request, reply) => {
    clearSessionCookie(reply, config);
    return sendData(reply, { loggedOut: true });
  });

  app.get("/api/v1/auth/me", async (request, reply) => {
    const user = await guards.loadUser(request);
    if (!user) return sendData(reply, { user: null });
    const dto: PublicUser = {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      isDemo: user.isDemo,
      consentAt: user.consentAt.toISOString(),
      createdAt: user.createdAt.toISOString(),
    };
    return sendData(reply, { user: dto });
  });

  app.delete("/api/v1/auth/me", { preHandler: guards.authenticate }, async (request, reply) => {
    const user = requireAuthUser(request);
    const input = parseInput(deleteAccountSchema, request.body);
    await deleteUserAccount(db, user.id, input.password);
    clearSessionCookie(reply, config);
    return sendData(reply, { deleted: true });
  });

  app.delete("/api/v1/auth/me/data", { preHandler: guards.authenticate }, async (request, reply) => {
    const user = requireAuthUser(request);
    await eraseUserCareData(db, user.id);
    return sendData(reply, { cleared: true });
  });
}
