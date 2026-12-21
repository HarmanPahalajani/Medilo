import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/* ------------------------------------------------------------------ */
/* Enums (kept in sync with packages/shared/src/enums.ts)              */
/* ------------------------------------------------------------------ */

export const userRoleEnum = pgEnum("user_role", ["patient", "admin"]);
export const providerTypeEnum = pgEnum("provider_type", [
  "hospital",
  "clinic",
  "diagnostic_center",
  "doctor",
]);
export const serviceCategoryEnum = pgEnum("service_category", [
  "consultation",
  "diagnostic",
  "procedure",
  "medicine",
  "follow_up",
]);
export const roomCategoryEnum = pgEnum("room_category", [
  "general",
  "semi_private",
  "private",
  "icu",
]);
export const priceConfidenceEnum = pgEnum("price_confidence", ["low", "medium", "high"]);
export const sourceTypeEnum = pgEnum("source_type", [
  "synthetic_demo",
  "provider_submitted",
  "public_reference",
]);
export const carePlanStatusEnum = pgEnum("care_plan_status", [
  "active",
  "completed",
  "archived",
]);
export const appointmentStatusEnum = pgEnum("appointment_status", [
  "planned",
  "completed",
  "cancelled",
]);
export const expenseStatusEnum = pgEnum("expense_status", ["planned", "paid"]);
export const expenseCategoryEnum = pgEnum("expense_category", [
  "consultation",
  "diagnostics",
  "procedure",
  "medicine",
  "follow_up",
  "other",
]);

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

/* ------------------------------------------------------------------ */
/* Identity                                                            */
/* ------------------------------------------------------------------ */

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    firebaseUid: text("firebase_uid"),
    passwordHash: text("password_hash").notNull(),
    fullName: text("full_name").notNull(),
    role: userRoleEnum("role").notNull().default("patient"),
    isDemo: boolean("is_demo").notNull().default(false),
    consentAt: timestamp("consent_at", { withTimezone: true }).notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("users_email_unique").on(sql`lower(${table.email})`),
    uniqueIndex("users_firebase_uid_unique").on(table.firebaseUid),
  ],
);

/* ------------------------------------------------------------------ */
/* Provider directory                                                  */
/* ------------------------------------------------------------------ */

export const providers = pgTable(
  "providers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    type: providerTypeEnum("type").notNull(),
    description: text("description").notNull(),
    addressLine: text("address_line").notNull(),
    city: text("city").notNull(),
    state: text("state").notNull(),
    pincode: text("pincode").notNull(),
    latitude: doublePrecision("latitude").notNull(),
    longitude: doublePrecision("longitude").notNull(),
    phone: text("phone").notNull(),
    website: text("website"),
    openingHours: text("opening_hours"),
    externalSource: text("external_source"),
    externalId: text("external_id"),
    sourceUrl: text("source_url"),
    sourceUpdatedAt: timestamp("source_updated_at", { withTimezone: true }),
    lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
    verified: boolean("verified").notNull().default(false),
    active: boolean("active").notNull().default(true),
    isDemo: boolean("is_demo").notNull().default(false),
    ...timestamps,
  },
  (table) => [
    index("providers_city_idx").on(table.city),
    index("providers_type_idx").on(table.type),
    index("providers_active_idx").on(table.active),
    index("providers_name_idx").on(table.name),
    uniqueIndex("providers_external_source_id_unique").on(table.externalSource, table.externalId),
    check("providers_latitude_check", sql`${table.latitude} BETWEEN -90 AND 90`),
    check("providers_longitude_check", sql`${table.longitude} BETWEEN -180 AND 180`),
  ],
);

export const specialties = pgTable("specialties", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const providerSpecialties = pgTable(
  "provider_specialties",
  {
    providerId: uuid("provider_id")
      .notNull()
      .references(() => providers.id, { onDelete: "cascade" }),
    specialtyId: uuid("specialty_id")
      .notNull()
      .references(() => specialties.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.providerId, table.specialtyId] }),
    index("provider_specialties_specialty_idx").on(table.specialtyId),
  ],
);

