import { and, eq } from "drizzle-orm";
import type {
  AppointmentCreateInput,
  AppointmentDto,
  AppointmentUpdateInput,
  CarePlanCreateInput,
  CarePlanDetail,
  CarePlanUpdateInput,
  ExpenseCreateInput,
  ExpenseDto,
  ExpenseUpdateInput,
  ReminderCreateInput,
  ReminderDto,
  ReminderUpdateInput,
  SavedProviderDto,
} from "@swasthya/shared";
import type { Database } from "../db/client";
import { appointments } from "../db/schema";
import { notFound } from "../lib/errors";
import {
  carePlanExists,
  clearCareData,
  deleteAppointmentRecord,
  deleteCarePlanRecord,
  deleteExpenseRecord,
  deleteReminderRecord,
  deleteSavedProvider,
  findAppointmentWithOwner,
  findCarePlan,
  findCarePlans,
  findExpenseWithOwner,
  findReminderWithOwner,
  findSavedProviders,
  insertAppointment,
  insertCarePlan,
  insertExpense,
  insertReminder,
  insertSavedProvider,
  touchCarePlan,
  updateAppointmentRecord,
  updateCarePlanRecord,
  updateExpenseRecord,
  updateReminderRecord,
} from "../repositories/carePlanRepository";
import { activeProviderExists } from "../repositories/providerRepository";
import { activeServiceExists } from "../repositories/pricingRepository";

const planNotFound = () => notFound("Care plan not found.");

async function requirePlan(db: Database, userId: string, planId: string): Promise<void> {
  if (!(await carePlanExists(db, userId, planId))) throw planNotFound();
}

async function validateReferences(
  db: Database,
  values: { providerId?: string | null; serviceId?: string | null; appointmentId?: string | null },
  planId?: string,
): Promise<void> {
  if (values.providerId && !(await activeProviderExists(db, values.providerId))) {
    throw notFound("Selected provider was not found.");
  }
  if (values.serviceId && !(await activeServiceExists(db, values.serviceId))) {
    throw notFound("Selected service was not found.");
  }
  if (values.appointmentId) {
    const conditions = [eq(appointments.id, values.appointmentId)];
    if (planId) conditions.push(eq(appointments.carePlanId, planId));
    const [row] = await db
      .select({ id: appointments.id })
      .from(appointments)
      .where(and(...conditions))
      .limit(1);
    if (!row) throw notFound("Selected appointment was not found in this care plan.");
  }
}

export async function listPlans(db: Database, userId: string): Promise<CarePlanDetail[]> {
  return findCarePlans(db, userId);
}

export async function getPlan(
  db: Database,
  userId: string,
  planId: string,
): Promise<CarePlanDetail> {
  const plan = await findCarePlan(db, userId, planId);
  if (!plan) throw planNotFound();
  return plan;
}

export async function createPlan(
  db: Database,
  userId: string,
  input: CarePlanCreateInput,
): Promise<CarePlanDetail> {
  return insertCarePlan(db, userId, input);
}

export async function updatePlan(
  db: Database,
  userId: string,
  planId: string,
  input: CarePlanUpdateInput,
): Promise<CarePlanDetail> {
  const plan = await updateCarePlanRecord(db, userId, planId, input);
  if (!plan) throw planNotFound();
  return plan;
}

export async function deletePlan(db: Database, userId: string, planId: string): Promise<void> {
  const deleted = await deleteCarePlanRecord(db, userId, planId);
  if (!deleted) throw planNotFound();
}

export async function addAppointment(
  db: Database,
  userId: string,
  planId: string,
  input: AppointmentCreateInput,
): Promise<AppointmentDto> {
  await requirePlan(db, userId, planId);
  await validateReferences(db, input);
  const appointment = await insertAppointment(db, planId, {
    title: input.title,
    scheduledAt: new Date(input.scheduledAt),
    providerId: input.providerId ?? null,
    serviceId: input.serviceId ?? null,
    notes: input.notes,
  });
  await touchCarePlan(db, planId);
  return appointment;
}

