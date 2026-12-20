import type {
  AppointmentStatus,
  CarePlanStatus,
  ExpenseCategory,
  ExpenseStatus,
} from "@swasthya/shared";

export const PLAN_STATUS_LABELS: Record<CarePlanStatus, string> = {
  active: "Active",
  completed: "Completed",
  archived: "Archived",
};

export const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  planned: "Planned",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const EXPENSE_STATUS_LABELS: Record<ExpenseStatus, string> = {
  planned: "Planned",
  paid: "Paid",
};

export const EXPENSE_CATEGORY_LABELS_WITH_OTHER: Record<ExpenseCategory, string> = {
  consultation: "Consultation",
  diagnostics: "Diagnostics",
  procedure: "Procedure",
  medicine: "Medicines",
  follow_up: "Follow-up",
  other: "Other",
};

export const EXPENSE_CATEGORY_LIST: ExpenseCategory[] = [
  "consultation",
  "diagnostics",
  "procedure",
  "medicine",
  "follow_up",
  "other",
];
