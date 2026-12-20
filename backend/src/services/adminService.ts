import type {
  AdminPricingRecord,
  AdminProvider,
  AdminService,
  AdminSource,
  AdminStats,
  AuditEventDto,
  PricingCreateInput,
  PricingUpdateInput,
  ProviderCreateInput,
  ProviderUpdateInput,
  ServiceCreateInput,
  ServiceUpdateInput,
  SourceCreateInput,
  SourceUpdateInput,
} from "@swasthya/shared";
import type { Database } from "../db/client";
import { AppError, notFound } from "../lib/errors";
import {
  findAdminPricingById,
  findAdminProviderById,
  findPricingRowForAdmin,
  findProviderRowForAdmin,
  findServiceRowForAdmin,
  findSourceRowForAdmin,
  findSpecialtyIds,
  getAdminStats,
  insertPricingWithAudit,
  insertProviderWithAudit,
  insertServiceWithAudit,
  insertSourceWithAudit,
  listAdminPricing,
  listAdminProviders,
  listAdminServices,
  listAdminSources,
  listAuditEvents,
  providerSlugExists,
  referenceExists,
  serviceSlugExists,
  updatePricingWithAudit,
  updateProviderWithAudit,
  updateServiceWithAudit,
  updateSourceWithAudit,
} from "../repositories/adminRepository";

function slugify(value: string): string {
  const slug = value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return slug.length > 0 ? slug : "item";
}

async function uniqueSlug(
  base: string,
  exists: (slug: string) => Promise<boolean>,
): Promise<string> {
  let candidate = base;
  let suffix = 2;
  while (await exists(candidate)) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}

function validationError(field: string, message: string): AppError {
  return new AppError(400, "VALIDATION_ERROR", message, {
    fieldErrors: { [field]: [message] },
    formErrors: [],
  });
}

async function assertSpecialtiesExist(db: Database, specialtyIds: string[]): Promise<void> {
  const found = await findSpecialtyIds(db, specialtyIds);
  const missing = specialtyIds.filter((id) => !found.includes(id));
  if (missing.length > 0) {
    throw validationError("specialtyIds", "One or more selected specialties do not exist.");
  }
}

/* ------------------------------- Providers ------------------------------- */

export async function adminListProviders(
  db: Database,
  params: { q?: string; page: number; pageSize: number },
): Promise<{ items: AdminProvider[]; total: number }> {
  return listAdminProviders(db, params);
}

export async function adminGetProvider(db: Database, id: string): Promise<AdminProvider> {
  const provider = await findAdminProviderById(db, id);
  if (!provider) throw notFound("Provider not found.");
  return provider;
}

export async function adminCreateProvider(
  db: Database,
  actorUserId: string,
  input: ProviderCreateInput,
): Promise<AdminProvider> {
  await assertSpecialtiesExist(db, input.specialtyIds);
  const slug = await uniqueSlug(slugify(input.name), (candidate) =>
    providerSlugExists(db, candidate),
  );
  const { specialtyIds, ...fields } = input;
  const id = await insertProviderWithAudit(
    db,
    {
      ...fields,
      slug,
      website: fields.website ?? null,
    },
    specialtyIds,
    { actorUserId, action: "provider.create", entityType: "provider" },
  );
  return adminGetProvider(db, id);
}

export async function adminUpdateProvider(
  db: Database,
  actorUserId: string,
  id: string,
  input: ProviderUpdateInput,
): Promise<AdminProvider> {
  const before = await findProviderRowForAdmin(db, id);
  if (!before) throw notFound("Provider not found.");
  if (input.specialtyIds) await assertSpecialtiesExist(db, input.specialtyIds);
  const { specialtyIds, ...fields } = input;
  await updateProviderWithAudit(
    db,
    id,
    before,
    { ...fields, website: fields.website === undefined ? undefined : (fields.website ?? null) },
    specialtyIds,
    { actorUserId, action: "provider.update", entityType: "provider" },
  );
  return adminGetProvider(db, id);
}

/* -------------------------------- Services ------------------------------- */

export async function adminListServices(db: Database): Promise<AdminService[]> {
  return listAdminServices(db);
}

export async function adminCreateService(
  db: Database,
  actorUserId: string,
  input: ServiceCreateInput,
): Promise<AdminService> {
  const baseSlug = input.slug ? slugify(input.slug) : slugify(input.name);
  const slug = await uniqueSlug(baseSlug, (candidate) => serviceSlugExists(db, candidate));
  const id = await insertServiceWithAudit(
    db,
    {
      slug,
      name: input.name,
      category: input.category,
      description: input.description,
      isDemo: input.isDemo,
      active: true,
    },
    { actorUserId, action: "service.create", entityType: "service" },
  );
  const created = await findServiceRowForAdmin(db, id);
  if (!created) throw notFound("Service not found.");
  return {
    id: created.id,
    slug: created.slug,
    name: created.name,
    category: created.category,
    description: created.description,
    active: created.active,
    isDemo: created.isDemo,
    updatedAt: created.updatedAt.toISOString(),
  };
}

export async function adminUpdateService(
  db: Database,
  actorUserId: string,
  id: string,
  input: ServiceUpdateInput,
): Promise<AdminService> {
  const before = await findServiceRowForAdmin(db, id);
  if (!before) throw notFound("Service not found.");
  const updated = await updateServiceWithAudit(db, id, before, input, {
    actorUserId,
    action: "service.update",
    entityType: "service",
  });
  if (!updated) throw notFound("Service not found.");
  return updated;
}

/* --------------------------------- Sources ------------------------------- */

