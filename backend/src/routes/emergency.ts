import type { FastifyInstance } from "fastify";
import { emergencySearchQuerySchema } from "@medilo/shared";
import { sendData } from "../lib/http";
import { parseInput } from "../lib/validate";
import { getEmergencyGuidance } from "../services/emergencyService";
import type { RouteDeps } from "./deps";

export function registerEmergencyRoutes(app: FastifyInstance, deps: RouteDeps): void {
  const { db } = deps;

  app.get("/api/v1/emergency", async (request, reply) => {
    const query = parseInput(emergencySearchQuerySchema, request.query);
    return sendData(reply, await getEmergencyGuidance(db, query));
  });
}
