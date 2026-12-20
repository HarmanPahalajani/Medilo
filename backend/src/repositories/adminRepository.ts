import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  inArray,
  or,
  type SQL,
} from "drizzle-orm";
import type {
  AdminPricingRecord,
  AdminProvider,
  AdminService,
  AdminSource,
  AdminStats,
  AuditEventDto,
  PriceConfidence,
  ProviderType,
  RoomCategory,
  ServiceCategory,
  SourceType,
} from "@swasthya/shared";
import type { Database } from "../db/client";
import {
  auditEvents,
  carePlans,
  dataSources,
  pricingRecords,
  providerSpecialties,
  providers,
  services,
  specialties,
  users,
} from "../db/schema";
import { toSourceDto } from "./mappers";

type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
type ProviderRow = typeof providers.$inferSelect;
type ServiceRow = typeof services.$inferSelect;
type SourceRow = typeof dataSources.$inferSelect;
type PricingRow = typeof pricingRecords.$inferSelect;

export interface AuditInput {
  actorUserId: string;
  action: string;
  entityType: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
}

async function writeAudit(tx: Transaction, audit: AuditInput): Promise<void> {
  await tx.insert(auditEvents).values({
    actorUserId: audit.actorUserId,
    action: audit.action,
    entityType: audit.entityType,
    entityId: audit.entityId,
    before: audit.before ?? null,
    after: audit.after ?? null,
  });
}

/* ------------------------------- Providers ------------------------------- */

function toAdminProvider(
  row: ProviderRow,
  specialtyRows: Array<{ specialtyId: string; name: string }>,
  pricingCount: number,
): AdminProvider {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    type: row.type as ProviderType,
    description: row.description,
    addressLine: row.addressLine,
    city: row.city,
    state: row.state,
    pincode: row.pincode,
    latitude: row.latitude,
    longitude: row.longitude,
    phone: row.phone,
    website: row.website,
    verified: row.verified,
    active: row.active,
    isDemo: row.isDemo,
    specialtyIds: specialtyRows.map((item) => item.specialtyId),
    specialtyNames: specialtyRows.map((item) => item.name),
    pricingCount,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function findAdminProviderById(
  db: Database,
  id: string,
): Promise<AdminProvider | null> {
  const [row] = await db.select().from(providers).where(eq(providers.id, id)).limit(1);
  if (!row) return null;
  const [specialtyRows, priceCount] = await Promise.all([
    db
      .select({ specialtyId: specialties.id, name: specialties.name })
      .from(providerSpecialties)
      .innerJoin(specialties, eq(providerSpecialties.specialtyId, specialties.id))
      .where(eq(providerSpecialties.providerId, id)),
    db
      .select({ value: count() })
      .from(pricingRecords)
      .where(eq(pricingRecords.providerId, id)),
  ]);
  return toAdminProvider(row, specialtyRows, Number(priceCount[0]?.value ?? 0));
}

export async function listAdminProviders(
  db: Database,
  params: { q?: string; page: number; pageSize: number },
): Promise<{ items: AdminProvider[]; total: number }> {
  const filter: SQL | undefined = params.q
    ? or(
        ilike(providers.name, `%${params.q}%`),
        ilike(providers.city, `%${params.q}%`),
        ilike(providers.slug, `%${params.q}%`),
      )
    : undefined;

  const [rows, totalRows] = await Promise.all([
    db
      .select()
      .from(providers)
      .where(filter)
      .orderBy(desc(providers.updatedAt), asc(providers.name))
      .limit(params.pageSize)
      .offset((params.page - 1) * params.pageSize),
    db.select({ value: count() }).from(providers).where(filter),
  ]);

  const ids = rows.map((row) => row.id);
  const [specialtyRows, priceRows] = await Promise.all([
    ids.length
      ? db
          .select({
            providerId: providerSpecialties.providerId,
            specialtyId: specialties.id,
            name: specialties.name,
          })
          .from(providerSpecialties)
          .innerJoin(specialties, eq(providerSpecialties.specialtyId, specialties.id))
          .where(inArray(providerSpecialties.providerId, ids))
      : Promise.resolve([]),
    ids.length
      ? db
          .select({ providerId: pricingRecords.providerId, value: count() })
          .from(pricingRecords)
          .where(inArray(pricingRecords.providerId, ids))
          .groupBy(pricingRecords.providerId)
      : Promise.resolve([]),
  ]);

  const priceCounts = new Map(priceRows.map((row) => [row.providerId, Number(row.value)]));
  const items = rows.map((row) =>
    toAdminProvider(
      row,
      specialtyRows
        .filter((item) => item.providerId === row.id)
        .map((item) => ({ specialtyId: item.specialtyId, name: item.name })),
      priceCounts.get(row.id) ?? 0,
    ),
  );

  return { items, total: Number(totalRows[0]?.value ?? 0) };
}

export async function providerSlugExists(db: Database, slug: string): Promise<boolean> {
  const [row] = await db
    .select({ id: providers.id })
    .from(providers)
    .where(eq(providers.slug, slug))
    .limit(1);
  return Boolean(row);
}

export async function findSpecialtyIds(db: Database, ids: string[]): Promise<string[]> {
  if (ids.length === 0) return [];
  const rows = await db
    .select({ id: specialties.id })
    .from(specialties)
    .where(inArray(specialties.id, ids));
  return rows.map((row) => row.id);
}

export async function insertProviderWithAudit(
  db: Database,
  values: typeof providers.$inferInsert,
  specialtyIds: string[],
  audit: Omit<AuditInput, "entityId" | "after">,
): Promise<string> {
  return db.transaction(async (tx) => {
    const [row] = await tx.insert(providers).values(values).returning();
    await tx
      .insert(providerSpecialties)
      .values(specialtyIds.map((specialtyId) => ({ providerId: row!.id, specialtyId })));
    await writeAudit(tx, {
      ...audit,
      entityId: row!.id,
      after: { ...row, specialtyIds },
    });
    return row!.id;
  });
}

export async function updateProviderWithAudit(
  db: Database,
  id: string,
  before: ProviderRow,
  values: Partial<typeof providers.$inferInsert>,
  specialtyIds: string[] | undefined,
  audit: Omit<AuditInput, "entityId" | "before">,
): Promise<string | null> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(providers)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(providers.id, id))
      .returning();
    if (!row) return null;
    if (specialtyIds) {
      await tx.delete(providerSpecialties).where(eq(providerSpecialties.providerId, id));
      await tx
        .insert(providerSpecialties)
        .values(specialtyIds.map((specialtyId) => ({ providerId: id, specialtyId })));
    }
    await writeAudit(tx, {
      ...audit,
      entityId: id,
      before,
      after: { ...row, ...(specialtyIds ? { specialtyIds } : {}) },
    });
    return row.id;
  });
}

