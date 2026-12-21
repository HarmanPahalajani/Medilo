import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  estimateQueryBaseSchema,
  estimateQuerySchema,
  mlPredictionRequestSchema,
  rankingPreferencesSchema,
} from "@medilo/shared";
import { inArray } from "drizzle-orm";
import { providers } from "../db/schema";
import { sendData } from "../lib/http";
import { parseInput } from "../lib/validate";
import { estimateCare } from "../services/estimateService";
import { predictServiceCostQuantiles } from "../services/mlCostPredictor";
import { rankProviderOptions } from "../services/providerRanker";
import type { RouteDeps } from "./deps";

const rankBodySchema = estimateQueryBaseSchema
  .extend({
    preferences: rankingPreferencesSchema.optional(),
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
  })
  .refine((data) => Boolean(data.serviceId || data.serviceSlug), {
    message: "Choose a treatment or service",
    path: ["serviceId"],
  });

export function registerEstimateRoutes(app: FastifyInstance, deps: RouteDeps): void {
  const { db } = deps;

  app.get("/api/v1/estimates", async (request, reply) => {
    const input = parseInput(estimateQuerySchema, request.query);
    const estimate = await estimateCare(db, input);
    return sendData(reply, estimate);
  });

  app.post("/api/v1/estimates/rank", async (request, reply) => {
    const input = parseInput(rankBodySchema, request.body);
    const estimate = await estimateCare(db, input);
    const providerIds = estimate.options.map((o) => o.providerId);
    const coordsRows =
      providerIds.length > 0
        ? await db
            .select({ id: providers.id, latitude: providers.latitude, longitude: providers.longitude })
            .from(providers)
            .where(inArray(providers.id, providerIds))
        : [];
    const coordMap = new Map(coordsRows.map((r) => [r.id, r]));

    const userCoords =
      input.lat !== undefined && input.lng !== undefined
        ? { lat: input.lat, lng: input.lng }
        : null;

    const ranked = rankProviderOptions(
      estimate.options.map((o) => {
        const c = coordMap.get(o.providerId);
        return {
          providerId: o.providerId,
          providerType: o.providerType,
          verified: o.verified,
          confidence: o.confidence,
          totalMin: o.totalMin,
          totalMax: o.totalMax,
          totalMidpoint: o.totalMidpoint,
          latitude: c?.latitude ?? null,
          longitude: c?.longitude ?? null,
          isProcedure: estimate.service.category === "procedure",
        };
      }),
      input.preferences,
      userCoords,
      input.roomCategory ?? null,
    );

    return sendData(reply, { estimate, ranked });
  });

  app.post("/api/v1/estimates/predict", async (request, reply) => {
    const input = parseInput(mlPredictionRequestSchema, request.body);
    return sendData(reply, await predictServiceCostQuantiles(db, input));
  });
}
