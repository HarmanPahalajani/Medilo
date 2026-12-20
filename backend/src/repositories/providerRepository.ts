import {
  and,
  asc,
  count,
  desc,
  eq,
  exists,
  gte,
  ilike,
  inArray,
  isNull,
  lte,
  max,
  min,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import type {
  CatalogResponse,
  ProviderDetail,
  ProviderServicePricingDto,
  ProviderSummary,
  ProviderDirectorySearchInput,
  ServiceCategory,
  SpecialtyDto,
} from "@swasthya/shared";
import {
  PROVIDER_TYPE_LABELS,
  PROVIDER_TYPES,
  ROOM_CATEGORIES,
  ROOM_CATEGORY_LABELS,
  SERVICE_CATEGORIES,
  SERVICE_CATEGORY_LABELS,
} from "@swasthya/shared";
import type { Database } from "../db/client";
import {
  dataSources,
  pricingRecords,
  providerServices,
  providerSpecialties,
  providers,
  services,
  specialties,
} from "../db/schema";
import { toPricingDto, toServiceDto, toSourceDto, toSpecialtyDto } from "./mappers";

const today = (): string => new Date().toISOString().slice(0, 10);

const activePricingCondition = (): SQL =>
  and(
    eq(pricingRecords.active, true),
    lte(pricingRecords.effectiveFrom, today()),
    or(isNull(pricingRecords.effectiveTo), gte(pricingRecords.effectiveTo, today())),
  )!;

function distanceExpression(lat: number, lng: number): SQL<number | null> {
  return sql<number | null>`CASE
    WHEN ${providers.latitude} IS NULL OR ${providers.longitude} IS NULL THEN NULL
    ELSE 6371 * acos(
      least(1, greatest(-1,
        sin(radians(${lat})) * sin(radians(${providers.latitude})) +
        cos(radians(${lat})) * cos(radians(${providers.latitude})) *
        cos(radians(${providers.longitude}) - radians(${lng}))
      ))
    )
  END`;
}

export interface ProviderSearchResult {
  items: ProviderSummary[];
  total: number;
}

export async function searchProviders(
  db: Database,
  input: ProviderDirectorySearchInput,
): Promise<ProviderSearchResult> {
  const conditions: SQL[] = [eq(providers.active, true)];

  if (input.q) {
    const term = `%${input.q}%`;
    const searchCondition = or(
      ilike(providers.name, term),
      ilike(providers.city, term),
      ilike(providers.description, term),
    );
    if (searchCondition) conditions.push(searchCondition);
  }
  if (input.city) conditions.push(eq(providers.city, input.city));
  if (input.type) conditions.push(eq(providers.type, input.type));

  if (input.specialty) {
    conditions.push(
      exists(
        db
          .select({ one: sql`1` })
          .from(providerSpecialties)
          .innerJoin(specialties, eq(providerSpecialties.specialtyId, specialties.id))
          .where(
            and(
              eq(providerSpecialties.providerId, providers.id),
              eq(specialties.slug, input.specialty),
            ),
          ),
      ),
    );
  }

  if (input.serviceId) {
    conditions.push(
      exists(
        db
          .select({ one: sql`1` })
          .from(providerServices)
          .where(
            and(
              eq(providerServices.providerId, providers.id),
              eq(providerServices.serviceId, input.serviceId),
            ),
          ),
      ),
    );
  }

  if (input.minCost !== undefined || input.maxCost !== undefined) {
    const costConditions: SQL[] = [
      eq(pricingRecords.providerId, providers.id),
      activePricingCondition(),
    ];
    if (input.serviceId) costConditions.push(eq(pricingRecords.serviceId, input.serviceId));
    if (input.maxCost !== undefined) {
      costConditions.push(lte(pricingRecords.minPrice, input.maxCost));
    }
    if (input.minCost !== undefined) {
      costConditions.push(gte(pricingRecords.maxPrice, input.minCost));
    }
    conditions.push(
      exists(
        db
          .select({ one: sql`1` })
          .from(pricingRecords)
          .where(and(...costConditions)),
      ),
    );
  }

  const hasLocation = input.lat !== undefined && input.lng !== undefined;
  if (hasLocation) {
    conditions.push(sql`${distanceExpression(input.lat!, input.lng!)} <= ${input.radiusKm ?? 25}`);
  }

  const where = and(...conditions);
  const distance = hasLocation
    ? distanceExpression(input.lat!, input.lng!)
    : sql<number | null>`NULL`;

  const orderBy =
    input.sort === "distance" && hasLocation
      ? [asc(distance), desc(providers.verified), asc(providers.name)]
      : input.sort === "name"
        ? [asc(providers.name)]
        : [desc(providers.verified), asc(providers.name)];

  const offset = (input.page - 1) * input.pageSize;

  const [rows, totalRows] = await Promise.all([
    db
      .select({
        id: providers.id,
        slug: providers.slug,
        name: providers.name,
        type: providers.type,
        description: providers.description,
        addressLine: providers.addressLine,
        city: providers.city,
        state: providers.state,
        pincode: providers.pincode,
        latitude: providers.latitude,
        longitude: providers.longitude,
        phone: providers.phone,
        website: providers.website,
        openingHours: providers.openingHours,
        verified: providers.verified,
        isDemo: providers.isDemo,
        active: providers.active,
        externalSource: providers.externalSource,
        sourceUrl: providers.sourceUrl,
        sourceUpdatedAt: providers.sourceUpdatedAt,
        lastSyncedAt: providers.lastSyncedAt,
        distanceKm: distance,
      })
      .from(providers)
      .where(where)
      .orderBy(...orderBy)
      .limit(input.pageSize)
      .offset(offset),
    db.select({ value: count() }).from(providers).where(where),
  ]);

  const ids = rows.map((row) => row.id);
  const [specialtyRows, priceRows] = await Promise.all([
    ids.length
      ? db
          .select({
            providerId: providerSpecialties.providerId,
            id: specialties.id,
            slug: specialties.slug,
            name: specialties.name,
          })
          .from(providerSpecialties)
          .innerJoin(specialties, eq(providerSpecialties.specialtyId, specialties.id))
          .where(inArray(providerSpecialties.providerId, ids))
      : Promise.resolve([]),
    ids.length
      ? db
          .select({
            providerId: pricingRecords.providerId,
            minPrice: min(pricingRecords.minPrice),
            maxPrice: max(pricingRecords.maxPrice),
            pricingCount: count(),
          })
          .from(pricingRecords)
          .where(
            and(
              inArray(pricingRecords.providerId, ids),
              activePricingCondition(),
              input.serviceId ? eq(pricingRecords.serviceId, input.serviceId) : undefined,
            ),
          )
          .groupBy(pricingRecords.providerId)
      : Promise.resolve([]),
  ]);

  const specialtiesByProvider = new Map<string, SpecialtyDto[]>();
  for (const row of specialtyRows) {
    const list = specialtiesByProvider.get(row.providerId) ?? [];
    list.push({ id: row.id, slug: row.slug, name: row.name });
    specialtiesByProvider.set(row.providerId, list);
  }
  const pricesByProvider = new Map(
    priceRows.map((row) => [
      row.providerId,
      { from: row.minPrice, to: row.maxPrice, count: Number(row.pricingCount) },
    ]),
  );

  const items: ProviderSummary[] = rows.map((row) => {
    const price = pricesByProvider.get(row.id);
    return {
      ...row,
      dataSource: {
        name: row.externalSource === "openstreetmap" ? "OpenStreetMap" : "Swasthya Setu directory",
        url: row.sourceUrl,
        updatedAt: row.sourceUpdatedAt?.toISOString() ?? null,
        syncedAt: row.lastSyncedAt?.toISOString() ?? null,
      },
      distanceKm:
        row.distanceKm === null || row.distanceKm === undefined
          ? null
          : Math.round(Number(row.distanceKm) * 10) / 10,
      specialties: specialtiesByProvider.get(row.id) ?? [],
      indicativeFrom: price?.from ?? null,
      indicativeTo: price?.to ?? null,
      pricingCount: price?.count ?? 0,
    };
  });

  return { items, total: Number(totalRows[0]?.value ?? 0) };
}

export async function getProviderBySlug(
  db: Database,
  slug: string,
): Promise<ProviderDetail | null> {
  const [provider] = await db
    .select()
    .from(providers)
    .where(and(eq(providers.slug, slug), eq(providers.active, true)))
    .limit(1);
  if (!provider) return null;

  const [specialtyRows, offeringRows, priceRows] = await Promise.all([
    db
      .select({
        id: specialties.id,
        slug: specialties.slug,
        name: specialties.name,
      })
      .from(providerSpecialties)
      .innerJoin(specialties, eq(providerSpecialties.specialtyId, specialties.id))
      .where(eq(providerSpecialties.providerId, provider.id)),
    db
      .select({
        serviceId: services.id,
        slug: services.slug,
        name: services.name,
        category: services.category,
        description: services.description,
        isDemo: services.isDemo,
      })
      .from(providerServices)
      .innerJoin(services, eq(providerServices.serviceId, services.id))
      .where(eq(providerServices.providerId, provider.id))
      .orderBy(asc(services.category), asc(services.name)),
    db
      .select({
        pricing: pricingRecords,
        source: dataSources,
      })
      .from(pricingRecords)
      .innerJoin(dataSources, eq(pricingRecords.sourceId, dataSources.id))
      .where(and(eq(pricingRecords.providerId, provider.id), activePricingCondition()))
      .orderBy(asc(pricingRecords.serviceId), asc(pricingRecords.roomCategory)),
  ]);

  const pricing = priceRows.map((row) => toPricingDto(row.pricing, toSourceDto(row.source)));
  const pricingByService = new Map<string, typeof pricing>();
  for (const record of pricing) {
    const list = pricingByService.get(record.serviceId) ?? [];
    list.push(record);
    pricingByService.set(record.serviceId, list);
  }

  const serviceList: ProviderServicePricingDto[] = offeringRows.map((row) => ({
    service: {
      id: row.serviceId,
      slug: row.slug,
      name: row.name,
      category: row.category as ServiceCategory,
      description: row.description,
      isDemo: row.isDemo,
    },
    pricing: pricingByService.get(row.serviceId) ?? [],
  }));

  const lastUpdated = pricing.reduce<string | null>((latest, record) => {
    if (!latest) return record.lastUpdatedAt;
    return record.lastUpdatedAt > latest ? record.lastUpdatedAt : latest;
  }, null);

  return {
    ...provider,
    dataSource: {
      name:
        provider.externalSource === "openstreetmap" ? "OpenStreetMap" : "Swasthya Setu directory",
      url: provider.sourceUrl,
      updatedAt: provider.sourceUpdatedAt?.toISOString() ?? null,
      syncedAt: provider.lastSyncedAt?.toISOString() ?? null,
    },
    specialties: specialtyRows.map(toSpecialtyDto),
    distanceKm: null,
    indicativeFrom: pricing.length ? Math.min(...pricing.map((record) => record.minPrice)) : null,
    indicativeTo: pricing.length ? Math.max(...pricing.map((record) => record.maxPrice)) : null,
    pricingCount: pricing.length,
    services: serviceList,
    pricing,
    lastUpdatedAt: lastUpdated,
  };
}

export async function getProviderById(db: Database, id: string) {
  const [row] = await db.select().from(providers).where(eq(providers.id, id)).limit(1);
  return row ?? null;
}

export async function activeProviderExists(db: Database, id: string): Promise<boolean> {
  const [row] = await db
    .select({ id: providers.id })
    .from(providers)
    .where(and(eq(providers.id, id), eq(providers.active, true)))
    .limit(1);
  return Boolean(row);
}

export async function listCatalog(db: Database): Promise<CatalogResponse> {
  const [cityRows, specialtyRows, serviceRows, sourceRows] = await Promise.all([
    db
      .selectDistinct({ city: providers.city })
      .from(providers)
      .where(eq(providers.active, true))
      .orderBy(asc(providers.city)),
    db.select().from(specialties).orderBy(asc(specialties.name)),
    db
      .select()
      .from(services)
      .where(eq(services.active, true))
      .orderBy(asc(services.category), asc(services.name)),
    db.select().from(dataSources).orderBy(asc(dataSources.name)),
  ]);

  return {
    cities: cityRows.map((row) => row.city),
    specialties: specialtyRows.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      description: row.description,
    })),
    services: serviceRows.map(toServiceDto),
    sources: sourceRows.map(toSourceDto),
    providerTypes: PROVIDER_TYPES.map((value) => ({
      value,
      label: PROVIDER_TYPE_LABELS[value],
    })),
    roomCategories: ROOM_CATEGORIES.map((value) => ({
      value,
      label: ROOM_CATEGORY_LABELS[value],
    })),
    serviceCategories: SERVICE_CATEGORIES.map((value) => ({
      value,
      label: SERVICE_CATEGORY_LABELS[value],
    })),
  };
}