export async function findProviderRowForAdmin(
  db: Database,
  id: string,
): Promise<ProviderRow | null> {
  const [row] = await db.select().from(providers).where(eq(providers.id, id)).limit(1);
  return row ?? null;
}

/* -------------------------------- Services ------------------------------- */

function toAdminService(row: ServiceRow): AdminService {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: row.category as ServiceCategory,
    description: row.description,
    active: row.active,
    isDemo: row.isDemo,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listAdminServices(db: Database): Promise<AdminService[]> {
  const rows = await db
    .select()
    .from(services)
    .orderBy(asc(services.category), asc(services.name));
  return rows.map(toAdminService);
}

export async function serviceSlugExists(db: Database, slug: string): Promise<boolean> {
  const [row] = await db
    .select({ id: services.id })
    .from(services)
    .where(eq(services.slug, slug))
    .limit(1);
  return Boolean(row);
}

export async function insertServiceWithAudit(
  db: Database,
  values: typeof services.$inferInsert,
  audit: Omit<AuditInput, "entityId" | "after">,
): Promise<string> {
  return db.transaction(async (tx) => {
    const [row] = await tx.insert(services).values(values).returning();
    await writeAudit(tx, { ...audit, entityId: row!.id, after: row });
    return row!.id;
  });
}

export async function findServiceRowForAdmin(
  db: Database,
  id: string,
): Promise<ServiceRow | null> {
  const [row] = await db.select().from(services).where(eq(services.id, id)).limit(1);
  return row ?? null;
}

export async function updateServiceWithAudit(
  db: Database,
  id: string,
  before: ServiceRow,
  values: Partial<typeof services.$inferInsert>,
  audit: Omit<AuditInput, "entityId" | "before">,
): Promise<AdminService | null> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(services)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(services.id, id))
      .returning();
    if (!row) return null;
    await writeAudit(tx, { ...audit, entityId: id, before, after: row });
    return toAdminService(row);
  });
}

/* --------------------------------- Sources ------------------------------- */

function toAdminSource(row: SourceRow): AdminSource {
  return { ...toSourceDto(row), updatedAt: row.updatedAt.toISOString() };
}

export async function listAdminSources(db: Database): Promise<AdminSource[]> {
  const rows = await db.select().from(dataSources).orderBy(asc(dataSources.name));
  return rows.map(toAdminSource);
}

export async function findSourceRowForAdmin(
  db: Database,
  id: string,
): Promise<SourceRow | null> {
  const [row] = await db.select().from(dataSources).where(eq(dataSources.id, id)).limit(1);
  return row ?? null;
}

