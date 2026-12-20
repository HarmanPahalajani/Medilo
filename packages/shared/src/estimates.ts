import { z } from "zod";
import { PROVIDER_TYPES, ROOM_CATEGORIES, type PriceConfidence, type ProviderType } from "./enums";
import type { SourceDto } from "./providers";

const optionalUuid = z.preprocess(
  (value) => (value === "" || value === null || value === undefined ? undefined : value),
  z.uuid().optional(),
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

export const estimateQuerySchema = z.object({
  serviceId: z.uuid("Choose a treatment or service"),
  city: z.string().trim().min(2, "Choose a city").max(60),
  roomCategory: optionalRoom,
  providerType: optionalProviderType,
  providerIds: optionalProviderIds,
});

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

export interface EstimateResponse {
  service: { id: string; name: string; category: string; description: string };
  city: string;
  roomCategory: string | null;
  providerType: ProviderType | null;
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
