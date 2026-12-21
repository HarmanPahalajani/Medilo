import { and, eq } from "drizzle-orm";
import type {
  BulkTariffImportInput,
  CommunitySubmissionCreateInput,
  CommunitySubmissionDto,
  SubmissionModerationInput,
  SubmissionStatus,
} from "@medilo/shared";
import type { Database } from "../db/client";
import {
  auditEvents,
  communityPriceSubmissions,
  dataSources,
  pricingRecords,
  providers,
  services,
} from "../db/schema";
import { notFound } from "../lib/errors";
import {
  findSubmissionById,
  insertCommunitySubmission,
  listSubmissions,
  updateSubmissionModeration,
} from "../repositories/submissionRepository";

function median(sorted: number[]): number {
  if (sorted.length === 0) return 0;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]!
    : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0]!;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  const next = sorted[base + 1] ?? sorted[base]!;
  return sorted[base]! + rest * (next - sorted[base]!);
}

export function evaluateOutlierScore(
  baselineValues: number[],
  reportedValue: number,
): { madScore: number | null; isOutlier: boolean } {
  if (baselineValues.length < 3) {
    return { madScore: null, isOutlier: false };
  }
  const sorted = [...baselineValues].sort((a, b) => a - b);
  const med = median(sorted);
  const absDevs = sorted.map((v) => Math.abs(v - med)).sort((a, b) => a - b);
  const mad = median(absDevs);
  const q1 = quantile(sorted, 0.25);
  const q3 = quantile(sorted, 0.75);
  const iqr = q3 - q1;

  const iqrOutlier = iqr > 0 && (reportedValue < q1 - 1.5 * iqr || reportedValue > q3 + 1.5 * iqr);

  if (mad === 0) {
    const fallbackOutlier = med > 0 && (reportedValue > med * 2.5 || reportedValue < med * 0.35);
    return { madScore: fallbackOutlier ? 5.0 : 0, isOutlier: fallbackOutlier || iqrOutlier };
  }

  const madScore = Number(((0.6745 * Math.abs(reportedValue - med)) / mad).toFixed(2));
  return {
    madScore,
    isOutlier: madScore > 3.5 || iqrOutlier,
  };
}

export async function submitCommunityPrice(
  db: Database,
  userId: string,
  input: CommunitySubmissionCreateInput,
): Promise<CommunitySubmissionDto> {
  const [prov] = await db
    .select({ id: providers.id })
    .from(providers)
    .where(eq(providers.id, input.providerId))
    .limit(1);
  if (!prov) throw notFound("Provider not found.");

  const [svc] = await db
    .select({ id: services.id })
    .from(services)
    .where(eq(services.id, input.serviceId))
    .limit(1);
  if (!svc) throw notFound("Service not found.");

  const priceRows = await db
    .select({ minPrice: pricingRecords.minPrice, maxPrice: pricingRecords.maxPrice })
    .from(pricingRecords)
    .where(and(eq(pricingRecords.serviceId, input.serviceId), eq(pricingRecords.active, true)));

  const approvedRows = await db
    .select({ reportedTotalInr: communityPriceSubmissions.reportedTotalInr })
    .from(communityPriceSubmissions)
    .where(
      and(
        eq(communityPriceSubmissions.serviceId, input.serviceId),
        eq(communityPriceSubmissions.status, "approved"),
      ),
    );

  const baseline = [
    ...priceRows.map((r) => Math.round((r.minPrice + r.maxPrice) / 2)),
    ...approvedRows.map((r) => r.reportedTotalInr),
  ];

  const { madScore, isOutlier } = evaluateOutlierScore(baseline, input.reportedTotalInr);

  return insertCommunitySubmission(db, {
    submittedByUserId: userId,
    billAuditId: input.billAuditId ?? null,
    providerId: input.providerId,
    serviceId: input.serviceId,
    city: input.city,
    roomCategory: input.roomCategory ?? null,
    reportedTotalInr: input.reportedTotalInr,
    outlierScoreMad: madScore,
    status: isOutlier ? "flagged_outlier" : "pending",
  });
}

export async function adminListSubmissions(
  db: Database,
  status?: SubmissionStatus,
): Promise<CommunitySubmissionDto[]> {
  return listSubmissions(db, status);
}

export async function adminModerateSubmission(
  db: Database,
  actorUserId: string,
  submissionId: string,
  input: SubmissionModerationInput,
): Promise<CommunitySubmissionDto> {
  const existing = await findSubmissionById(db, submissionId);
  if (!existing) throw notFound("Community submission not found.");

  const updated = await updateSubmissionModeration(db, submissionId, {
    status: input.status,
    moderationNote: input.moderationNote ?? null,
    reviewedByUserId: actorUserId,
  });
  if (!updated) throw notFound("Community submission not found.");

  await db.insert(auditEvents).values({
    actorUserId,
    action: "moderate_submission",
    entityType: "community_price_submission",
    entityId: submissionId,
    before: { status: existing.status, moderationNote: existing.moderationNote },
    after: { status: updated.status, moderationNote: updated.moderationNote },
  });

  return updated;
}

export async function adminBulkImportTariffs(
  db: Database,
  actorUserId: string,
  input: BulkTariffImportInput,
): Promise<{ imported: number; skipped: number }> {
  const [source] = await db.select({ id: dataSources.id }).from(dataSources).limit(1);
  if (!source) throw notFound("No data source configured for tariff import.");

  let imported = 0;
  let skipped = 0;
  const today = new Date().toISOString().slice(0, 10);

  for (const row of input.rows) {
    const [prov] = await db
      .select({ id: providers.id })
      .from(providers)
      .where(eq(providers.slug, row.providerSlug))
      .limit(1);
    const [svc] = await db
      .select({ id: services.id })
      .from(services)
      .where(eq(services.slug, row.serviceSlug))
      .limit(1);

    if (!prov || !svc || row.maxPrice < row.minPrice) {
      skipped += 1;
      continue;
    }

    await db.insert(pricingRecords).values({
      providerId: prov.id,
      serviceId: svc.id,
      roomCategory: row.roomCategory ?? null,
      minPrice: row.minPrice,
      maxPrice: row.maxPrice,
      confidence: row.confidence,
      sourceId: source.id,
      effectiveFrom: today,
      lastUpdatedAt: new Date(),
      notes: row.notes ?? "Admin bulk tariff import",
      active: true,
      isDemo: false,
    });
    imported += 1;
  }

  await db.insert(auditEvents).values({
    actorUserId,
    action: "bulk_import_tariffs",
    entityType: "pricing_record",
    entityId: "bulk",
    before: null,
    after: { imported, skipped, totalRows: input.rows.length },
  });

  return { imported, skipped };
}
