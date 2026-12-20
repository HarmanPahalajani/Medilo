import type { FastifyReply, FastifyRequest } from "fastify";
import type { UserRole } from "@swasthya/shared";
import type { AppConfig } from "../config/env";
import type { Database } from "../db/client";
import { eq } from "drizzle-orm";
import { users } from "../db/schema";
import { forbidden, unauthorized } from "./errors";
import { SESSION_COOKIE, verifySession } from "./session";

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  isDemo: boolean;
  consentAt: Date;
  createdAt: Date;
}

declare module "fastify" {
  interface FastifyRequest {
    authUser?: AuthUser;
  }
}

function readToken(request: FastifyRequest): string | null {
  const cookieToken = request.cookies?.[SESSION_COOKIE];
  if (cookieToken) return cookieToken;
  const header = request.headers.authorization;
  if (header?.startsWith("Bearer ")) return header.slice("Bearer ".length).trim();
  return null;
}

export function createAuthGuards(deps: { db: Database; config: AppConfig }) {
  const { db, config } = deps;

  async function loadUser(request: FastifyRequest): Promise<AuthUser | null> {
    const token = readToken(request);
    if (!token) return null;
    const session = await verifySession(token, config.jwtSecret);
    if (!session) return null;
    const [row] = await db
      .select({
        id: users.id,
        email: users.email,
        fullName: users.fullName,
        role: users.role,
        isDemo: users.isDemo,
        consentAt: users.consentAt,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.id, session.userId))
      .limit(1);
    if (!row) return null;
    return { ...row, role: row.role as UserRole };
  }

  async function authenticate(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
    const user = await loadUser(request);
    if (!user) throw unauthorized();
    request.authUser = user;
  }

  async function requireAdmin(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    await authenticate(request, reply);
    if (request.authUser?.role !== "admin") throw forbidden();
  }

  return { authenticate, requireAdmin, loadUser };
}
