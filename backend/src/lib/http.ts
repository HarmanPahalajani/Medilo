import type { FastifyReply, FastifyRequest } from "fastify";
import type { PaginationMeta } from "@medilo/shared";
import type { AppConfig } from "../config/env";
import type { AuthUser } from "./auth-guards";
import { forbidden, unauthorized } from "./errors";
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

export function clearSessionCookie(reply: FastifyReply, config?: AppConfig): void {
  reply.clearCookie(SESSION_COOKIE, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: config?.isProduction ?? false,
  });
}

export function getClientIp(request: FastifyRequest): string {
  const forwarded = request.headers["x-forwarded-for"];
  const rawList =
    typeof forwarded === "string"
      ? [forwarded]
      : Array.isArray(forwarded)
        ? forwarded
        : [];
  const hops = rawList
    .flatMap((entry) => entry.split(","))
    .map((part) => part.trim())
    .filter(Boolean);
  return hops[hops.length - 1] || request.ip || "127.0.0.1";
}

export function assertTrustedCookieOrigin(request: FastifyRequest, config: AppConfig): void {
  const hasSessionCookie = Boolean(request.cookies?.[SESSION_COOKIE]);
  const hasBearer = Boolean(request.headers.authorization?.startsWith("Bearer "));
  if (!hasSessionCookie || hasBearer) return;

  const rawOrigin = request.headers.origin;
  if (!rawOrigin) return;

  let origin: string;
  try {
    origin = new URL(rawOrigin).origin;
  } catch {
    throw forbidden("Untrusted request origin.");
  }

  const forwardedHost = request.headers["x-forwarded-host"] || request.headers.host;
  const hostHeader = Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost;
  const forwardedProto = request.headers["x-forwarded-proto"];
  const proto = Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto || "https";
  const sameHostOrigin = hostHeader ? `${proto}://${hostHeader}` : null;

  if (
    origin !== sameHostOrigin &&
    !config.allowedOrigins.includes(origin) &&
    !(hostHeader && origin.endsWith(`://${hostHeader}`))
  ) {
    throw forbidden("Cross-site cookie mutation blocked.");
  }
}
