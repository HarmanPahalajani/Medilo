import { z } from "zod";
import type { PriceConfidence, ProviderType } from "./enums";

export const RANKING_WEIGHT_PRESETS = ["balanced", "lowest_cost", "nearest", "highest_trust"] as const;
export type RankingWeightPreset = (typeof RANKING_WEIGHT_PRESETS)[number];

export const rankingPreferencesSchema = z.object({
  preset: z.enum(RANKING_WEIGHT_PRESETS).default("balanced"),
  costWeight: z.coerce.number().min(0).max(1).default(0.45),
  distanceWeight: z.coerce.number().min(0).max(1).default(0.30),
  trustWeight: z.coerce.number().min(0).max(1).default(0.25),
});

export type RankingPreferences = z.infer<typeof rankingPreferencesSchema>;

export interface HiddenCostBreakdown {
  travelInr: number;
  caregiverStayInr: number;
  consumablesBufferInr: number;
  totalHiddenInr: number;
  assumptions: string[];
}

export interface RankedProviderScore {
  providerId: string;
  compositeScore: number; // 0-100
  costScore: number;
  distanceScore: number;
  trustScore: number;
  distanceKm: number | null;
  hiddenCosts: HiddenCostBreakdown;
  trueOutOfPocketMin: number;
  trueOutOfPocketMax: number;
  reasons: string[];
}

export interface RankableProviderOption {
  providerId: string;
  providerType: ProviderType;
  verified: boolean;
  confidence: PriceConfidence;
  totalMin: number;
  totalMax: number;
  totalMidpoint: number;
  latitude?: number | null;
  longitude?: number | null;
  isProcedure?: boolean;
}
