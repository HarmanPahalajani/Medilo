import { and, asc, desc, eq, inArray } from "drizzle-orm";
import type {
  AppointmentDto,
  AppointmentStatus,
  CarePlanDetail,
  CarePlanDto,
  CarePlanStatus,
  ExpenseCategory,
  ExpenseDto,
  ExpenseStatus,
  ReminderDto,
  SavedProviderDto,
} from "@medilo/shared";
import type { Database } from "../db/client";
import {
  appointments,
  carePlans,
  plannedExpenses,
  providers,
  reminders,
  savedProviders,
  services,
} from "../db/schema";

type PlanRow = typeof carePlans.$inferSelect;
type AppointmentRow = typeof appointments.$inferSelect;
type ExpenseRow = typeof plannedExpenses.$inferSelect;
type ReminderRow = typeof reminders.$inferSelect;

function toPlanDto(row: PlanRow): CarePlanDto {
  return {
    id: row.id,
    userId: row.userId,
    profileId: row.profileId ?? null,
    title: row.title,
    notes: row.notes,
    outOfPocketAssumptions: row.outOfPocketAssumptions ?? null,
    status: row.status as CarePlanStatus,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toAppointmentDto(
  row: AppointmentRow,
  providerName: string | null,
  serviceName: string | null,
): AppointmentDto {
  return {
    id: row.id,
    carePlanId: row.carePlanId,
    title: row.title,
    scheduledAt: row.scheduledAt.toISOString(),
    providerId: row.providerId,
    providerName,
    serviceId: row.serviceId,
    serviceName,
    status: row.status as AppointmentStatus,
    notes: row.notes,
  };
}

function toExpenseDto(row: ExpenseRow): ExpenseDto {
  return {
    id: row.id,
    carePlanId: row.carePlanId,
    appointmentId: row.appointmentId,
    label: row.label,
    amount: row.amount,
    category: row.category as ExpenseCategory,
    status: row.status as ExpenseStatus,
  };
}

function toReminderDto(row: ReminderRow): ReminderDto {
  return {
    id: row.id,
    carePlanId: row.carePlanId,
    title: row.title,
    dueAt: row.dueAt.toISOString(),
    completed: row.completed,
    completedAt: row.completedAt?.toISOString() ?? null,
    notifyEnabled: row.notifyEnabled,
    notifyOffsetMinutes: row.notifyOffsetMinutes,
    lastNotifiedAt: row.lastNotifiedAt?.toISOString() ?? null,
    channel: row.channel,
  };
}

async function hydratePlans(db: Database, plans: PlanRow[]): Promise<CarePlanDetail[]> {
  if (plans.length === 0) return [];
  const ids = plans.map((plan) => plan.id);

  const [appointmentRows, expenseRows, reminderRows] = await Promise.all([
    db
      .select({
        appointment: appointments,
        providerName: providers.name,
        serviceName: services.name,
      })
      .from(appointments)
      .leftJoin(providers, eq(appointments.providerId, providers.id))
      .leftJoin(services, eq(appointments.serviceId, services.id))
      .where(inArray(appointments.carePlanId, ids))
      .orderBy(asc(appointments.scheduledAt)),
    db
      .select()
      .from(plannedExpenses)
      .where(inArray(plannedExpenses.carePlanId, ids))
      .orderBy(asc(plannedExpenses.createdAt)),
    db
      .select()
      .from(reminders)
      .where(inArray(reminders.carePlanId, ids))
      .orderBy(asc(reminders.dueAt)),
  ]);

  return plans.map((plan) => {
    const planAppointments = appointmentRows
      .filter((row) => row.appointment.carePlanId === plan.id)
      .map((row) =>
        toAppointmentDto(row.appointment, row.providerName, row.serviceName),
      );
    const planExpenses = expenseRows
      .filter((row) => row.carePlanId === plan.id)
      .map(toExpenseDto);
    const planReminders = reminderRows
      .filter((row) => row.carePlanId === plan.id)
      .map(toReminderDto);

    const planned = planExpenses
      .filter((expense) => expense.status === "planned")
      .reduce((sum, expense) => sum + expense.amount, 0);
    const paid = planExpenses
      .filter((expense) => expense.status === "paid")
      .reduce((sum, expense) => sum + expense.amount, 0);

    return {
      ...toPlanDto(plan),
      appointments: planAppointments,
      expenses: planExpenses,
      reminders: planReminders,
      totals: { planned, paid, total: planned + paid },
    };
  });
}

export async function findCarePlans(db: Database, userId: string): Promise<CarePlanDetail[]> {
  const plans = await db
    .select()
    .from(carePlans)
    .where(eq(carePlans.userId, userId))
    .orderBy(desc(carePlans.updatedAt));
  return hydratePlans(db, plans);
}

export async function findCarePlan(
  db: Database,
  userId: string,
  planId: string,
): Promise<CarePlanDetail | null> {
  const [plan] = await db
    .select()
    .from(carePlans)
    .where(and(eq(carePlans.id, planId), eq(carePlans.userId, userId)))
    .limit(1);
  if (!plan) return null;
  const [detail] = await hydratePlans(db, [plan]);
  return detail ?? null;
}

export async function carePlanExists(
  db: Database,
  userId: string,
  planId: string,
): Promise<boolean> {
  const [row] = await db
    .select({ id: carePlans.id })
    .from(carePlans)
    .where(and(eq(carePlans.id, planId), eq(carePlans.userId, userId)))
    .limit(1);
  return Boolean(row);
}

export async function insertCarePlan(
  db: Database,
  userId: string,
  values: {
    title: string;
    notes?: string;
    profileId?: string | null;
    outOfPocketAssumptions?: Record<string, unknown> | null;
  },
): Promise<CarePlanDetail> {
  const [plan] = await db
    .insert(carePlans)
    .values({
      userId,
      title: values.title,
      notes: values.notes ?? null,
      profileId: values.profileId ?? null,
      outOfPocketAssumptions: values.outOfPocketAssumptions ?? null,
    })
    .returning();
  const [detail] = await hydratePlans(db, [plan!]);
  return detail!;
}

export async function updateCarePlanRecord(
  db: Database,
  userId: string,
  planId: string,
  values: {
    title?: string;
    notes?: string | null;
    status?: CarePlanStatus;
    profileId?: string | null;
    outOfPocketAssumptions?: Record<string, unknown> | null;
  },
): Promise<CarePlanDetail | null> {
  const [plan] = await db
    .update(carePlans)
    .set({ ...values, updatedAt: new Date() })
    .where(and(eq(carePlans.id, planId), eq(carePlans.userId, userId)))
    .returning();
  if (!plan) return null;
  const [detail] = await hydratePlans(db, [plan]);
  return detail ?? null;
}

export async function deleteCarePlanRecord(
  db: Database,
  userId: string,
  planId: string,
): Promise<boolean> {
  const deleted = await db
    .delete(carePlans)
    .where(and(eq(carePlans.id, planId), eq(carePlans.userId, userId)))
    .returning({ id: carePlans.id });
  return deleted.length > 0;
}

export async function touchCarePlan(db: Database, planId: string): Promise<void> {
  await db.update(carePlans).set({ updatedAt: new Date() }).where(eq(carePlans.id, planId));
}

export async function findAppointmentWithOwner(
  db: Database,
  userId: string,
  appointmentId: string,
): Promise<{ appointment: AppointmentRow } | null> {
  const [row] = await db
    .select({ appointment: appointments })
    .from(appointments)
    .innerJoin(carePlans, eq(appointments.carePlanId, carePlans.id))
    .where(and(eq(appointments.id, appointmentId), eq(carePlans.userId, userId)))
    .limit(1);
  return row ?? null;
}

export async function findAppointmentDto(
  db: Database,
  appointmentId: string,
): Promise<AppointmentDto | null> {
  const [row] = await db
    .select({
      appointment: appointments,
      providerName: providers.name,
      serviceName: services.name,
    })
    .from(appointments)
    .leftJoin(providers, eq(appointments.providerId, providers.id))
    .leftJoin(services, eq(appointments.serviceId, services.id))
    .where(eq(appointments.id, appointmentId))
    .limit(1);
  return row ? toAppointmentDto(row.appointment, row.providerName, row.serviceName) : null;
}

export async function insertAppointment(
  db: Database,
  planId: string,
  values: {
    title: string;
    scheduledAt: Date;
    providerId: string | null;
    serviceId: string | null;
    notes?: string;
  },
): Promise<AppointmentDto> {
  const [row] = await db
    .insert(appointments)
    .values({
      carePlanId: planId,
      title: values.title,
      scheduledAt: values.scheduledAt,
      providerId: values.providerId,
      serviceId: values.serviceId,
      notes: values.notes ?? null,
    })
    .returning();
  const dto = await findAppointmentDto(db, row!.id);
  return dto!;
}

export async function updateAppointmentRecord(
  db: Database,
  appointmentId: string,
  values: {
    title?: string;
    scheduledAt?: Date;
    providerId?: string | null;
    serviceId?: string | null;
    status?: AppointmentStatus;
    notes?: string | null;
  },
): Promise<AppointmentDto | null> {
  const [row] = await db
    .update(appointments)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(appointments.id, appointmentId))
    .returning();
  if (!row) return null;
  return findAppointmentDto(db, row.id);
}

export async function deleteAppointmentRecord(
  db: Database,
  appointmentId: string,
): Promise<void> {
  await db.delete(appointments).where(eq(appointments.id, appointmentId));
}

export async function findExpenseWithOwner(
  db: Database,
  userId: string,
  expenseId: string,
): Promise<{ expense: ExpenseRow } | null> {
  const [row] = await db
    .select({ expense: plannedExpenses })
    .from(plannedExpenses)
    .innerJoin(carePlans, eq(plannedExpenses.carePlanId, carePlans.id))
    .where(and(eq(plannedExpenses.id, expenseId), eq(carePlans.userId, userId)))
    .limit(1);
  return row ?? null;
}

export async function findExpenseDto(
  db: Database,
  expenseId: string,
): Promise<ExpenseDto | null> {
  const [row] = await db
    .select()
    .from(plannedExpenses)
    .where(eq(plannedExpenses.id, expenseId))
    .limit(1);
  return row ? toExpenseDto(row) : null;
}

export async function insertExpense(
  db: Database,
  planId: string,
  values: {
    label: string;
    amount: number;
    category: ExpenseCategory;
    status: ExpenseStatus;
    appointmentId: string | null;
  },
): Promise<ExpenseDto> {
  const [row] = await db
    .insert(plannedExpenses)
    .values({ carePlanId: planId, ...values })
    .returning();
  return toExpenseDto(row!);
}

export async function updateExpenseRecord(
  db: Database,
  expenseId: string,
  values: {
    label?: string;
    amount?: number;
    category?: ExpenseCategory;
    status?: ExpenseStatus;
    appointmentId?: string | null;
  },
): Promise<ExpenseDto | null> {
  const [row] = await db
    .update(plannedExpenses)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(plannedExpenses.id, expenseId))
    .returning();
  return row ? toExpenseDto(row) : null;
}

