import { z } from "zod";
import type { PriceConfidence, ProviderType, RoomCategory } from "./enums";

export const mlPredictionRequestSchema = z.object({
  serviceId: z.uuid("Choose a service"),
  city: z.string().trim().min(2).max(60),
  providerType: z.enum(["hospital", "clinic", "diagnostic_center", "doctor"]).optional(),
  roomCategory: z.enum(["general", "semi_private", "private", "icu"]).optional(),
  ageYears: z.coerce.number().int().min(0).max(120).optional(),
  hasComorbidity: z.boolean().optional(),
});

export type MlPredictionRequest = z.infer<typeof mlPredictionRequestSchema>;

export interface MlFeatureContribution {
  feature: string;
  impactInr: number;
  direction: "up" | "down" | "neutral";
  explanation: string;
}

export interface MlQuantilePrediction {
  p25Inr: number;
  p50Inr: number;
  p75Inr: number;
  sampleCount: number;
  modelVersion: string;
  confidence: PriceConfidence;
  providerType: ProviderType | null;
  roomCategory: RoomCategory | null;
  featureContributions: MlFeatureContribution[];
  disclaimer: string;
}
