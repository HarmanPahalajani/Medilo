import type {
  EstimateItem,
  EstimateOption,
  EstimateResponse,
  PriceConfidence,
  ProviderType,
  RoomCategory,
  SourceDto,
} from "@swasthya/shared";
import { ROOM_CATEGORY_LABELS } from "@swasthya/shared";
import type {
  EstimateComponent,
  EstimatePricingRow,
  EstimateService,
} from "../repositories/pricingRepository";

const CONFIDENCE_RANK: Record<PriceConfidence, number> = { low: 0, medium: 1, high: 2 };
const RANKED_CONFIDENCE: PriceConfidence[] = ["low", "medium", "high"];
const ROOM_ORDER: Record<RoomCategory, number> = {
  general: 0,
  semi_private: 1,
  private: 2,
  icu: 3,
};

export interface EstimateInput {
  service: EstimateService;
  components: EstimateComponent[];
  pricingRows: EstimatePricingRow[];
  city: string;
  roomCategory?: RoomCategory;
  providerType?: ProviderType;
  asOf: Date;
}

function latestRow(rows: EstimatePricingRow[]): EstimatePricingRow | null {
  if (rows.length === 0) return null;
  return [...rows].sort((a, b) => {
    const dateCompare = b.lastUpdatedAt.localeCompare(a.lastUpdatedAt);
    if (dateCompare !== 0) return dateCompare;
    const confidenceCompare = CONFIDENCE_RANK[b.confidence] - CONFIDENCE_RANK[a.confidence];
    if (confidenceCompare !== 0) return confidenceCompare;
    return a.minPrice - b.minPrice;
  })[0]!;
}

function pickParentRow(
  rows: EstimatePricingRow[],
  requestedRoom?: RoomCategory,
): EstimatePricingRow | null {
  if (requestedRoom) {
    return latestRow(rows.filter((row) => row.roomCategory === requestedRoom));
  }
  const withoutRoom = latestRow(rows.filter((row) => row.roomCategory === null));
  if (withoutRoom) return withoutRoom;
  const general = latestRow(rows.filter((row) => row.roomCategory === "general"));
  if (general) return general;
  const sorted = [...rows].sort(
    (a, b) => ROOM_ORDER[a.roomCategory ?? "general"] - ROOM_ORDER[b.roomCategory ?? "general"],
  );
  return sorted[0] ?? null;
}

function pickComponentRow(
  rows: EstimatePricingRow[],
  requestedRoom?: RoomCategory,
): EstimatePricingRow | null {
  return (
    latestRow(rows.filter((row) => row.roomCategory === null)) ??
    (requestedRoom ? latestRow(rows.filter((row) => row.roomCategory === requestedRoom)) : null) ??
    latestRow(rows.filter((row) => row.roomCategory === "general")) ??
    latestRow(rows)
  );
}

function daysSince(iso: string, asOf: Date): number {
  const difference = asOf.getTime() - new Date(iso).getTime();
  return Math.max(0, Math.floor(difference / 86_400_000));
}

function uniqueSources(rows: EstimatePricingRow[]): SourceDto[] {
  const map = new Map<string, SourceDto>();
  for (const row of rows) map.set(row.source.id, row.source);
  return [...map.values()];
}

function confidenceAfterCoverage(
  base: PriceConfidence,
  missingCount: number,
  ageDays: number,
): PriceConfidence {
  let rank = CONFIDENCE_RANK[base];
  if (missingCount > 0) rank = Math.max(0, rank - 1);
  if (ageDays > 365) rank = Math.max(0, rank - 1);
  return RANKED_CONFIDENCE[rank]!;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[middle]!;
  return Math.round((sorted[middle - 1]! + sorted[middle]!) / 2);
}

