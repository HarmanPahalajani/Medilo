import type { FastifyInstance } from "fastify";
import {
  appointmentCreateSchema,
  appointmentUpdateSchema,
  carePlanCreateSchema,
  carePlanUpdateSchema,
  expenseCreateSchema,
  expenseUpdateSchema,
  reminderCreateSchema,
  reminderUpdateSchema,
  savedProviderCreateSchema,
} from "@swasthya/shared";
import { requireAuthUser, sendData } from "../lib/http";
import { parseId, parseInput } from "../lib/validate";
import {
  addAppointment,
  addExpense,
  addReminder,
  createPlan,
  deleteAppointment,
  deleteExpense,
  deletePlan,
  deleteReminder,
  getPlan,
  listPlans,
  listSaved,
  saveProvider,
  unsaveProvider,
  updateAppointment,
  updateExpense,
  updatePlan,
  updateReminder,
} from "../services/carePlanService";
import type { RouteDeps } from "./deps";

export function registerCareRoutes(app: FastifyInstance, deps: RouteDeps): void {
  const { db, guards } = deps;
  const auth = { preHandler: guards.authenticate };

  app.get("/api/v1/care-plans", auth, async (request, reply) => {
    const user = requireAuthUser(request);
    return sendData(reply, await listPlans(db, user.id));
  });

  app.post("/api/v1/care-plans", auth, async (request, reply) => {
    const user = requireAuthUser(request);
    const input = parseInput(carePlanCreateSchema, request.body);
    reply.code(201);
    return sendData(reply, await createPlan(db, user.id, input));
  });

  app.get("/api/v1/care-plans/:planId", auth, async (request, reply) => {
    const user = requireAuthUser(request);
    const params = request.params as { planId?: string };
    const planId = parseId(params.planId ?? "", "care plan id");
    return sendData(reply, await getPlan(db, user.id, planId));
  });

  app.patch("/api/v1/care-plans/:planId", auth, async (request, reply) => {
    const user = requireAuthUser(request);
    const params = request.params as { planId?: string };
    const planId = parseId(params.planId ?? "", "care plan id");
    const input = parseInput(carePlanUpdateSchema, request.body);
    return sendData(reply, await updatePlan(db, user.id, planId, input));
  });

  app.delete("/api/v1/care-plans/:planId", auth, async (request, reply) => {
    const user = requireAuthUser(request);
    const params = request.params as { planId?: string };
    const planId = parseId(params.planId ?? "", "care plan id");
    await deletePlan(db, user.id, planId);
    return sendData(reply, { deleted: true });
  });

  /* Appointments / tests */
  app.post("/api/v1/care-plans/:planId/appointments", auth, async (request, reply) => {
    const user = requireAuthUser(request);
    const params = request.params as { planId?: string };
    const planId = parseId(params.planId ?? "", "care plan id");
    const input = parseInput(appointmentCreateSchema, request.body);
    reply.code(201);
    return sendData(reply, await addAppointment(db, user.id, planId, input));
  });

  app.patch("/api/v1/appointments/:appointmentId", auth, async (request, reply) => {
    const user = requireAuthUser(request);
    const params = request.params as { appointmentId?: string };
    const appointmentId = parseId(params.appointmentId ?? "", "appointment id");
    const input = parseInput(appointmentUpdateSchema, request.body);
    return sendData(reply, await updateAppointment(db, user.id, appointmentId, input));
  });

  app.delete("/api/v1/appointments/:appointmentId", auth, async (request, reply) => {
    const user = requireAuthUser(request);
    const params = request.params as { appointmentId?: string };
    const appointmentId = parseId(params.appointmentId ?? "", "appointment id");
    await deleteAppointment(db, user.id, appointmentId);
    return sendData(reply, { deleted: true });
  });

  /* Planned expenses */
  app.post("/api/v1/care-plans/:planId/expenses", auth, async (request, reply) => {
    const user = requireAuthUser(request);
    const params = request.params as { planId?: string };
    const planId = parseId(params.planId ?? "", "care plan id");
    const input = parseInput(expenseCreateSchema, request.body);
    reply.code(201);
    return sendData(reply, await addExpense(db, user.id, planId, input));
  });

  app.patch("/api/v1/expenses/:expenseId", auth, async (request, reply) => {
    const user = requireAuthUser(request);
    const params = request.params as { expenseId?: string };
    const expenseId = parseId(params.expenseId ?? "", "expense id");
    const input = parseInput(expenseUpdateSchema, request.body);
    return sendData(reply, await updateExpense(db, user.id, expenseId, input));
  });

  app.delete("/api/v1/expenses/:expenseId", auth, async (request, reply) => {
    const user = requireAuthUser(request);
    const params = request.params as { expenseId?: string };
    const expenseId = parseId(params.expenseId ?? "", "expense id");
    await deleteExpense(db, user.id, expenseId);
    return sendData(reply, { deleted: true });
  });

  /* Follow-up reminders */
  app.post("/api/v1/care-plans/:planId/reminders", auth, async (request, reply) => {
    const user = requireAuthUser(request);
    const params = request.params as { planId?: string };
    const planId = parseId(params.planId ?? "", "care plan id");
    const input = parseInput(reminderCreateSchema, request.body);
    reply.code(201);
    return sendData(reply, await addReminder(db, user.id, planId, input));
  });

  app.patch("/api/v1/reminders/:reminderId", auth, async (request, reply) => {
    const user = requireAuthUser(request);
    const params = request.params as { reminderId?: string };
    const reminderId = parseId(params.reminderId ?? "", "reminder id");
    const input = parseInput(reminderUpdateSchema, request.body);
    return sendData(reply, await updateReminder(db, user.id, reminderId, input));
  });

  app.delete("/api/v1/reminders/:reminderId", auth, async (request, reply) => {
    const user = requireAuthUser(request);
    const params = request.params as { reminderId?: string };
    const reminderId = parseId(params.reminderId ?? "", "reminder id");
    await deleteReminder(db, user.id, reminderId);
    return sendData(reply, { deleted: true });
  });

  /* Saved providers */
  app.get("/api/v1/saved-providers", auth, async (request, reply) => {
    const user = requireAuthUser(request);
    return sendData(reply, await listSaved(db, user.id));
  });

  app.post("/api/v1/saved-providers", auth, async (request, reply) => {
    const user = requireAuthUser(request);
    const input = parseInput(savedProviderCreateSchema, request.body);
    reply.code(201);
    return sendData(reply, await saveProvider(db, user.id, input.providerId));
  });

  app.delete("/api/v1/saved-providers/:providerId", auth, async (request, reply) => {
    const user = requireAuthUser(request);
    const params = request.params as { providerId?: string };
    const providerId = parseId(params.providerId ?? "", "provider id");
    return sendData(reply, await unsaveProvider(db, user.id, providerId));
  });
}
