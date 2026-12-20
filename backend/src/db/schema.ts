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

export const carePlans = pgTable(
  "care_plans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    notes: text("notes"),
    status: carePlanStatusEnum("status").notNull().default("active"),
    ...timestamps,
  },
  (table) => [index("care_plans_user_idx").on(table.userId)],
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
    ...timestamps,
  },
  (table) => [
    index("reminders_plan_due_idx").on(table.carePlanId, table.dueAt),
    index("reminders_completed_idx").on(table.completed),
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
  carePlans,
  appointments,
  plannedExpenses,
  reminders,
  auditEvents,
};