export const services = pgTable(
  "services",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    category: serviceCategoryEnum("category").notNull(),
    description: text("description").notNull(),
    active: boolean("active").notNull().default(true),
    isDemo: boolean("is_demo").notNull().default(false),
    ...timestamps,
  },
  (table) => [
    index("services_category_idx").on(table.category),
    index("services_name_idx").on(table.name),
  ],
);

export const providerServices = pgTable(
  "provider_services",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    providerId: uuid("provider_id")
      .notNull()
      .references(() => providers.id, { onDelete: "cascade" }),
    serviceId: uuid("service_id")
      .notNull()
      .references(() => services.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("provider_services_unique").on(table.providerId, table.serviceId),
    index("provider_services_service_idx").on(table.serviceId),
  ],
);

export const serviceComponents = pgTable(
  "service_components",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    parentServiceId: uuid("parent_service_id")
      .notNull()
      .references(() => services.id, { onDelete: "cascade" }),
    componentServiceId: uuid("component_service_id")
      .notNull()
      .references(() => services.id, { onDelete: "restrict" }),
    quantity: integer("quantity").notNull().default(1),
    note: text("note"),
  },
  (table) => [
    uniqueIndex("service_components_unique").on(table.parentServiceId, table.componentServiceId),
    index("service_components_component_idx").on(table.componentServiceId),
    check("service_components_quantity_check", sql`${table.quantity} > 0`),
    check(
      "service_components_no_self_reference",
      sql`${table.parentServiceId} <> ${table.componentServiceId}`,
    ),
  ],
);

export const dataSources = pgTable(
  "data_sources",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    publisher: text("publisher").notNull(),
    url: text("url"),
    type: sourceTypeEnum("type").notNull(),
    description: text("description").notNull(),
    lastVerifiedAt: timestamp("last_verified_at", { withTimezone: true }).notNull(),
    isDemo: boolean("is_demo").notNull().default(true),
    ...timestamps,
  },
  (table) => [index("data_sources_type_idx").on(table.type)],
);

export const pricingRecords = pgTable(
  "pricing_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    providerId: uuid("provider_id")
      .notNull()
      .references(() => providers.id, { onDelete: "cascade" }),
    serviceId: uuid("service_id")
      .notNull()
      .references(() => services.id, { onDelete: "cascade" }),
    roomCategory: roomCategoryEnum("room_category"),
    minPrice: integer("min_price").notNull(),
    maxPrice: integer("max_price").notNull(),
    confidence: priceConfidenceEnum("confidence").notNull(),
    sourceId: uuid("source_id")
      .notNull()
      .references(() => dataSources.id, { onDelete: "restrict" }),
    effectiveFrom: date("effective_from", { mode: "string" }).notNull(),
    effectiveTo: date("effective_to", { mode: "string" }),
    lastUpdatedAt: timestamp("last_updated_at", { withTimezone: true }).notNull(),
    notes: text("notes"),
    active: boolean("active").notNull().default(true),
    isDemo: boolean("is_demo").notNull().default(false),
    ...timestamps,
  },
  (table) => [
    index("pricing_provider_service_idx").on(table.providerId, table.serviceId),
    index("pricing_service_idx").on(table.serviceId),
    index("pricing_active_idx").on(table.active),
    index("pricing_source_idx").on(table.sourceId),
    check("pricing_min_check", sql`${table.minPrice} >= 0`),
    check("pricing_max_check", sql`${table.maxPrice} >= ${table.minPrice}`),
    check(
      "pricing_effective_dates_check",
      sql`${table.effectiveTo} IS NULL OR ${table.effectiveTo} >= ${table.effectiveFrom}`,
    ),
  ],
);

/* ------------------------------------------------------------------ */
/* Patient workspace                                                   */
/* ------------------------------------------------------------------ */

