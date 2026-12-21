import { and, desc, eq } from "drizzle-orm";
import type { CommunitySubmissionDto, RoomCategory, SubmissionStatus } from "@medilo/shared";
import type { Database } from "../db/client";
import { communityPriceSubmissions, providers, services } from "../db/schema";

export async function insertCommunitySubmission(
  db: Database,
  values: {
    submittedByUserId: string;
    billAuditId: string | null;
    providerId: string;
    serviceId: string;
    city: string;
    roomCategory: RoomCategory | null;
    reportedTotalInr: number;
    outlierScoreMad: number | null;
    status: SubmissionStatus;
  },
): Promise<CommunitySubmissionDto> {
  const [row] = await db.insert(communityPriceSubmissions).values(values).returning();
  const hydrated = await findSubmissionById(db, row!.id);
  return hydrated!;
}

export async function findSubmissionById(
  db: Database,
  submissionId: string,
): Promise<CommunitySubmissionDto | null> {
  const [row] = await db
    .select({
      sub: communityPriceSubmissions,
      providerName: providers.name,
      serviceName: services.name,
    })
    .from(communityPriceSubmissions)
    .innerJoin(providers, eq(communityPriceSubmissions.providerId, providers.id))
    .innerJoin(services, eq(communityPriceSubmissions.serviceId, services.id))
    .where(eq(communityPriceSubmissions.id, submissionId))
    .limit(1);

  if (!row) return null;
  return {
    id: row.sub.id,
    providerId: row.sub.providerId,
    providerName: row.providerName,
    serviceId: row.sub.serviceId,
    serviceName: row.serviceName,
    city: row.sub.city,
    roomCategory: row.sub.roomCategory as RoomCategory | null,
    reportedTotalInr: row.sub.reportedTotalInr,
    outlierScoreMad: row.sub.outlierScoreMad,
    iqrOutlier: row.sub.status === "flagged_outlier",
    status: row.sub.status as SubmissionStatus,
    moderationNote: row.sub.moderationNote,
    reviewedByUserId: row.sub.reviewedByUserId,
    reviewedAt: row.sub.reviewedAt?.toISOString() ?? null,
    createdAt: row.sub.createdAt.toISOString(),
  };
}

export async function listSubmissions(
  db: Database,
  status?: SubmissionStatus,
): Promise<CommunitySubmissionDto[]> {
  const rows = await db
    .select({
      sub: communityPriceSubmissions,
      providerName: providers.name,
      serviceName: services.name,
    })
    .from(communityPriceSubmissions)
    .innerJoin(providers, eq(communityPriceSubmissions.providerId, providers.id))
    .innerJoin(services, eq(communityPriceSubmissions.serviceId, services.id))
    .where(status ? eq(communityPriceSubmissions.status, status) : undefined)
    .orderBy(desc(communityPriceSubmissions.createdAt))
    .limit(50);

  return rows.map((row) => ({
    id: row.sub.id,
    providerId: row.sub.providerId,
    providerName: row.providerName,
    serviceId: row.sub.serviceId,
    serviceName: row.serviceName,
    city: row.sub.city,
    roomCategory: row.sub.roomCategory as RoomCategory | null,
    reportedTotalInr: row.sub.reportedTotalInr,
    outlierScoreMad: row.sub.outlierScoreMad,
    iqrOutlier: row.sub.status === "flagged_outlier",
    status: row.sub.status as SubmissionStatus,
    moderationNote: row.sub.moderationNote,
    reviewedByUserId: row.sub.reviewedByUserId,
    reviewedAt: row.sub.reviewedAt?.toISOString() ?? null,
    createdAt: row.sub.createdAt.toISOString(),
  }));
}

export async function updateSubmissionModeration(
  db: Database,
  submissionId: string,
  values: {
    status: SubmissionStatus;
    moderationNote: string | null;
    reviewedByUserId: string;
  },
): Promise<CommunitySubmissionDto | null> {
  const [updated] = await db
    .update(communityPriceSubmissions)
    .set({
      status: values.status,
      moderationNote: values.moderationNote,
      reviewedByUserId: values.reviewedByUserId,
      reviewedAt: new Date(),
    })
    .where(eq(communityPriceSubmissions.id, submissionId))
    .returning();

  if (!updated) return null;
  return findSubmissionById(db, updated.id);
}