export async function deleteExpenseRecord(db: Database, expenseId: string): Promise<void> {
  await db.delete(plannedExpenses).where(eq(plannedExpenses.id, expenseId));
}

export async function findReminderWithOwner(
  db: Database,
  userId: string,
  reminderId: string,
): Promise<{ reminder: ReminderRow } | null> {
  const [row] = await db
    .select({ reminder: reminders })
    .from(reminders)
    .innerJoin(carePlans, eq(reminders.carePlanId, carePlans.id))
    .where(and(eq(reminders.id, reminderId), eq(carePlans.userId, userId)))
    .limit(1);
  return row ?? null;
}

export async function insertReminder(
  db: Database,
  planId: string,
  values: {
    title: string;
    dueAt: Date;
    notifyEnabled?: boolean;
    notifyOffsetMinutes?: number;
    channel?: string;
  },
): Promise<ReminderDto> {
  const [row] = await db
    .insert(reminders)
    .values({
      carePlanId: planId,
      title: values.title,
      dueAt: values.dueAt,
      notifyEnabled: values.notifyEnabled ?? false,
      notifyOffsetMinutes: values.notifyOffsetMinutes ?? 60,
      channel: values.channel ?? "in_app",
    })
    .returning();
  return toReminderDto(row!);
}

export async function updateReminderRecord(
  db: Database,
  reminderId: string,
  values: {
    title?: string;
    dueAt?: Date;
    completed?: boolean;
    notifyEnabled?: boolean;
    notifyOffsetMinutes?: number;
    channel?: string;
  },
): Promise<ReminderDto | null> {
  const completedAt =
    values.completed === undefined ? undefined : values.completed ? new Date() : null;
  const [row] = await db
    .update(reminders)
    .set({ ...values, completedAt, updatedAt: new Date() })
    .where(eq(reminders.id, reminderId))
    .returning();
  return row ? toReminderDto(row) : null;
}

