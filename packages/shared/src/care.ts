import { z } from "zod";
import {
  APPOINTMENT_STATUSES,
  CARE_PLAN_STATUSES,
  EXPENSE_CATEGORIES,
  EXPENSE_STATUSES,
  type AppointmentStatus,
  type CarePlanStatus,
  type ExpenseCategory,
  type ExpenseStatus,
} from "./enums";

const optionalNotes = z
  .preprocess(
    (value) => (value === "" ? undefined : value),
    z.string().trim().max(1000).optional(),
  );

const optionalNullableId = z.preprocess(
  (value) => (value === "" || value === undefined ? null : value),
  z.uuid().nullable(),
);

const dateTimeSchema = z
  .string()
  .trim()
  .refine(
    (value) => value.includes("T") && !Number.isNaN(Date.parse(value)),
    "Enter a valid date and time",
  );

export const carePlanCreateSchema = z.object({
  title: z.string().trim().min(3, "Give your care plan a title").max(100),
  notes: optionalNotes,
  profileId: optionalNullableId.optional().default(null),
  outOfPocketAssumptions: z.record(z.string(), z.unknown()).nullable().optional(),
});

export const carePlanUpdateSchema = z
  .object({
    title: z.string().trim().min(3).max(100).optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
    status: z.enum(CARE_PLAN_STATUSES).optional(),
    profileId: optionalNullableId.optional(),
    outOfPocketAssumptions: z.record(z.string(), z.unknown()).nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field to update");

export const appointmentCreateSchema = z.object({
  title: z.string().trim().min(2, "Enter an appointment or test name").max(120),
  scheduledAt: dateTimeSchema,
  providerId: optionalNullableId.optional().default(null),
  serviceId: optionalNullableId.optional().default(null),
  notes: optionalNotes,
});

export const appointmentUpdateSchema = z
  .object({
    title: z.string().trim().min(2).max(120).optional(),
    scheduledAt: dateTimeSchema.optional(),
    providerId: optionalNullableId.optional(),
    serviceId: optionalNullableId.optional(),
    status: z.enum(APPOINTMENT_STATUSES).optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field to update");

export const expenseCreateSchema = z.object({
  label: z.string().trim().min(2, "Enter an expense label").max(120),
  amount: z.coerce
    .number()
    .int("Use whole rupees")
    .min(0, "Amount cannot be negative")
    .max(100_000_000),
  category: z.enum(EXPENSE_CATEGORIES).default("other"),
  status: z.enum(EXPENSE_STATUSES).default("planned"),
  appointmentId: optionalNullableId.optional().default(null),
});

export const expenseUpdateSchema = z
  .object({
    label: z.string().trim().min(2).max(120).optional(),
    amount: z.coerce.number().int().min(0).max(100_000_000).optional(),
    category: z.enum(EXPENSE_CATEGORIES).optional(),
    status: z.enum(EXPENSE_STATUSES).optional(),
    appointmentId: optionalNullableId.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field to update");

export const reminderCreateSchema = z.object({
  title: z.string().trim().min(2, "Enter a reminder").max(140),
  dueAt: dateTimeSchema,
  notifyEnabled: z.boolean().default(false),
  notifyOffsetMinutes: z.coerce.number().int().min(0).max(10_080).default(60),
  channel: z.enum(["in_app", "push", "local_alarm"]).default("in_app"),
});

export const reminderUpdateSchema = z
  .object({
    title: z.string().trim().min(2).max(140).optional(),
    dueAt: dateTimeSchema.optional(),
    completed: z.boolean().optional(),
    notifyEnabled: z.boolean().optional(),
    notifyOffsetMinutes: z.coerce.number().int().min(0).max(10_080).optional(),
    channel: z.enum(["in_app", "push", "local_alarm"]).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field to update");

export const savedProviderCreateSchema = z.object({
  providerId: z.uuid("Choose a provider"),
});

export type CarePlanCreateInput = z.infer<typeof carePlanCreateSchema>;
export type CarePlanUpdateInput = z.infer<typeof carePlanUpdateSchema>;
export type AppointmentCreateInput = z.infer<typeof appointmentCreateSchema>;
export type AppointmentUpdateInput = z.infer<typeof appointmentUpdateSchema>;
export type ExpenseCreateInput = z.infer<typeof expenseCreateSchema>;
export type ExpenseUpdateInput = z.infer<typeof expenseUpdateSchema>;
export type ReminderCreateInput = z.infer<typeof reminderCreateSchema>;
export type ReminderUpdateInput = z.infer<typeof reminderUpdateSchema>;

export interface AppointmentDto {
  id: string;
  carePlanId: string;
  title: string;
  scheduledAt: string;
  providerId: string | null;
  providerName: string | null;
  serviceId: string | null;
  serviceName: string | null;
  status: AppointmentStatus;
  notes: string | null;
}

export interface ExpenseDto {
  id: string;
  carePlanId: string;
  appointmentId: string | null;
  label: string;
  amount: number;
  category: ExpenseCategory;
  status: ExpenseStatus;
}

export interface ReminderDto {
  id: string;
  carePlanId: string;
  title: string;
  dueAt: string;
  completed: boolean;
  completedAt: string | null;
  notifyEnabled: boolean;
  notifyOffsetMinutes: number;
  lastNotifiedAt: string | null;
  channel: string;
}

export interface CarePlanDto {
  id: string;
  userId: string;
  profileId: string | null;
  title: string;
  notes: string | null;
  outOfPocketAssumptions: Record<string, unknown> | null;
  status: CarePlanStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CarePlanDetail extends CarePlanDto {
  appointments: AppointmentDto[];
  expenses: ExpenseDto[];
  reminders: ReminderDto[];
  totals: { planned: number; paid: number; total: number };
}

export interface SavedProviderDto {
  providerId: string;
  savedAt: string;
  provider: {
    id: string;
    slug: string;
    name: string;
    type: string;
    city: string;
    state: string;
    phone: string;
    verified: boolean;
    isDemo: boolean;
  };
}
