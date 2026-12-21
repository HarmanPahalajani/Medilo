import type { FastifyInstance } from "fastify";
import { schemeMatchRequestSchema } from "@medilo/shared";
import { sendData } from "../lib/http";
import { parseInput } from "../lib/validate";
import { listSchemes, matchSchemes } from "../services/schemeService";
import type { RouteDeps } from "./deps";

export function registerSchemeRoutes(app: FastifyInstance, deps: RouteDeps): void {
  const { db } = deps;

  app.get("/api/v1/schemes", async (_request, reply) => {
    return sendData(reply, await listSchemes(db));
  });

  app.post("/api/v1/schemes/match", async (request, reply) => {
    const input = parseInput(schemeMatchRequestSchema, request.body);
    return sendData(reply, await matchSchemes(db, input));
  });
}
