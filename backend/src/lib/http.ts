import type { FastifyReply, FastifyRequest } from "fastify";
import type { PaginationMeta } from "@swasthya/shared";
import type { AppConfig } from "../config/env";
import type { AuthUser } from "./auth-guards";
import { unauthorized } from "./errors";
import { SESSION_COOKIE, SESSION_TTL_SECONDS } from "./session";

export function sendData<T>(reply: FastifyReply, data: T, meta?: PaginationMeta) {
  return reply.send(meta ? { data, meta } : { data });
}

export function buildPaginationMeta(
  page: number,
  pageSize: number,
  total: number,
): PaginationMeta {
  return { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

export function requireAuthUser(request: FastifyRequest): AuthUser {
  if (!request.authUser) throw unauthorized();
  return request.authUser;
}

export function setSessionCookie(reply: FastifyReply, token: string, config: AppConfig): void {
  reply.setCookie(SESSION_COOKIE, token, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: config.isProduction,
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearSessionCookie(reply: FastifyReply): void {
  reply.clearCookie(SESSION_COOKIE, { path: "/" });
}