export const savedProviders = pgTable(
  "saved_providers",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    providerId: uuid("provider_id")
      .notNull()
      .references(() => providers.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.providerId] }),
    index("saved_providers_user_idx").on(table.userId),
  ],
);

export const familyProfiles = pgTable(
  "family_profiles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerUserId: uuid("owner_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    displayName: text("display_name").notNull(),
    relationship: text("relationship").notNull().default("self"),
    ageYears: integer("age_years"),
    sex: text("sex").notNull().default("prefer_not_to_say"),
    city: text("city"),
    state: text("state"),
    bloodGroup: text("blood_group"),
    allergies: jsonb("allergies").$type<string[]>().notNull().default([]),
    chronicConditions: jsonb("chronic_conditions").$type<string[]>().notNull().default([]),
    emergencyContactName: text("emergency_contact_name"),
    emergencyContactPhone: text("emergency_contact_phone"),
    isPrimary: boolean("is_primary").notNull().default(false),
    ...timestamps,
  },
  (table) => [index("family_profiles_owner_idx").on(table.ownerUserId)],
);

export const carePlans = pgTable(
  "care_plans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    profileId: uuid("profile_id").references(() => familyProfiles.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    notes: text("notes"),
    outOfPocketAssumptions: jsonb("out_of_pocket_assumptions").$type<Record<string, unknown>>(),
    status: carePlanStatusEnum("status").notNull().default("active"),
    ...timestamps,
  },
  (table) => [
    index("care_plans_user_idx").on(table.userId),
    index("care_plans_profile_idx").on(table.profileId),
  ],
);

export const appointments = pgTable(
  "appointments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    carePlanId: uuid("care_plan_id")
      .notNull()
      .references(() => carePlans.id, { onDelete: "cascade" }),
    providerId: uuid("provider_id").references(() => providers.id, { onDelete: "set null" }),
    serviceId: uuid("service_id").references(() => services.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull(),
    status: appointmentStatusEnum("status").notNull().default("planned"),
    notes: text("notes"),
    ...timestamps,
  },
  (table) => [
    index("appointments_plan_idx").on(table.carePlanId, table.scheduledAt),
    index("appointments_provider_idx").on(table.providerId),
  ],
);

export const plannedExpenses = pgTable(
  "planned_expenses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    carePlanId: uuid("care_plan_id")
      .notNull()
      .references(() => carePlans.id, { onDelete: "cascade" }),
    appointmentId: uuid("appointment_id").references(() => appointments.id, {
      onDelete: "set null",
    }),
    label: text("label").notNull(),
    amount: integer("amount").notNull(),
    category: expenseCategoryEnum("category").notNull().default("other"),
    status: expenseStatusEnum("status").notNull().default("planned"),
    ...timestamps,
  },
  (table) => [
    index("planned_expenses_plan_idx").on(table.carePlanId),
    check("planned_expenses_amount_check", sql`${table.amount} >= 0`),
  ],
);

export const reminders = pgTable(
  "reminders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    carePlanId: uuid("care_plan_id")
      .notNull()
      .references(() => carePlans.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    completed: boolean("completed").notNull().default(false),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    notifyEnabled: boolean("notify_enabled").notNull().default(false),
    notifyOffsetMinutes: integer("notify_offset_minutes").notNull().default(60),
    lastNotifiedAt: timestamp("last_notified_at", { withTimezone: true }),
    channel: text("channel").notNull().default("in_app"),
    ...timestamps,
  },
  (table) => [
    index("reminders_plan_due_idx").on(table.carePlanId, table.dueAt),
    index("reminders_completed_idx").on(table.completed),
  ],
);

/* ------------------------------------------------------------------ */
/* Schemes, Documents & Crowdsourced Submissions (Phases 3-5)          */
/* ------------------------------------------------------------------ */

