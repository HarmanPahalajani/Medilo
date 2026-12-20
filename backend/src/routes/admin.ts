import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  auditQuerySchema,
  pricingCreateSchema,
  pricingUpdateSchema,
  providerCreateSchema,
  providerUpdateSchema,
  serviceCreateSchema,
  serviceUpdateSchema,
  sourceCreateSchema,
  sourceUpdateSchema,
} from "@swasthya/shared";
import { requireAuthUser, sendData, buildPaginationMeta } from "../lib/http";
import { parseId, parseInput } from "../lib/validate";
import {
  adminCreatePricing,
  adminCreateProvider,
  adminCreateService,
  adminCreateSource,
  adminGetPricing,
  adminGetProvider,
  adminListAudit,
  adminListPricing,
  adminListProviders,
  adminListServices,
  adminListSources,
  adminStats,
  adminUpdatePricing,
  adminUpdateProvider,
  adminUpdateService,
  adminUpdateSource,
} from "../services/adminService";
import type { RouteDeps } from "./deps";

const adminRateLimit = { rateLimit: { max: 120, timeWindow: "1 minute" } };

const optionalUuid = z.preprocess(
  (value) => (value === "" || value === null || value === undefined ? undefined : value),
  z.uuid().optional(),
);

const providerListQuery = z.object({
  q: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

const pricingListQuery = z.object({
  providerId: optionalUuid,
  serviceId: optionalUuid,
  active: z.enum(["true", "false"]).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export function registerAdminRoutes(app: FastifyInstance, deps: RouteDeps): void {
  const { db, guards } = deps;
  const admin = { preHandler: guards.requireAdmin, config: adminRateLimit };

  app.get("/api/v1/admin/stats", admin, async (_request, reply) => {
    return sendData(reply, await adminStats(db));
  });

  /* Providers */
  app.get("/api/v1/admin/providers", admin, async (request, reply) => {
    const input = parseInput(providerListQuery, request.query);
    const result = await adminListProviders(db, input);
    return sendData(reply, result.items, buildPaginationMeta(input.page, input.pageSize, result.total));
  });

  app.post("/api/v1/admin/providers", admin, async (request, reply) => {
    const actor = requireAuthUser(request);
    const input = parseInput(providerCreateSchema, request.body);
    reply.code(201);
    return sendData(reply, await adminCreateProvider(db, actor.id, input));
  });

  app.get("/api/v1/admin/providers/:providerId", admin, async (request, reply) => {
    const params = request.params as { providerId?: string };
    const providerId = parseId(params.providerId ?? "", "provider id");
    return sendData(reply, await adminGetProvider(db, providerId));
  });

  app.patch("/api/v1/admin/providers/:providerId", admin, async (request, reply) => {
    const actor = requireAuthUser(request);
    const params = request.params as { providerId?: string };
    const providerId = parseId(params.providerId ?? "", "provider id");
    const input = parseInput(providerUpdateSchema, request.body);
    return sendData(reply, await adminUpdateProvider(db, actor.id, providerId, input));
  });

  /* Services */
  app.get("/api/v1/admin/services", admin, async (_request, reply) => {
    return sendData(reply, await adminListServices(db));
  });

  app.post("/api/v1/admin/services", admin, async (request, reply) => {
    const actor = requireAuthUser(request);
    const input = parseInput(serviceCreateSchema, request.body);
    reply.code(201);
    return sendData(reply, await adminCreateService(db, actor.id, input));
  });

  app.patch("/api/v1/admin/services/:serviceId", admin, async (request, reply) => {
    const actor = requireAuthUser(request);
    const params = request.params as { serviceId?: string };
    const serviceId = parseId(params.serviceId ?? "", "service id");
    const input = parseInput(serviceUpdateSchema, request.body);
    return sendData(reply, await adminUpdateService(db, actor.id, serviceId, input));
  });

  /* Data sources */
  app.get("/api/v1/admin/sources", admin, async (_request, reply) => {
    return sendData(reply, await adminListSources(db));
  });

  app.post("/api/v1/admin/sources", admin, async (request, reply) => {
    const actor = requireAuthUser(request);
    const input = parseInput(sourceCreateSchema, request.body);
    reply.code(201);
    return sendData(reply, await adminCreateSource(db, actor.id, input));
  });

  app.patch("/api/v1/admin/sources/:sourceId", admin, async (request, reply) => {
    const actor = requireAuthUser(request);
    const params = request.params as { sourceId?: string };
    const sourceId = parseId(params.sourceId ?? "", "source id");
    const input = parseInput(sourceUpdateSchema, request.body);
    return sendData(reply, await adminUpdateSource(db, actor.id, sourceId, input));
  });

  /* Pricing */
  app.get("/api/v1/admin/pricing", admin, async (request, reply) => {
    const input = parseInput(pricingListQuery, request.query);
    const result = await adminListPricing(db, {
      providerId: input.providerId,
      serviceId: input.serviceId,
      active: input.active === undefined ? undefined : input.active === "true",
      page: input.page,
      pageSize: input.pageSize,
    });
    return sendData(reply, result.items, buildPaginationMeta(input.page, input.pageSize, result.total));
  });

  app.post("/api/v1/admin/pricing", admin, async (request, reply) => {
    const actor = requireAuthUser(request);
    const input = parseInput(pricingCreateSchema, request.body);
    reply.code(201);
    return sendData(reply, await adminCreatePricing(db, actor.id, input));
  });

  app.get("/api/v1/admin/pricing/:pricingId", admin, async (request, reply) => {
    const params = request.params as { pricingId?: string };
    const pricingId = parseId(params.pricingId ?? "", "pricing id");
    return sendData(reply, await adminGetPricing(db, pricingId));
  });

  app.patch("/api/v1/admin/pricing/:pricingId", admin, async (request, reply) => {
    const actor = requireAuthUser(request);
    const params = request.params as { pricingId?: string };
    const pricingId = parseId(params.pricingId ?? "", "pricing id");
    const input = parseInput(pricingUpdateSchema, request.body);
    return sendData(reply, await adminUpdatePricing(db, actor.id, pricingId, input));
  });

  /* Audit trail */
  app.get("/api/v1/admin/audit", admin, async (request, reply) => {
    const input = parseInput(auditQuerySchema, request.query);
    const result = await adminListAudit(db, input);
    return sendData(reply, result.items, buildPaginationMeta(input.page, input.pageSize, result.total));
  });
}