export async function insertSourceWithAudit(
  db: Database,
  values: typeof dataSources.$inferInsert,
  audit: Omit<AuditInput, "entityId" | "after">,
): Promise<AdminSource> {
  return db.transaction(async (tx) => {
    const [row] = await tx.insert(dataSources).values(values).returning();
    await writeAudit(tx, { ...audit, entityId: row!.id, after: row });
    return toAdminSource(row!);
  });
}

export async function updateSourceWithAudit(
  db: Database,
  id: string,
  before: SourceRow,
  values: Partial<typeof dataSources.$inferInsert>,
  audit: Omit<AuditInput, "entityId" | "before">,
): Promise<AdminSource | null> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(dataSources)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(dataSources.id, id))
      .returning();
    if (!row) return null;
    await writeAudit(tx, { ...audit, entityId: id, before, after: row });
    return toAdminSource(row);
  });
}

/* --------------------------------- Pricing ------------------------------- */

export async function listAdminPricing(
  db: Database,
  params: {
    providerId?: string;
    serviceId?: string;
    active?: boolean;
    page: number;
    pageSize: number;
  },
): Promise<{ items: AdminPricingRecord[]; total: number }> {
  const conditions: SQL[] = [];
  if (params.providerId) conditions.push(eq(pricingRecords.providerId, params.providerId));
  if (params.serviceId) conditions.push(eq(pricingRecords.serviceId, params.serviceId));
  if (params.active !== undefined) conditions.push(eq(pricingRecords.active, params.active));
  const where = conditions.length ? and(...conditions) : undefined;

  const [rows, totalRows] = await Promise.all([
    db
      .select({
        pricing: pricingRecords,
        providerName: providers.name,
        serviceName: services.name,
        sourceName: dataSources.name,
      })
      .from(pricingRecords)
      .innerJoin(providers, eq(pricingRecords.providerId, providers.id))
      .innerJoin(services, eq(pricingRecords.serviceId, services.id))
      .innerJoin(dataSources, eq(pricingRecords.sourceId, dataSources.id))
      .where(where)
      .orderBy(desc(pricingRecords.updatedAt))
      .limit(params.pageSize)
      .offset((params.page - 1) * params.pageSize),
    db.select({ value: count() }).from(pricingRecords).where(where),
  ]);

  const items: AdminPricingRecord[] = rows.map((row) => ({
    id: row.pricing.id,
    providerId: row.pricing.providerId,
    providerName: row.providerName,
    serviceId: row.pricing.serviceId,
    serviceName: row.serviceName,
    roomCategory: row.pricing.roomCategory as RoomCategory | null,
    minPrice: row.pricing.minPrice,
    maxPrice: row.pricing.maxPrice,
    confidence: row.pricing.confidence as PriceConfidence,
    sourceId: row.pricing.sourceId,
    sourceName: row.sourceName,
    effectiveFrom: row.pricing.effectiveFrom,
    effectiveTo: row.pricing.effectiveTo,
    lastUpdatedAt: row.pricing.lastUpdatedAt.toISOString(),
    notes: row.pricing.notes,
    active: row.pricing.active,
    isDemo: row.pricing.isDemo,
  }));

  return { items, total: Number(totalRows[0]?.value ?? 0) };
}

export async function findPricingRowForAdmin(
  db: Database,
  id: string,
): Promise<PricingRow | null> {
  const [row] = await db
    .select()
    .from(pricingRecords)
    .where(eq(pricingRecords.id, id))
    .limit(1);
  return row ?? null;
}

export async function findAdminPricingById(
  db: Database,
  id: string,
): Promise<AdminPricingRecord | null> {
  const [row] = await db
    .select({
      pricing: pricingRecords,
      providerName: providers.name,
      serviceName: services.name,
      sourceName: dataSources.name,
    })
    .from(pricingRecords)
    .innerJoin(providers, eq(pricingRecords.providerId, providers.id))
    .innerJoin(services, eq(pricingRecords.serviceId, services.id))
    .innerJoin(dataSources, eq(pricingRecords.sourceId, dataSources.id))
    .where(eq(pricingRecords.id, id))
    .limit(1);
  if (!row) return null;
  return {
    id: row.pricing.id,
    providerId: row.pricing.providerId,
    providerName: row.providerName,
    serviceId: row.pricing.serviceId,
    serviceName: row.serviceName,
    roomCategory: row.pricing.roomCategory,
    minPrice: row.pricing.minPrice,
    maxPrice: row.pricing.maxPrice,
    confidence: row.pricing.confidence,
    sourceId: row.pricing.sourceId,
    sourceName: row.sourceName,
    effectiveFrom: row.pricing.effectiveFrom,
    effectiveTo: row.pricing.effectiveTo,
    lastUpdatedAt: row.pricing.lastUpdatedAt.toISOString(),
    notes: row.pricing.notes,
    active: row.pricing.active,
    isDemo: row.pricing.isDemo,
  };
}

