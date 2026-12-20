import { z } from "zod";
import { ROOM_CATEGORIES, type RoomCategory } from "./enums";

export const SUBMISSION_STATUSES = ["pending", "approved", "flagged_outlier", "rejected"] as const;
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

export const communitySubmissionCreateSchema = z.object({
  billAuditId: z.uuid().nullable().optional(),
  providerId: z.uuid("Choose a provider"),
  serviceId: z.uuid("Choose a service"),
  city: z.string().trim().min(2).max(60),
  roomCategory: z.enum(ROOM_CATEGORIES).nullable().optional(),
  reportedTotalInr: z.coerce.number().int().min(10).max(100_000_000),
  consentAnonymized: z.literal(true, {
    error: "Consent to anonymised aggregation is required",
  }),
});

export type CommunitySubmissionCreateInput = z.infer<typeof communitySubmissionCreateSchema>;

export const submissionModerationSchema = z.object({
  status: z.enum(["approved", "flagged_outlier", "rejected"]),
  moderationNote: z.string().trim().max(400).optional(),
});

export type SubmissionModerationInput = z.infer<typeof submissionModerationSchema>;

export const bulkTariffImportSchema = z.object({
  rows: z
    .array(
      z.object({
        providerSlug: z.string().trim().min(2).max(120),
        serviceSlug: z.string().trim().min(2).max(120),
        roomCategory: z.enum(ROOM_CATEGORIES).nullable().optional(),
        minPrice: z.coerce.number().int().min(0).max(100_000_000),
        maxPrice: z.coerce.number().int().min(0).max(100_000_000),
        confidence: z.enum(["low", "medium", "high"]).default("medium"),
        notes: z.string().trim().max(400).optional(),
      }),
    )
    .min(1)
    .max(200),
});

export type BulkTariffImportInput = z.infer<typeof bulkTariffImportSchema>;

export interface CommunitySubmissionDto {
  id: string;
  providerId: string;
  providerName: string;
  serviceId: string;
  serviceName: string;
  city: string;
  roomCategory: RoomCategory | null;
  reportedTotalInr: number;
  outlierScoreMad: number | null;
  iqrOutlier: boolean;
  status: SubmissionStatus;
  moderationNote: string | null;
  reviewedByUserId: string | null;
  reviewedAt: string | null;
  createdAt: string;
}
