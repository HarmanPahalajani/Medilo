import { and, asc, eq, gte, ilike, inArray, isNull, lte, or, type SQL } from "drizzle-orm";
import type {
  PriceConfidence,
  ProviderType,
  RoomCategory,
  ServiceCategory,
  SourceDto,
} from "@medilo/shared";
import type { Database } from "../db/client";
import {
  dataSources,
  pricingRecords,
  providers,
  serviceComponents,
  services,
} from "../db/schema";
import { toSourceDto } from "./mappers";

export interface EstimateService {
  id: string;
  slug?: string;
  name: string;
  category: ServiceCategory;
  description: string;
}

export interface EstimateComponent {
  serviceId: string;
  slug?: string;
  name: string;
  category: ServiceCategory;
  quantity: number;
  note: string | null;
}

export interface EstimatePricingRow {
  providerId: string;
  providerSlug: string;
  providerName: string;
  providerType: ProviderType;
  providerCity: string;
  providerState: string;
  providerAddressLine: string;
  providerVerified: boolean;
  providerIsDemo: boolean;
  serviceId: string;
  serviceName: string;
  serviceCategory: ServiceCategory;
  roomCategory: RoomCategory | null;
  minPrice: number;
  maxPrice: number;
  confidence: PriceConfidence;
  effectiveFrom: string;
  effectiveTo: string | null;
  lastUpdatedAt: string;
  notes: string | null;
  isDemo: boolean;
  source: SourceDto;
}

const today = (): string => new Date().toISOString().slice(0, 10);

const activePricingCondition = (): SQL =>
  and(
    eq(pricingRecords.active, true),
    lte(pricingRecords.effectiveFrom, today()),
    or(isNull(pricingRecords.effectiveTo), gte(pricingRecords.effectiveTo, today())),
  )!;

export async function getEstimateService(
  db: Database,
  lookup: string | { serviceId?: string; serviceSlug?: string },
): Promise<{ service: EstimateService; components: EstimateComponent[] } | null> {
  const { serviceId, serviceSlug } =
    typeof lookup === "string" ? { serviceId: lookup, serviceSlug: undefined } : lookup;
  const matcher = serviceId
    ? eq(services.id, serviceId)
    : serviceSlug
      ? eq(services.slug, serviceSlug)
      : null;
  if (!matcher) return null;

  const [service] = await db
    .select({
      id: services.id,
      slug: services.slug,
      name: services.name,
      category: services.category,
      description: services.description,
    })
    .from(services)
    .where(and(matcher, eq(services.active, true)))
    .limit(1);
  if (!service) return null;

  const componentRows = await db
    .select({
      serviceId: serviceComponents.componentServiceId,
      slug: services.slug,
      name: services.name,
      category: services.category,
      quantity: serviceComponents.quantity,
      note: serviceComponents.note,
    })
    .from(serviceComponents)
    .innerJoin(services, eq(serviceComponents.componentServiceId, services.id))
    .where(and(eq(serviceComponents.parentServiceId, service.id), eq(services.active, true)))
    .orderBy(asc(services.category), asc(services.name));

  return {
    service: { ...service, category: service.category as ServiceCategory },
    components: componentRows.map((row) => ({
      ...row,
      category: row.category as ServiceCategory,
    })),
  };
}

export async function activeServiceExists(db: Database, id: string): Promise<boolean> {
  const [row] = await db
    .select({ id: services.id })
    .from(services)
    .where(and(eq(services.id, id), eq(services.active, true)))
    .limit(1);
  return Boolean(row);
}

export async function listEstimatePricing(
  db: Database,
  params: {
    city: string;
    serviceIds: string[];
    providerType?: ProviderType;
    providerIds?: string[];
  },
): Promise<EstimatePricingRow[]> {
  const conditions: SQL[] = [
    ilike(providers.city, params.city.trim()),
    eq(providers.active, true),
    activePricingCondition(),
    inArray(pricingRecords.serviceId, params.serviceIds),
  ];
  if (params.providerType) conditions.push(eq(providers.type, params.providerType));
  if (params.providerIds?.length) {
    conditions.push(inArray(providers.id, params.providerIds));
  }

  const rows = await db
    .select({
      providerId: providers.id,
      providerSlug: providers.slug,
      providerName: providers.name,
      providerType: providers.type,
      providerCity: providers.city,
      providerState: providers.state,
      providerAddressLine: providers.addressLine,
      providerVerified: providers.verified,
      providerIsDemo: providers.isDemo,
      serviceId: pricingRecords.serviceId,
      serviceName: services.name,
      serviceCategory: services.category,
      roomCategory: pricingRecords.roomCategory,
      minPrice: pricingRecords.minPrice,
      maxPrice: pricingRecords.maxPrice,
      confidence: pricingRecords.confidence,
      effectiveFrom: pricingRecords.effectiveFrom,
      effectiveTo: pricingRecords.effectiveTo,
      lastUpdatedAt: pricingRecords.lastUpdatedAt,
      notes: pricingRecords.notes,
      isDemo: pricingRecords.isDemo,
      source: dataSources,
    })
    .from(pricingRecords)
    .innerJoin(providers, eq(pricingRecords.providerId, providers.id))
    .innerJoin(services, eq(pricingRecords.serviceId, services.id))
    .innerJoin(dataSources, eq(pricingRecords.sourceId, dataSources.id))
    .where(and(...conditions));

  return rows.map((row) => ({
    providerId: row.providerId,
    providerSlug: row.providerSlug,
    providerName: row.providerName,
    providerType: row.providerType as ProviderType,
    providerCity: row.providerCity,
    providerState: row.providerState,
    providerAddressLine: row.providerAddressLine,
    providerVerified: row.providerVerified,
    providerIsDemo: row.providerIsDemo,
    serviceId: row.serviceId,
    serviceName: row.serviceName,
    serviceCategory: row.serviceCategory as ServiceCategory,
    roomCategory: row.roomCategory,
    minPrice: row.minPrice,
    maxPrice: row.maxPrice,
    confidence: row.confidence,
    effectiveFrom: row.effectiveFrom,
    effectiveTo: row.effectiveTo,
    lastUpdatedAt: row.lastUpdatedAt.toISOString(),
    notes: row.notes,
    isDemo: row.isDemo,
    source: toSourceDto(row.source),
  }));
}