export async function insertPricingWithAudit(
  db: Database,
  values: typeof pricingRecords.$inferInsert,
  audit: Omit<AuditInput, "entityId" | "after">,
): Promise<string> {
  return db.transaction(async (tx) => {
    const [row] = await tx.insert(pricingRecords).values(values).returning();
    await writeAudit(tx, { ...audit, entityId: row!.id, after: row });
    return row!.id;
  });
}

export async function updatePricingWithAudit(
  db: Database,
  id: string,
  before: PricingRow,
  values: Partial<typeof pricingRecords.$inferInsert>,
  audit: Omit<AuditInput, "entityId" | "before">,
): Promise<AdminPricingRecord | null> {
  const updated = await db.transaction(async (tx) => {
    const [row] = await tx
      .update(pricingRecords)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(pricingRecords.id, id))
      .returning();
    if (!row) return false;
    await writeAudit(tx, { ...audit, entityId: id, before, after: row });
    return true;
  });
  if (!updated) return null;
  return findAdminPricingById(db, id);
}

export async function referenceExists(
  db: Database,
  table: "provider" | "service" | "source",
  id: string,
): Promise<boolean> {
  if (table === "provider") {
    const [row] = await db
      .select({ id: providers.id })
      .from(providers)
      .where(eq(providers.id, id))
      .limit(1);
    return Boolean(row);
  }
  if (table === "service") {
    const [row] = await db
      .select({ id: services.id })
      .from(services)
      .where(eq(services.id, id))
      .limit(1);
    return Boolean(row);
  }
  const [row] = await db
    .select({ id: dataSources.id })
    .from(dataSources)
    .where(eq(dataSources.id, id))
    .limit(1);
  return Boolean(row);
}

export async function findSourceName(db: Database, id: string): Promise<string | null> {
  const [row] = await db
    .select({ name: dataSources.name })
    .from(dataSources)
    .where(eq(dataSources.id, id))
    .limit(1);
  return row?.name ?? null;
}

/* ---------------------------------- Audit -------------------------------- */

export async function listAuditEvents(
  db: Database,
  params: { entityType?: string; page: number; pageSize: number },
): Promise<{ items: AuditEventDto[]; total: number }> {
  const where = params.entityType ? eq(auditEvents.entityType, params.entityType) : undefined;
  const [rows, totalRows] = await Promise.all([
    db
      .select({
        event: auditEvents,
        actorName: users.fullName,
      })
      .from(auditEvents)
      .leftJoin(users, eq(auditEvents.actorUserId, users.id))
      .where(where)
      .orderBy(desc(auditEvents.createdAt))
      .limit(params.pageSize)
      .offset((params.page - 1) * params.pageSize),
    db.select({ value: count() }).from(auditEvents).where(where),
  ]);

  return {
    items: rows.map((row) => ({
      id: row.event.id,
      actorUserId: row.event.actorUserId,
      actorName: row.actorName,
      action: row.event.action,
      entityType: row.event.entityType,
      entityId: row.event.entityId,
      before: row.event.before,
      after: row.event.after,
      createdAt: row.event.createdAt.toISOString(),
    })),
    total: Number(totalRows[0]?.value ?? 0),
  };
}

export async function getAdminStats(db: Database): Promise<AdminStats> {
  const [
    providerCount,
    activeProviderCount,
    serviceCount,
    pricingCount,
    activePricingCount,
    sourceCount,
    auditCount,
    patientCount,
    carePlanCount,
  ] = await Promise.all([
    db.select({ value: count() }).from(providers),
    db.select({ value: count() }).from(providers).where(eq(providers.active, true)),
    db.select({ value: count() }).from(services),
    db.select({ value: count() }).from(pricingRecords),
    db.select({ value: count() }).from(pricingRecords).where(eq(pricingRecords.active, true)),
    db.select({ value: count() }).from(dataSources),
    db.select({ value: count() }).from(auditEvents),
    db.select({ value: count() }).from(users).where(eq(users.role, "patient")),
    db.select({ value: count() }).from(carePlans),
  ]);

  return {
    providers: Number(providerCount[0]?.value ?? 0),
    activeProviders: Number(activeProviderCount[0]?.value ?? 0),
    services: Number(serviceCount[0]?.value ?? 0),
    pricingRecords: Number(pricingCount[0]?.value ?? 0),
    activePricingRecords: Number(activePricingCount[0]?.value ?? 0),
    sources: Number(sourceCount[0]?.value ?? 0),
    auditEvents: Number(auditCount[0]?.value ?? 0),
    patients: Number(patientCount[0]?.value ?? 0),
    carePlans: Number(carePlanCount[0]?.value ?? 0),
  };
}

export type { ProviderRow, PricingRow, ServiceRow, SourceRow };