export const schemeCatalog = pgTable(
  "scheme_catalog",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").notNull().unique(),
    name: text("name").notNull(),
    nameHi: text("name_hi").notNull(),
    authority: text("authority").notNull(),
    officialUrl: text("official_url").notNull(),
    maxAnnualCoverInr: integer("max_annual_cover_inr"),
    rulesJson: jsonb("rules_json").$type<Record<string, unknown>>().notNull().default({}),
    verificationStatus: text("verification_status").notNull().default("verified"),
    lastVerifiedAt: timestamp("last_verified_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("scheme_catalog_code_idx").on(table.code)],
);

export const billAudits = pgTable(
  "bill_audits",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    serviceId: uuid("service_id").references(() => services.id, { onDelete: "set null" }),
    providerNameRaw: text("provider_name_raw"),
    city: text("city"),
    totalBilledInr: integer("total_billed_inr").notNull(),
    estimatedFairMinInr: integer("estimated_fair_min_inr"),
    estimatedFairMaxInr: integer("estimated_fair_max_inr"),
    extractedItems: jsonb("extracted_items").$type<Array<Record<string, unknown>>>().notNull().default([]),
    ocrConfidence: doublePrecision("ocr_confidence").notNull().default(1),
    extractionMethod: text("extraction_method").notNull().default("manual"),
    consentToAnonymizedShare: boolean("consent_to_anonymized_share").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("bill_audits_user_idx").on(table.userId, table.createdAt)],
);

export const reportSummaries = pgTable(
  "report_summaries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    profileId: uuid("profile_id").references(() => familyProfiles.id, { onDelete: "set null" }),
    reportType: text("report_type").notNull().default("lab_report"),
    plainSummaryEn: text("plain_summary_en").notNull(),
    plainSummaryHi: text("plain_summary_hi").notNull(),
    keyFindings: jsonb("key_findings").$type<string[]>().notNull().default([]),
    questionsForDoctor: jsonb("questions_for_doctor").$type<string[]>().notNull().default([]),
    redFlagsDetected: boolean("red_flags_detected").notNull().default(false),
    generationMode: text("generation_method").notNull().default("deterministic"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("report_summaries_user_idx").on(table.userId, table.createdAt)],
);

export const communityPriceSubmissions = pgTable(
  "community_price_submissions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    submittedByUserId: uuid("submitted_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    billAuditId: uuid("bill_audit_id").references(() => billAudits.id, { onDelete: "set null" }),
    providerId: uuid("provider_id")
      .notNull()
      .references(() => providers.id, { onDelete: "cascade" }),
    serviceId: uuid("service_id")
      .notNull()
      .references(() => services.id, { onDelete: "cascade" }),
    city: text("city").notNull(),
    roomCategory: roomCategoryEnum("room_category"),
    reportedTotalInr: integer("reported_total_inr").notNull(),
    outlierScoreMad: doublePrecision("outlier_score_mad"),
    status: text("status").notNull().default("pending"),
    moderationNote: text("moderation_note"),
    reviewedByUserId: uuid("reviewed_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("community_submissions_status_idx").on(table.status, table.createdAt),
    index("community_submissions_provider_service_idx").on(table.providerId, table.serviceId),
  ],
);

/* ------------------------------------------------------------------ */
/* Admin audit trail                                                   */
/* ------------------------------------------------------------------ */

export const auditEvents = pgTable(
  "audit_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorUserId: uuid("actor_user_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    before: jsonb("before"),
    after: jsonb("after"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("audit_events_entity_idx").on(table.entityType, table.entityId),
    index("audit_events_created_idx").on(table.createdAt),
  ],
);

export const schema = {
  users,
  providers,
  specialties,
  providerSpecialties,
  services,
  providerServices,
  serviceComponents,
  dataSources,
  pricingRecords,
  savedProviders,
  familyProfiles,
  carePlans,
  appointments,
  plannedExpenses,
  reminders,
  schemeCatalog,
  billAudits,
  reportSummaries,
  communityPriceSubmissions,
  auditEvents,
};
