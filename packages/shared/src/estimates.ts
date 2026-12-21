import { z } from "zod";
import { PROVIDER_TYPES, ROOM_CATEGORIES, type PriceConfidence, type ProviderType } from "./enums";
import {
  ASSUMED_PRIVATE_ESTIMATE_LABEL,
  PUBLIC_REFERENCE_LABEL,
  SYNTHETIC_SAMPLE_QUOTE_LABEL,
  type CghsTierRates,
  type OfficialCityTierCode,
  type ReferenceVerificationStatus,
  type ResolvedCityTier,
} from "./officialReferenceRates";
import type { SourceDto } from "./providers";

const optionalUuid = z.preprocess(
  (value) => (value === "" || value === null || value === undefined ? undefined : value),
  z.uuid("Choose a treatment or service").optional(),
);

const optionalSlug = z.preprocess(
  (value) => (value === "" || value === null || value === undefined ? undefined : value),
  z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid service slug").max(80).optional(),
);

const optionalProviderType = z.preprocess(
  (value) => (value === "" || value === null || value === undefined ? undefined : value),
  z.enum(PROVIDER_TYPES).optional(),
);

const optionalRoom = z.preprocess(
  (value) => (value === "" || value === null || value === undefined ? undefined : value),
  z.enum(ROOM_CATEGORIES).optional(),
);

const optionalProviderIds = z.preprocess((value) => {
  if (value === "" || value === null || value === undefined) return undefined;
  if (Array.isArray(value)) return value;
  if (typeof value === "string") return value.split(",").filter(Boolean);
  return value;
}, z.array(z.uuid()).min(1).max(6).optional());

export const estimateQueryBaseSchema = z.object({
  serviceId: optionalUuid,
  serviceSlug: optionalSlug,
  city: z.string().trim().min(2, "Choose a city").max(60),
  roomCategory: optionalRoom,
  providerType: optionalProviderType,
  providerIds: optionalProviderIds,
});

export const estimateQuerySchema = estimateQueryBaseSchema.refine(
  (data) => Boolean(data.serviceId || data.serviceSlug),
  {
    message: "Choose a treatment or service",
    path: ["serviceId"],
  },
);

export type EstimateQueryInput = z.infer<typeof estimateQuerySchema>;

export interface EstimateItem {
  serviceId: string;
  serviceName: string;
  category: string;
  quantity: number;
  minPrice: number | null;
  maxPrice: number | null;
  available: boolean;
  confidence: PriceConfidence | null;
  source: SourceDto | null;
  lastUpdatedAt: string | null;
  roomCategory: string | null;
  note: string | null;
}

export interface EstimateOption {
  providerId: string;
  providerName: string;
  providerSlug: string;
  providerType: ProviderType;
  verified: boolean;
  isDemo: boolean;
  quoteLabel: typeof SYNTHETIC_SAMPLE_QUOTE_LABEL | string;
  locality: string;
  audit: string;
  items: EstimateItem[];
  missingComponents: string[];
  totalMin: number;
  totalMax: number;
  totalMidpoint: number;
  confidence: PriceConfidence;
  sourceNames: string[];
  sources: SourceDto[];
  lastUpdatedAt: string;
  latestSourceVerifiedAt: string;
  factors: string[];
  recommended: boolean;
}

export interface PublicReferenceItem {
  serviceId: string;
  serviceSlug: string;
  serviceName: string;
  category: string;
  isMainProcedure: boolean;
  quantity: number;
  pmjayCode: string | null;
  pmjayName: string | null;
  pmjayTierRateInr: number | null;
  cghsCode: string | null;
  cghsName: string | null;
  cghsNonNabhInr: number | null;
  cghsNabhInr: number | null;
  appliedTotalNabhInr: number | null;
  appliedTotalNonNabhInr: number | null;
  verificationStatus: ReferenceVerificationStatus;
  note: string | null;
}

export interface PublicReferenceEstimate {
  label: typeof PUBLIC_REFERENCE_LABEL;
  verificationStatus: ReferenceVerificationStatus;
  appliedTier: OfficialCityTierCode;
  appliedTierLabel: string;
  roomAdjustmentNote: string | null;
  pmjay: {
    procedureCode: string;
    procedureName: string;
    tier1RateInr: number | null;
    tier2RateInr: number | null;
    tier3RateInr: number | null;
    appliedTierRateInr: number | null;
    implantNote: string | null;
    sourceName: string;
    sourceUrl: string;
    retrievedAt: string;
  } | null;
  cghs: {
    procedureCode: string;
    procedureName: string;
    wardRule: "uniform" | "semi_private_base";
    tier1: CghsTierRates;
    tier2: CghsTierRates;
    tier3: CghsTierRates;
    appliedNonNabhInr: number | null;
    appliedNabhInr: number | null;
    sourceName: string;
    sourceUrl: string;
    retrievedAt: string;
  } | null;
  items: PublicReferenceItem[];
  pmjayPackageTotalInr: number | null;
  totalNonNabhInr: number | null;
  totalNabhInr: number | null;
  sources: Array<{
    id: string;
    name: string;
    url: string;
    retrievedAt: string;
  }>;
  notes: string | null;
}

export interface PrivateAssumptionEstimate {
  label: typeof ASSUMED_PRIVATE_ESTIMATE_LABEL | string;
  assumedMultiplierConstantName: "ASSUMED_PRIVATE_MARKET_MULTIPLIER";
  assumedMultiplier: number;
  minMultiplier: number;
  maxMultiplier: number;
  basisLabel: string;
  basisAmountInr: number | null;
  estimatedMinInr: number | null;
  estimatedMidInr: number | null;
  estimatedMaxInr: number | null;
  isAssumption: true;
  disclaimer: string;
}

export interface EstimateResponse {
  service: { id: string; slug?: string; name: string; category: string; description: string };
  city: string;
  cityTier: ResolvedCityTier;
  roomCategory: string | null;
  providerType: ProviderType | null;
  publicReference: PublicReferenceEstimate;
  privateAssumption: PrivateAssumptionEstimate;
  options: EstimateOption[];
  comparison: Array<{
    providerId: string;
    providerName: string;
    totalMin: number;
    totalMax: number;
    totalMidpoint: number;
    confidence: PriceConfidence;
    rank: number;
    reason: string;
  }>;
  citySummary: {
    providerCount: number;
    lowestMin: number;
    lowestMax: number;
    highestMin: number;
    highestMax: number;
    medianMin: number;
    medianMax: number;
  } | null;
  assumptions: string[];
  disclaimer: string;
  generatedAt: string;
}