export async function adminListSources(db: Database): Promise<AdminSource[]> {
  return listAdminSources(db);
}

export async function adminCreateSource(
  db: Database,
  actorUserId: string,
  input: SourceCreateInput,
): Promise<AdminSource> {
  return insertSourceWithAudit(
    db,
    {
      name: input.name,
      publisher: input.publisher,
      url: input.url ?? null,
      type: input.type,
      description: input.description,
      lastVerifiedAt: input.lastVerifiedAt ?? new Date(),
      isDemo: input.isDemo || input.type === "synthetic_demo",
    },
    { actorUserId, action: "source.create", entityType: "source" },
  );
}

export async function adminUpdateSource(
  db: Database,
  actorUserId: string,
  id: string,
  input: SourceUpdateInput,
): Promise<AdminSource> {
  const before = await findSourceRowForAdmin(db, id);
  if (!before) throw notFound("Data source not found.");
  const { lastVerifiedAt, ...rest } = input;
  const type = rest.type ?? before.type;
  const updated = await updateSourceWithAudit(
    db,
    id,
    before,
    {
      ...rest,
      url: rest.url === undefined ? undefined : (rest.url ?? null),
      isDemo: type === "synthetic_demo" || (rest.isDemo ?? before.isDemo),
      ...(lastVerifiedAt ? { lastVerifiedAt } : {}),
    },
    { actorUserId, action: "source.update", entityType: "source" },
  );
  if (!updated) throw notFound("Data source not found.");
  return updated;
}

/* --------------------------------- Pricing ------------------------------- */

export async function adminListPricing(
  db: Database,
  params: {
    providerId?: string;
    serviceId?: string;
    active?: boolean;
    page: number;
    pageSize: number;
  },
): Promise<{ items: AdminPricingRecord[]; total: number }> {
  return listAdminPricing(db, params);
}

export async function adminGetPricing(db: Database, id: string): Promise<AdminPricingRecord> {
  const record = await findAdminPricingById(db, id);
  if (!record) throw notFound("Pricing record not found.");
  return record;
}

async function assertPricingReferences(
  db: Database,
  refs: { providerId?: string; serviceId?: string; sourceId?: string },
): Promise<void> {
  if (refs.providerId && !(await referenceExists(db, "provider", refs.providerId))) {
    throw validationError("providerId", "Selected provider does not exist.");
  }
  if (refs.serviceId && !(await referenceExists(db, "service", refs.serviceId))) {
    throw validationError("serviceId", "Selected service does not exist.");
  }
  if (refs.sourceId && !(await referenceExists(db, "source", refs.sourceId))) {
    throw validationError("sourceId", "Selected data source does not exist.");
  }
}

export async function adminCreatePricing(
  db: Database,
  actorUserId: string,
  input: PricingCreateInput,
): Promise<AdminPricingRecord> {
  await assertPricingReferences(db, input);
  const source = await findSourceRowForAdmin(db, input.sourceId);
  if (!source) throw validationError("sourceId", "Selected data source does not exist.");
  const id = await insertPricingWithAudit(
    db,
    {
      providerId: input.providerId,
      serviceId: input.serviceId,
      roomCategory: input.roomCategory ?? null,
      minPrice: input.minPrice,
      maxPrice: input.maxPrice,
      confidence: input.confidence,
      sourceId: input.sourceId,
      effectiveFrom: input.effectiveFrom,
      effectiveTo: input.effectiveTo ?? null,
      lastUpdatedAt: new Date(),
      notes: input.notes ?? null,
      active: input.active,
      isDemo: input.isDemo || source.isDemo,
    },
    { actorUserId, action: "pricing.create", entityType: "pricing" },
  );
  return adminGetPricing(db, id);
}

export async function adminUpdatePricing(
  db: Database,
  actorUserId: string,
  id: string,
  input: PricingUpdateInput,
): Promise<AdminPricingRecord> {
  const before = await findPricingRowForAdmin(db, id);
  if (!before) throw notFound("Pricing record not found.");
  await assertPricingReferences(db, { sourceId: input.sourceId });
  const source = await findSourceRowForAdmin(db, input.sourceId ?? before.sourceId);
  if (!source) throw validationError("sourceId", "Selected data source does not exist.");

  const nextMin = input.minPrice ?? before.minPrice;
  const nextMax = input.maxPrice ?? before.maxPrice;
  const nextFrom = input.effectiveFrom ?? before.effectiveFrom;
  const nextTo = input.effectiveTo === undefined ? before.effectiveTo : input.effectiveTo;
  if (nextMax < nextMin) {
    throw validationError("maxPrice", "Maximum price must be at least the minimum price.");
  }
  if (nextTo && nextTo < nextFrom) {
    throw validationError("effectiveTo", "End date must be on or after the start date.");
  }

  const updated = await updatePricingWithAudit(
    db,
    id,
    before,
    {
      ...input,
      isDemo: (input.isDemo ?? before.isDemo) || source.isDemo,
      lastUpdatedAt: new Date(),
    },
    { actorUserId, action: "pricing.update", entityType: "pricing" },
  );
  if (!updated) throw notFound("Pricing record not found.");
  return updated;
}

/* ---------------------------------- Audit -------------------------------- */

export async function adminListAudit(
  db: Database,
  params: { entityType?: string; page: number; pageSize: number },
): Promise<{ items: AuditEventDto[]; total: number }> {
  return listAuditEvents(db, params);
}

export async function adminStats(db: Database): Promise<AdminStats> {
  return getAdminStats(db);
}
