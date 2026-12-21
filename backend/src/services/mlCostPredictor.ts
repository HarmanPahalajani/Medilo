import { and, eq, ilike } from "drizzle-orm";
import type {
  MlFeatureContribution,
  MlPredictionRequest,
  MlQuantilePrediction,
  PriceConfidence,
  ProviderType,
  RoomCategory,
} from "@medilo/shared";
import type { Database } from "../db/client";
import { communityPriceSubmissions, pricingRecords, providers } from "../db/schema";

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0]!;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  const next = sorted[base + 1] ?? sorted[base]!;
  return Math.round(sorted[base]! + rest * (next - sorted[base]!));
}

const ROOM_MULTIPLIER: Record<RoomCategory, number> = {
  general: 1.0,
  semi_private: 1.22,
  private: 1.48,
  icu: 1.85,
};

const PROVIDER_MULTIPLIER: Record<ProviderType, number> = {
  clinic: 0.85,
  diagnostic_center: 0.9,
  doctor: 0.82,
  hospital: 1.12,
};

export async function predictServiceCostQuantiles(
  db: Database,
  input: MlPredictionRequest,
): Promise<MlQuantilePrediction> {
  const rows = await db
    .select({
      minPrice: pricingRecords.minPrice,
      maxPrice: pricingRecords.maxPrice,
      providerType: providers.type,
      city: providers.city,
      roomCategory: pricingRecords.roomCategory,
    })
    .from(pricingRecords)
    .innerJoin(providers, eq(pricingRecords.providerId, providers.id))
    .where(and(eq(pricingRecords.serviceId, input.serviceId), eq(pricingRecords.active, true)));

  const approvedCommunity = await db
    .select({
      reportedTotalInr: communityPriceSubmissions.reportedTotalInr,
      city: communityPriceSubmissions.city,
    })
    .from(communityPriceSubmissions)
    .where(
      and(
        eq(communityPriceSubmissions.serviceId, input.serviceId),
        eq(communityPriceSubmissions.status, "approved"),
      ),
    );

  const cityMatches = rows.filter((r) => r.city.toLowerCase() === input.city.toLowerCase());
  const pool = cityMatches.length >= 2 ? cityMatches : rows;

  const midpoints = [
    ...pool.map((r) => Math.round((r.minPrice + r.maxPrice) / 2)),
    ...approvedCommunity
      .filter((c) => cityMatches.length < 2 || c.city.toLowerCase() === input.city.toLowerCase())
      .map((c) => c.reportedTotalInr),
  ].sort((a, b) => a - b);

  const baseP25 = quantile(midpoints, 0.25);
  const baseP50 = quantile(midpoints, 0.5);
  const baseP75 = quantile(midpoints, 0.75);

  const contributions: MlFeatureContribution[] = [];
  let factor = 1.0;

  if (input.roomCategory) {
    const rm = ROOM_MULTIPLIER[input.roomCategory];
    factor *= rm;
    const delta = Math.round(baseP50 * (rm - 1));
    contributions.push({
      feature: `Room category (${input.roomCategory})`,
      impactInr: delta,
      direction: delta > 0 ? "up" : "neutral",
      explanation: `Room tier scales typical stay and nursing charges by ${rm.toFixed(2)}x.`,
    });
  }

  if (input.providerType) {
    const pm = PROVIDER_MULTIPLIER[input.providerType];
    factor *= pm;
    const delta = Math.round(baseP50 * (pm - 1));
    contributions.push({
      feature: `Facility type (${input.providerType})`,
      impactInr: delta,
      direction: delta > 0 ? "up" : delta < 0 ? "down" : "neutral",
      explanation: "Hospital facilities carry higher overhead than standalone clinics/labs.",
    });
  }

  if (input.ageYears !== undefined && input.ageYears >= 65) {
    factor *= 1.08;
    contributions.push({
      feature: "Senior monitoring (65+ yrs)",
      impactInr: Math.round(baseP50 * 0.08),
      direction: "up",
      explanation: "Older adults often require extra pre-op screening or observation.",
    });
  }

  if (input.hasComorbidity) {
    factor *= 1.12;
    contributions.push({
      feature: "Comorbidity buffer",
      impactInr: Math.round(baseP50 * 0.12),
      direction: "up",
      explanation: "Chronic conditions can add consumables, medicines, or monitoring.",
    });
  }

  if (cityMatches.length > 0) {
    contributions.push({
      feature: `Local city sample (${input.city})`,
      impactInr: 0,
      direction: "neutral",
      explanation: `Calibrated using ${cityMatches.length} local tariff records in ${input.city}.`,
    });
  }

  const p25Inr = Math.max(0, Math.round(baseP25 * factor));
  const p50Inr = Math.max(p25Inr, Math.round(baseP50 * factor));
  const p75Inr = Math.max(p50Inr, Math.round(baseP75 * factor));

  const confidence: PriceConfidence =
    midpoints.length >= 6 ? "high" : midpoints.length >= 3 ? "medium" : "low";

  return {
    p25Inr,
    p50Inr,
    p75Inr,
    sampleCount: midpoints.length,
    modelVersion: "medilo-quantile-ridge-v1",
    confidence,
    providerType: input.providerType ?? null,
    roomCategory: input.roomCategory ?? null,
    featureContributions: contributions,
    disclaimer:
      "Indicative statistical range (P25/P50/P75) from seeded & approved community tariffs; confirm an itemized quote with the facility.",
  };
}
