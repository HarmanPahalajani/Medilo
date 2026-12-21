import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  bulkTariffImportSchema,
  communitySubmissionCreateSchema,
  SUBMISSION_STATUSES,
  submissionModerationSchema,
} from "@medilo/shared";
import { requireAuthUser, sendData } from "../lib/http";
import { parseId, parseInput } from "../lib/validate";
import {
  adminBulkImportTariffs,
  adminListSubmissions,
  adminModerateSubmission,
  submitCommunityPrice,
} from "../services/submissionService";
import type { RouteDeps } from "./deps";

const listQuerySchema = z.object({
  status: z.enum(SUBMISSION_STATUSES).optional(),
});

export function registerSubmissionRoutes(app: FastifyInstance, deps: RouteDeps): void {
  const { db, guards } = deps;
  const auth = { preHandler: guards.authenticate };
  const admin = { preHandler: guards.requireAdmin };

  app.post("/api/v1/submissions", auth, async (request, reply) => {
    const user = requireAuthUser(request);
    const input = parseInput(communitySubmissionCreateSchema, request.body);
    reply.code(201);
    return sendData(reply, await submitCommunityPrice(db, user.id, input));
  });

  app.get("/api/v1/admin/submissions", admin, async (request, reply) => {
    const query = parseInput(listQuerySchema, request.query);
    return sendData(reply, await adminListSubmissions(db, query.status));
  });

  app.patch("/api/v1/admin/submissions/:submissionId/moderate", admin, async (request, reply) => {
    const actor = requireAuthUser(request);
    const params = request.params as { submissionId?: string };
    const submissionId = parseId(params.submissionId ?? "", "submission id");
    const input = parseInput(submissionModerationSchema, request.body);
    return sendData(reply, await adminModerateSubmission(db, actor.id, submissionId, input));
  });

  app.post("/api/v1/admin/tariffs/import", admin, async (request, reply) => {
    const actor = requireAuthUser(request);
    const input = parseInput(bulkTariffImportSchema, request.body);
    return sendData(reply, await adminBulkImportTariffs(db, actor.id, input));
  });
}
