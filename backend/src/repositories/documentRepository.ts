import { and, desc, eq } from "drizzle-orm";
import type { BillAuditDto, BillLineItem, ReportSummaryDto, ReportType } from "@medilo/shared";
import type { Database } from "../db/client";
import { billAudits, reportSummaries } from "../db/schema";

function mapBillAudit(row: typeof billAudits.$inferSelect): BillAuditDto {
  return {
    id: row.id,
    serviceId: row.serviceId,
    providerNameRaw: row.providerNameRaw,
    city: row.city,
    totalBilledInr: row.totalBilledInr,
    estimatedFairMinInr: row.estimatedFairMinInr,
    estimatedFairMaxInr: row.estimatedFairMaxInr,
    extractedItems: (row.extractedItems ?? []) as unknown as BillLineItem[],
    ocrConfidence: row.ocrConfidence,
    extractionMethod: row.extractionMethod as BillAuditDto["extractionMethod"],
    consentToAnonymizedShare: row.consentToAnonymizedShare,
    piiScrubbed: true,
    createdAt: row.createdAt.toISOString(),
  };
}

function mapReportSummary(row: typeof reportSummaries.$inferSelect): ReportSummaryDto {
  return {
    id: row.id,
    profileId: row.profileId,
    reportType: row.reportType as ReportType,
    plainSummaryEn: row.plainSummaryEn,
    plainSummaryHi: row.plainSummaryHi,
    keyFindings: row.keyFindings ?? [],
    questionsForDoctor: row.questionsForDoctor ?? [],
    redFlagsDetected: row.redFlagsDetected,
    generationMode: row.generationMode as ReportSummaryDto["generationMode"],
    disclaimer:
      "Informational summary only — not a medical diagnosis. Discuss every finding with your clinician.",
    createdAt: row.createdAt.toISOString(),
  };
}

export async function insertBillAudit(
  db: Database,
  values: {
    userId: string;
    serviceId: string | null;
    providerNameRaw: string | null;
    city: string | null;
    totalBilledInr: number;
    estimatedFairMinInr: number | null;
    estimatedFairMaxInr: number | null;
    extractedItems: BillLineItem[];
    ocrConfidence: number;
    extractionMethod: BillAuditDto["extractionMethod"];
    consentToAnonymizedShare: boolean;
  },
): Promise<BillAuditDto> {
  const [row] = await db
    .insert(billAudits)
    .values({
      userId: values.userId,
      serviceId: values.serviceId,
      providerNameRaw: values.providerNameRaw,
      city: values.city,
      totalBilledInr: values.totalBilledInr,
      estimatedFairMinInr: values.estimatedFairMinInr,
      estimatedFairMaxInr: values.estimatedFairMaxInr,
      extractedItems: values.extractedItems as unknown as Array<Record<string, unknown>>,
      ocrConfidence: values.ocrConfidence,
      extractionMethod: values.extractionMethod,
      consentToAnonymizedShare: values.consentToAnonymizedShare,
    })
    .returning();
  return mapBillAudit(row!);
}

export async function findBillAuditsByUser(
  db: Database,
  userId: string,
): Promise<BillAuditDto[]> {
  const rows = await db
    .select()
    .from(billAudits)
    .where(eq(billAudits.userId, userId))
    .orderBy(desc(billAudits.createdAt))
    .limit(25);
  return rows.map(mapBillAudit);
}

export async function findBillAuditByIdAndOwner(
  db: Database,
  userId: string,
  billAuditId: string,
): Promise<BillAuditDto | null> {
  const [row] = await db
    .select()
    .from(billAudits)
    .where(and(eq(billAudits.id, billAuditId), eq(billAudits.userId, userId)))
    .limit(1);
  return row ? mapBillAudit(row) : null;
}

export async function insertReportSummary(
  db: Database,
  values: {
    userId: string;
    profileId: string | null;
    reportType: ReportType;
    plainSummaryEn: string;
    plainSummaryHi: string;
    keyFindings: string[];
    questionsForDoctor: string[];
    redFlagsDetected: boolean;
    generationMode: "ai" | "deterministic";
  },
): Promise<ReportSummaryDto> {
  const [row] = await db.insert(reportSummaries).values(values).returning();
  return mapReportSummary(row!);
}

export async function findReportSummariesByUser(
  db: Database,
  userId: string,
): Promise<ReportSummaryDto[]> {
  const rows = await db
    .select()
    .from(reportSummaries)
    .where(eq(reportSummaries.userId, userId))
    .orderBy(desc(reportSummaries.createdAt))
    .limit(25);
  return rows.map(mapReportSummary);
}
