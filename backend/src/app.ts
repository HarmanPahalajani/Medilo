import Fastify, { type FastifyError, type FastifyInstance } from "fastify";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import { sql } from "drizzle-orm";
import { ZodError } from "zod";
import type { AppConfig } from "./config/env";
import type { Database } from "./db/client";
import { seedDatabase } from "./db/seed";
import { createAuthGuards } from "./lib/auth-guards";
import { AppError } from "./lib/errors";
import { assertTrustedCookieOrigin, getClientIp, sendData } from "./lib/http";
import { registerAdminRoutes } from "./routes/admin";
import { registerAssistantRoutes } from "./routes/assistant";
import { registerAuthRoutes } from "./routes/auth";
import { registerCareRoutes } from "./routes/care";
import type { RouteDeps } from "./routes/deps";
import { registerDocumentRoutes } from "./routes/documents";
import { registerEmergencyRoutes } from "./routes/emergency";
import { registerEstimateRoutes } from "./routes/estimates";
import { registerProfileRoutes } from "./routes/profiles";
import { registerProviderRoutes } from "./routes/providers";
import { registerSchemeRoutes } from "./routes/schemes";
import { registerSubmissionRoutes } from "./routes/submissions";
import { createAssistantService, type AssistantService } from "./services/assistantService";
import {
  createOpenStreetMapProviderSearch,
  type ProviderSearchService,
} from "./services/openStreetMapService";

export interface BuildAppOptions {
  db: Database;
  config: AppConfig;
  assistant?: AssistantService;
  providerSearch?: ProviderSearchService;
}

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export async function buildApp(options: BuildAppOptions): Promise<FastifyInstance> {
  const { db, config } = options;
  const assistant = options.assistant ?? createAssistantService(config);
  const providerSearch =
    options.providerSearch ?? createOpenStreetMapProviderSearch(db, config);

  const app = Fastify({
    trustProxy: true,
    logger: config.isTest
      ? false
      : {
          level: "info",
          redact: {
            paths: [
              "req.headers.cookie",
              "req.headers.authorization",
              "res.headers['set-cookie']",
            ],
            censor: "[redacted]",
          },
          serializers: {
            // Logs only the route path (never query strings) and never request bodies,
            // so health searches and credentials do not reach log storage.
            req(request) {
              return {
                method: request.method,
                path: request.url.split("?")[0],
                requestId: request.id,
              };
            },
            res(reply) {
              return { statusCode: reply.statusCode };
            },
          },
        },
  });

  await app.register(cookie);
  await app.register(cors, {
    origin(origin, callback) {
      if (!origin || config.allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    credentials: true,
  });

  if (!config.rateLimitDisabled) {
    await app.register(rateLimit, {
      global: false,
      max: 120,
      timeWindow: "1 minute",
      keyGenerator: (request) => getClientIp(request),
    });
  }

  app.addHook("onRequest", async (request) => {
    if (MUTATING_METHODS.has(request.method.toUpperCase())) {
      assertTrustedCookieOrigin(request, config);
    }
  });

  app.addHook("onSend", async (request, reply, payload) => {
    reply.header("x-content-type-options", "nosniff");
    reply.header("referrer-policy", "no-referrer");
    reply.header("x-frame-options", "DENY");
    reply.header("cache-control", "no-store");
    reply.header("permissions-policy", "geolocation=(self), camera=(), microphone=()");
    reply.header("x-request-id", request.id);
    return payload;
  });

  app.setNotFoundHandler((request, reply) => {
    reply.code(404).send({
      error: {
        code: "NOT_FOUND",
        message: "The requested endpoint does not exist.",
        requestId: request.id,
      },
    });
  });

  app.setErrorHandler((error: FastifyError | AppError, request, reply) => {
    if (error instanceof AppError) {
      return reply.code(error.statusCode).send({
        error: {
          code: error.code,
          message: error.message,
          details: error.details,
          requestId: request.id,
        },
      });
    }

    if (error instanceof ZodError) {
      return reply.code(400).send({
        error: {
          code: "VALIDATION_ERROR",
          message: "Please check the highlighted fields and try again.",
          details: { fieldErrors: {}, formErrors: error.issues.map((issue) => issue.message) },
          requestId: request.id,
        },
      });
    }

    const statusCode =
      typeof (error as FastifyError).statusCode === "number"
        ? (error as FastifyError).statusCode!
        : 500;

    if (statusCode === 429) {
      return reply.code(429).send({
        error: {
          code: "RATE_LIMITED",
          message: "Too many requests. Please wait a moment and try again.",
          requestId: request.id,
        },
      });
    }

    if (statusCode === 400) {
      return reply.code(400).send({
        error: {
          code: "INVALID_REQUEST",
          message: "The request could not be read. Check the format and try again.",
          requestId: request.id,
        },
      });
    }

    request.log.error(
      { error: { message: error.message, stack: error.stack, code: error.code } },
      "Unhandled request error",
    );
    return reply.code(500).send({
      error: {
        code: "INTERNAL_ERROR",
        message: "Something went wrong on our side. Please try again.",
        requestId: request.id,
      },
    });
  });

  if (config.seedDemoOnStart && !config.isTest) {
    let seedPromise: Promise<unknown> | null = null;
    app.addHook("onRequest", async (request) => {
      if (request.url.startsWith("/api/v1/health")) return;
      if (!seedPromise) {
        seedPromise = seedDatabase(db, { adminPassword: config.seedAdminPassword }).catch(
          (err) => {
            seedPromise = null;
            throw err;
          },
        );
      }
      await seedPromise;
    });
  }

  const guards = createAuthGuards({ db, config });
  const deps: RouteDeps = { db, config, guards, assistant, providerSearch };

  app.get("/api/v1/health", async (_request, reply) => {
    await db.execute(sql`select 1`);
    return sendData(reply, {
      status: "ok",
      database: "ok",
      version: "1.0.0",
      assistant: assistant.status().mode,
      environment: config.nodeEnv,
      time: new Date().toISOString(),
    });
  });

  registerAuthRoutes(app, deps);
  registerProviderRoutes(app, deps);
  registerEstimateRoutes(app, deps);
  registerAssistantRoutes(app, deps);
  registerCareRoutes(app, deps);
  registerProfileRoutes(app, deps);
  registerEmergencyRoutes(app, deps);
  registerSchemeRoutes(app, deps);
  registerDocumentRoutes(app, deps);
  registerSubmissionRoutes(app, deps);
  registerAdminRoutes(app, deps);

  return app;
}