export async function deleteReminderRecord(db: Database, reminderId: string): Promise<void> {
  await db.delete(reminders).where(eq(reminders.id, reminderId));
}

export async function findSavedProviders(
  db: Database,
  userId: string,
): Promise<SavedProviderDto[]> {
  const rows = await db
    .select({
      providerId: savedProviders.providerId,
      savedAt: savedProviders.createdAt,
      id: providers.id,
      slug: providers.slug,
      name: providers.name,
      type: providers.type,
      city: providers.city,
      state: providers.state,
      phone: providers.phone,
      verified: providers.verified,
      isDemo: providers.isDemo,
    })
    .from(savedProviders)
    .innerJoin(providers, eq(savedProviders.providerId, providers.id))
    .where(eq(savedProviders.userId, userId))
    .orderBy(desc(savedProviders.createdAt));

  return rows.map((row) => ({
    providerId: row.providerId,
    savedAt: row.savedAt.toISOString(),
    provider: {
      id: row.id,
      slug: row.slug,
      name: row.name,
      type: row.type,
      city: row.city,
      state: row.state,
      phone: row.phone,
      verified: row.verified,
      isDemo: row.isDemo,
    },
  }));
}

export async function insertSavedProvider(
  db: Database,
  userId: string,
  providerId: string,
): Promise<void> {
  await db.insert(savedProviders).values({ userId, providerId }).onConflictDoNothing();
}

export async function deleteSavedProvider(
  db: Database,
  userId: string,
  providerId: string,
): Promise<void> {
  await db
    .delete(savedProviders)
    .where(and(eq(savedProviders.userId, userId), eq(savedProviders.providerId, providerId)));
}

export async function clearCareData(db: Database, userId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.delete(carePlans).where(eq(carePlans.userId, userId));
    await tx.delete(savedProviders).where(eq(savedProviders.userId, userId));
  });
}
