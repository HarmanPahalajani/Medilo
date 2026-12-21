import { z } from "zod";

export const REPORT_TYPES = ["lab_report", "discharge_summary", "prescription", "other"] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

export interface BillLineItem {
  description: string;
  category: "consultation" | "diagnostics" | "procedure" | "medicine" | "consumables" | "room" | "other";
  billedAmountInr: number;
  benchmarkMinInr: number | null;
  benchmarkMaxInr: number | null;
  varianceFlag: "within_range" | "above_range" | "no_benchmark";
}

export interface BillAuditDto {
  id: string;
  serviceId: string | null;
  providerNameRaw: string | null;
  city: string | null;
  totalBilledInr: number;
  estimatedFairMinInr: number | null;
  estimatedFairMaxInr: number | null;
  extractedItems: BillLineItem[];
  ocrConfidence: number;
  extractionMethod: "manual" | "pdf_text" | "ocr_tesseract" | "hybrid";
  consentToAnonymizedShare: boolean;
  piiScrubbed: boolean;
  createdAt: string;
}

export const billAuditManualSchema = z.object({
  serviceId: z.uuid().nullable().optional(),
  providerNameRaw: z.string().trim().max(120).nullable().optional(),
  city: z.string().trim().max(60).nullable().optional(),
  totalBilledInr: z.coerce.number().int().min(0).max(100_000_000),
  rawText: z.string().trim().max(25_000).optional(),
  consentToAnonymizedShare: z.boolean().default(false),
  language: z.enum(["en", "hi"]).default("en"),
  items: z
    .array(
      z.object({
        description: z.string().trim().min(1).max(160),
        category: z
          .enum(["consultation", "diagnostics", "procedure", "medicine", "consumables", "room", "other"])
          .default("other"),
        billedAmountInr: z.coerce.number().int().min(0).max(100_000_000),
      }),
    )
    .max(60)
    .optional(),
});

export type BillAuditManualInput = z.infer<typeof billAuditManualSchema>;

export const reportSummaryCreateSchema = z.object({
  profileId: z.uuid().nullable().optional(),
  reportType: z.enum(REPORT_TYPES).default("lab_report"),
  rawText: z.string().trim().min(15, "Paste at least a short report excerpt").max(25_000),
  language: z.enum(["en", "hi"]).default("en"),
});

export type ReportSummaryCreateInput = z.infer<typeof reportSummaryCreateSchema>;

export interface ReportSummaryDto {
  id: string;
  profileId: string | null;
  reportType: ReportType;
  plainSummaryEn: string;
  plainSummaryHi: string;
  keyFindings: string[];
  questionsForDoctor: string[];
  redFlagsDetected: boolean;
  generationMode: "ai" | "deterministic";
  disclaimer: string;
  createdAt: string;
}
