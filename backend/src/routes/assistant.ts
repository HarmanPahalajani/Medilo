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
    "/api/v1/assistant/stream",
    { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } },
    async (request, reply) => {
      const input = parseInput(assistantRequestSchema, request.body);
      const latestMsg =
        [...input.messages].reverse().find((m) => m.role === "user")?.content ?? "";

      let fullText = "";
      let mode = "ai";
      try {
        const answer = await assistant.reply(input, getClientIp(request));
        fullText = answer.answer;
        mode = answer.mode;
      } catch {
        const guide = buildNavigationGuide(latestMsg, input.language);
        const prefix = input.language === "hi" ? "सुझाई गई विशेषज्ञताएं:" : "Suggested specialties:";
        const specialtyText =
          guide.matched.length > 0
            ? `${prefix} ${guide.matched.map((m) => `${m.name} (${m.reason})`).join("; ")}. `
            : "";
        fullText = `${specialtyText}${guide.steps.join(" ")} ${guide.disclaimer}`.trim();
        mode = "guide_fallback";
      }

      reply.header("content-type", "text/event-stream; charset=utf-8");
      reply.header("cache-control", "no-cache");
      reply.header("connection", "keep-alive");

      const words = fullText.split(/(\s+)/);
      const chunks: string[] = [`data: ${JSON.stringify({ mode })}\n\n`];
      for (let i = 0; i < words.length; i += 6) {
        const delta = words.slice(i, i + 6).join("");
        chunks.push(`data: ${JSON.stringify({ delta })}\n\n`);
      }
      chunks.push("data: [DONE]\n\n");
      return reply.send(chunks.join(""));
    },
  );

  app.post(
    "/api/v1/guide",
    { config: { rateLimit: { max: 30, timeWindow: "1 minute" } } },
    async (request, reply) => {
      const input = parseInput(guideRequestSchema, request.body);
      return sendData(reply, buildNavigationGuide(input.query, input.language));
    },
  );
}