function buildOption(
  providerRows: EstimatePricingRow[],
  input: EstimateInput,
): EstimateOption | null {
  const parentCandidates = providerRows.filter((row) => row.serviceId === input.service.id);
  const parent = pickParentRow(parentCandidates, input.roomCategory);
  if (!parent) return null;

  const items: EstimateItem[] = [
    {
      serviceId: input.service.id,
      serviceName: input.service.name,
      category: input.service.category,
      quantity: 1,
      minPrice: parent.minPrice,
      maxPrice: parent.maxPrice,
      available: true,
      confidence: parent.confidence,
      source: parent.source,
      lastUpdatedAt: parent.lastUpdatedAt,
      roomCategory: parent.roomCategory,
      note: parent.notes,
    },
  ];

  const usedRows: EstimatePricingRow[] = [parent];
  const missingComponents: string[] = [];

  for (const component of input.components) {
    const row = pickComponentRow(
      providerRows.filter((candidate) => candidate.serviceId === component.serviceId),
      input.roomCategory,
    );
    if (!row) {
      missingComponents.push(component.name);
      items.push({
        serviceId: component.serviceId,
        serviceName: component.name,
        category: component.category,
        quantity: component.quantity,
        minPrice: null,
        maxPrice: null,
        available: false,
        confidence: null,
        source: null,
        lastUpdatedAt: null,
        roomCategory: null,
        note: component.note ?? "No price data for this component",
      });
      continue;
    }
    usedRows.push(row);
    items.push({
      serviceId: component.serviceId,
      serviceName: component.name,
      category: component.category,
      quantity: component.quantity,
      minPrice: row.minPrice * component.quantity,
      maxPrice: row.maxPrice * component.quantity,
      available: true,
      confidence: row.confidence,
      source: row.source,
      lastUpdatedAt: row.lastUpdatedAt,
      roomCategory: row.roomCategory,
      note: component.note ?? row.notes,
    });
  }

  const totalMin = items.reduce((sum, item) => sum + (item.minPrice ?? 0), 0);
  const totalMax = items.reduce((sum, item) => sum + (item.maxPrice ?? 0), 0);
  const ageDays = daysSince(parent.lastUpdatedAt, input.asOf);
  const confidence = confidenceAfterCoverage(
    parent.confidence,
    missingComponents.length,
    ageDays,
  );
  const sources = uniqueSources(usedRows);
  const latestSourceVerifiedAt = sources
    .map((source) => source.lastVerifiedAt)
    .sort()
    .at(-1)!;

  const factors: string[] = [];
  factors.push(
    missingComponents.length === 0
      ? `All ${input.components.length} care components have a price range.`
      : `${missingComponents.length} of ${input.components.length} care components have no price data, so the range is less complete.`,
  );
  factors.push(
    parent.roomCategory
      ? `Priced for a ${ROOM_CATEGORY_LABELS[parent.roomCategory].toLowerCase()}.`
      : "No room category applies to this price record.",
  );
  factors.push(`Most recent price update was ${ageDays} day${ageDays === 1 ? "" : "s"} ago.`);
  factors.push(
    parent.confidence === "high"
      ? "The base price record is marked high confidence."
      : `The base price record is marked ${parent.confidence} confidence.`,
  );
  if (parent.providerVerified && !parent.providerIsDemo) {
    factors.push("Provider listing is marked verified.");
  }
  if (parent.providerIsDemo) factors.push("Demo provider listing with synthetic pricing data.");

  return {
    providerId: parent.providerId,
    providerName: parent.providerName,
    providerSlug: parent.providerSlug,
    providerType: parent.providerType,
    verified: parent.providerVerified && !parent.providerIsDemo,
    isDemo: parent.providerIsDemo || usedRows.some((row) => row.isDemo),
    locality: `${parent.providerAddressLine}, ${parent.providerCity}`,
    audit: `${usedRows.length} price record${usedRows.length === 1 ? "" : "s"} · updated ${ageDays} day${ageDays === 1 ? "" : "s"} ago`,
    items,
    missingComponents,
    totalMin,
    totalMax,
    totalMidpoint: Math.round((totalMin + totalMax) / 2),
    confidence,
    sourceNames: sources.map((source) => source.name),
    sources,
    lastUpdatedAt: parent.lastUpdatedAt,
    latestSourceVerifiedAt,
    factors,
    recommended: false,
  };
}

