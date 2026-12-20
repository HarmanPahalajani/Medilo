import type { FastifyInstance } from "fastify";
import { billAuditManualSchema, reportSummaryCreateSchema } from "@medilo/shared";
import { requireAuthUser, sendData } from "../lib/http";
import { parseInput } from "../lib/validate";
import {
  auditHospitalBill,
  listUserBillAudits,
  listUserReportSummaries,
  summarizeMedicalReport,
} from "../services/documentParserService";
import type { RouteDeps } from "./deps";

export function registerDocumentRoutes(app: FastifyInstance, deps: RouteDeps): void {
  const { db, config, guards } = deps;
  const auth = { preHandler: guards.authenticate };

  app.get("/api/v1/bills", auth, async (request, reply) => {
    const user = requireAuthUser(request);
    return sendData(reply, await listUserBillAudits(db, user.id));
  });

  app.post("/api/v1/bills/audit", auth, async (request, reply) => {
    const user = requireAuthUser(request);
    const input = parseInput(billAuditManualSchema, request.body);
    reply.code(201);
    return sendData(reply, await auditHospitalBill(db, user.id, input));
  });

  app.get("/api/v1/reports", auth, async (request, reply) => {
    const user = requireAuthUser(request);
    return sendData(reply, await listUserReportSummaries(db, user.id));
  });

  app.post("/api/v1/reports/summarize", auth, async (request, reply) => {
    const user = requireAuthUser(request);
    const input = parseInput(reportSummaryCreateSchema, request.body);
    reply.code(201);
    return sendData(reply, await summarizeMedicalReport(db, config, user.id, input));
  });
}
