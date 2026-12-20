import type { FastifyInstance } from "fastify";
import { assistantRequestSchema, guideRequestSchema } from "@medilo/shared";
import { getClientIp, sendData } from "../lib/http";
import { parseInput } from "../lib/validate";
import { buildNavigationGuide } from "../services/navigationGuide";
import type { RouteDeps } from "./deps";

export function registerAssistantRoutes(app: FastifyInstance, deps: RouteDeps): void {
  const { assistant } = deps;

  app.get("/api/v1/assistant/status", async (_request, reply) => {
    return sendData(reply, assistant.status());
  });

  app.post(
    "/api/v1/assistant",
    { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } },
    async (request, reply) => {
      const input = parseInput(assistantRequestSchema, request.body);
      const answer = await assistant.reply(input, getClientIp(request));
      return sendData(reply, answer);
    },
  );

  app.post(
    "/api/v1/guide",
    { config: { rateLimit: { max: 30, timeWindow: "1 minute" } } },
    async (request, reply) => {
      const input = parseInput(guideRequestSchema, request.body);
      return sendData(reply, buildNavigationGuide(input.query));
    },
  );
}
