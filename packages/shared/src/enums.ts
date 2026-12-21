/** Shared enums and human-readable labels used by both API and web. */

export const USER_ROLES = ["patient", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const PROVIDER_TYPES = ["hospital", "clinic", "diagnostic_center", "doctor"] as const;
export type ProviderType = (typeof PROVIDER_TYPES)[number];
export const PROVIDER_TYPE_LABELS: Record<ProviderType, string> = {
  hospital: "Hospital",
  clinic: "Clinic",
  diagnostic_center: "Diagnostic centre",
  doctor: "Doctor",
};

export const SERVICE_CATEGORIES = [
  "consultation",
  "diagnostic",
  "procedure",
  "medicine",
  "follow_up",
] as const;
export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number];
export const SERVICE_CATEGORY_LABELS: Record<ServiceCategory, string> = {
  consultation: "Consultation",
  diagnostic: "Diagnostics",
  procedure: "Procedure / treatment",
  medicine: "Medicines",
  follow_up: "Follow-up",
};

export const ROOM_CATEGORIES = ["general", "semi_private", "private", "icu"] as const;
export type RoomCategory = (typeof ROOM_CATEGORIES)[number];
export const ROOM_CATEGORY_LABELS: Record<RoomCategory, string> = {
  general: "General ward",
  semi_private: "Semi-private room",
  private: "Private room",
  icu: "ICU",
};

export const PRICE_CONFIDENCES = ["low", "medium", "high"] as const;
export type PriceConfidence = (typeof PRICE_CONFIDENCES)[number];
export const PRICE_CONFIDENCE_LABELS: Record<PriceConfidence, string> = {
  low: "Low confidence",
  medium: "Medium confidence",
  high: "High confidence",
};

export const SOURCE_TYPES = [
  "synthetic_demo",
  "provider_submitted",
  "public_reference",
] as const;
export type SourceType = (typeof SOURCE_TYPES)[number];
export const SOURCE_TYPE_LABELS: Record<SourceType, string> = {
  synthetic_demo: "Synthetic demo dataset",
  provider_submitted: "Provider-submitted tariff",
  public_reference: "Public reference rates",
};

export const CARE_PLAN_STATUSES = ["active", "completed", "archived"] as const;
export type CarePlanStatus = (typeof CARE_PLAN_STATUSES)[number];

export const APPOINTMENT_STATUSES = ["planned", "completed", "cancelled"] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const EXPENSE_STATUSES = ["planned", "paid"] as const;
export type ExpenseStatus = (typeof EXPENSE_STATUSES)[number];
export const EXPENSE_CATEGORIES = [
  "consultation",
  "diagnostics",
  "procedure",
  "medicine",
  "follow_up",
  "other",
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  consultation: "Consultation",
  diagnostics: "Diagnostics",
  procedure: "Procedure",
  medicine: "Medicines",
  follow_up: "Follow-up",
  other: "Other",
};

export const EMERGENCY_HELPLINE = "108";
export const AMBULANCE_HELPLINE = "102";
