import type {
  PricingRecordDto,
  ServiceDto,
  SourceDto,
  SpecialtyDto,
} from "@swasthya/shared";
import type {
  dataSources,
  pricingRecords,
  services,
  specialties,
} from "../db/schema";

type SourceRow = typeof dataSources.$inferSelect;
type PricingRow = typeof pricingRecords.$inferSelect;
type ServiceRow = typeof services.$inferSelect;
type SpecialtyRow = typeof specialties.$inferSelect;

export function toSourceDto(row: SourceRow): SourceDto {
  return {
    id: row.id,
    name: row.name,
    publisher: row.publisher,
    url: row.url,
    type: row.type,
    description: row.description,
    lastVerifiedAt: row.lastVerifiedAt.toISOString(),
    isDemo: row.isDemo,
  };
}

export function toServiceDto(row: ServiceRow): ServiceDto {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: row.category,
    description: row.description,
    isDemo: row.isDemo,
  };
}

export function toSpecialtyDto(
  row: Pick<SpecialtyRow, "id" | "slug" | "name">,
): SpecialtyDto {
  return { id: row.id, slug: row.slug, name: row.name };
}

export function toPricingDto(row: PricingRow, source: SourceDto): PricingRecordDto {
  return {
    id: row.id,
    providerId: row.providerId,
    serviceId: row.serviceId,
    roomCategory: row.roomCategory,
    minPrice: row.minPrice,
    maxPrice: row.maxPrice,
    confidence: row.confidence,
    effectiveFrom: row.effectiveFrom,
    effectiveTo: row.effectiveTo,
    lastUpdatedAt: row.lastUpdatedAt.toISOString(),
    notes: row.notes,
    active: row.active,
    isDemo: row.isDemo,
    source,
  };
}