/**
 * Deterministic, pure cost estimator. It never calls the AI assistant and
 * returns the same result for the same inputs and `asOf` timestamp.
 */
export function calculateEstimate(input: EstimateInput): EstimateResponse {
  const byProvider = new Map<string, EstimatePricingRow[]>();
  for (const row of input.pricingRows) {
    const list = byProvider.get(row.providerId) ?? [];
    list.push(row);
    byProvider.set(row.providerId, list);
  }

  const options: EstimateOption[] = [];
  for (const rows of byProvider.values()) {
    const option = buildOption(rows, input);
    if (option) options.push(option);
  }

  options.sort((a, b) => {
    if (a.totalMidpoint !== b.totalMidpoint) return a.totalMidpoint - b.totalMidpoint;
    const confidenceCompare = CONFIDENCE_RANK[b.confidence] - CONFIDENCE_RANK[a.confidence];
    if (confidenceCompare !== 0) return confidenceCompare;
    return a.providerName.localeCompare(b.providerName);
  });

  const recommended =
    options.find((option) => option.confidence !== "low") ?? options[0] ?? null;
  if (recommended) recommended.recommended = true;

  const lowestMidpoint = options[0]?.totalMidpoint ?? 0;
  const comparison = options.map((option, index) => {
    const difference = option.totalMidpoint - lowestMidpoint;
    const coverage =
      option.missingComponents.length === 0
        ? "all care components priced"
        : `${option.missingComponents.length} component(s) missing`;
    const position =
      difference === 0
        ? "Lowest estimated midpoint"
        : `₹${difference.toLocaleString("en-IN")} above the lowest midpoint`;
    return {
      providerId: option.providerId,
      providerName: option.providerName,
      totalMin: option.totalMin,
      totalMax: option.totalMax,
      totalMidpoint: option.totalMidpoint,
      confidence: option.confidence,
      rank: index + 1,
      reason: `${position}; ${coverage}; ${option.confidence}-confidence data; ${option.audit}.`,
    };
  });

  const roomLabel = input.roomCategory
    ? ROOM_CATEGORY_LABELS[input.roomCategory].toLowerCase()
    : null;

  const assumptions = [
    "Ranges combine active provider price records with itemised care components. They are indicative estimates, not quotations.",
    `Only providers in ${input.city} with an active price for ${input.service.name} are included.`,
    roomLabel
      ? `The estimate assumes a ${roomLabel}. Other room categories are priced separately.`
      : "The estimate uses the provider's standard or day-care price record.",
    "Components without a price record are excluded from totals and reduce confidence.",
    "Excludes travel, complications, intensive care beyond the selected room, and services not listed.",
    "Always confirm the final package, inclusions and exclusions directly with the provider.",
  ];

  return {
    service: {
      id: input.service.id,
      name: input.service.name,
      category: input.service.category,
      description: input.service.description,
    },
    city: input.city,
    roomCategory: input.roomCategory ?? null,
    providerType: input.providerType ?? null,
    options,
    comparison,
    citySummary:
      options.length === 0
        ? null
        : {
            providerCount: options.length,
            lowestMin: Math.min(...options.map((option) => option.totalMin)),
            lowestMax: Math.min(...options.map((option) => option.totalMax)),
            highestMin: Math.max(...options.map((option) => option.totalMin)),
            highestMax: Math.max(...options.map((option) => option.totalMax)),
            medianMin: median(options.map((option) => option.totalMin)),
            medianMax: median(options.map((option) => option.totalMax)),
          },
    assumptions,
    disclaimer:
      "Indicative only. Swasthya Setu does not guarantee prices, availability or clinical outcomes. Confirm all costs with the provider and ask for a written estimate.",
    generatedAt: input.asOf.toISOString(),
  };
}
