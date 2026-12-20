import type { FastifyInstance } from "fastify";
import { estimateQuerySchema } from "@swasthya/shared";
import { sendData } from "../lib/http";
import { parseInput } from "../lib/validate";
import { estimateCare } from "../services/estimateService";
import type { RouteDeps } from "./deps";

export function registerEstimateRoutes(app: FastifyInstance, deps: RouteDeps): void {
  const { db } = deps;

  app.get("/api/v1/estimates", async (request, reply) => {
    const input = parseInput(estimateQuerySchema, request.query);
    const estimate = await estimateCare(db, input);
    return sendData(reply, estimate);
  });
}