export async function updateAppointment(
  db: Database,
  userId: string,
  appointmentId: string,
  input: AppointmentUpdateInput,
): Promise<AppointmentDto> {
  const owned = await findAppointmentWithOwner(db, userId, appointmentId);
  if (!owned) throw notFound("Appointment not found.");
  await validateReferences(db, input);
  const updated = await updateAppointmentRecord(db, appointmentId, {
    ...input,
    scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : undefined,
  });
  if (!updated) throw notFound("Appointment not found.");
  await touchCarePlan(db, updated.carePlanId);
  return updated;
}

export async function deleteAppointment(
  db: Database,
  userId: string,
  appointmentId: string,
): Promise<void> {
  const owned = await findAppointmentWithOwner(db, userId, appointmentId);
  if (!owned) throw notFound("Appointment not found.");
  await deleteAppointmentRecord(db, appointmentId);
  await touchCarePlan(db, owned.appointment.carePlanId);
}

export async function addExpense(
  db: Database,
  userId: string,
  planId: string,
  input: ExpenseCreateInput,
): Promise<ExpenseDto> {
  await requirePlan(db, userId, planId);
  await validateReferences(db, { appointmentId: input.appointmentId ?? null }, planId);
  const expense = await insertExpense(db, planId, {
    label: input.label,
    amount: input.amount,
    category: input.category,
    status: input.status,
    appointmentId: input.appointmentId ?? null,
  });
  await touchCarePlan(db, planId);
  return expense;
}

export async function updateExpense(
  db: Database,
  userId: string,
  expenseId: string,
  input: ExpenseUpdateInput,
): Promise<ExpenseDto> {
  const owned = await findExpenseWithOwner(db, userId, expenseId);
  if (!owned) throw notFound("Planned expense not found.");
  await validateReferences(
    db,
    { appointmentId: input.appointmentId ?? null },
    owned.expense.carePlanId,
  );
  const updated = await updateExpenseRecord(db, expenseId, input);
  if (!updated) throw notFound("Planned expense not found.");
  await touchCarePlan(db, updated.carePlanId);
  return updated;
}

export async function deleteExpense(
  db: Database,
  userId: string,
  expenseId: string,
): Promise<void> {
  const owned = await findExpenseWithOwner(db, userId, expenseId);
  if (!owned) throw notFound("Planned expense not found.");
  await deleteExpenseRecord(db, expenseId);
  await touchCarePlan(db, owned.expense.carePlanId);
}

export async function addReminder(
  db: Database,
  userId: string,
  planId: string,
  input: ReminderCreateInput,
): Promise<ReminderDto> {
  await requirePlan(db, userId, planId);
  const reminder = await insertReminder(db, planId, {
    title: input.title,
    dueAt: new Date(input.dueAt),
  });
  await touchCarePlan(db, planId);
  return reminder;
}

export async function updateReminder(
  db: Database,
  userId: string,
  reminderId: string,
  input: ReminderUpdateInput,
): Promise<ReminderDto> {
  const owned = await findReminderWithOwner(db, userId, reminderId);
  if (!owned) throw notFound("Reminder not found.");
  const updated = await updateReminderRecord(db, reminderId, {
    ...input,
    dueAt: input.dueAt ? new Date(input.dueAt) : undefined,
  });
  if (!updated) throw notFound("Reminder not found.");
  await touchCarePlan(db, updated.carePlanId);
  return updated;
}

export async function deleteReminder(
  db: Database,
  userId: string,
  reminderId: string,
): Promise<void> {
  const owned = await findReminderWithOwner(db, userId, reminderId);
  if (!owned) throw notFound("Reminder not found.");
  await deleteReminderRecord(db, reminderId);
  await touchCarePlan(db, owned.reminder.carePlanId);
}

export async function listSaved(
  db: Database,
  userId: string,
): Promise<SavedProviderDto[]> {
  return findSavedProviders(db, userId);
}

export async function saveProvider(
  db: Database,
  userId: string,
  providerId: string,
): Promise<SavedProviderDto[]> {
  if (!(await activeProviderExists(db, providerId))) {
    throw notFound("Provider not found.");
  }
  await insertSavedProvider(db, userId, providerId);
  return findSavedProviders(db, userId);
}

export async function unsaveProvider(
  db: Database,
  userId: string,
  providerId: string,
): Promise<SavedProviderDto[]> {
  await deleteSavedProvider(db, userId, providerId);
  return findSavedProviders(db, userId);
}

export async function eraseCareData(db: Database, userId: string): Promise<void> {
  await clearCareData(db, userId);
}
