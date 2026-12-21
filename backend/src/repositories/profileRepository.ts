import { and, asc, desc, eq } from "drizzle-orm";
import type {
  FamilyProfileCreateInput,
  FamilyProfileDto,
  FamilyProfileUpdateInput,
} from "@medilo/shared";
import type { Database } from "../db/client";
import { familyProfiles } from "../db/schema";

function mapProfileRow(row: typeof familyProfiles.$inferSelect): FamilyProfileDto {
  return {
    id: row.id,
    ownerUserId: row.ownerUserId,
    displayName: row.displayName,
    relationship: row.relationship as FamilyProfileDto["relationship"],
    ageYears: row.ageYears,
    sex: row.sex as FamilyProfileDto["sex"],
    city: row.city,
    state: row.state,
    bloodGroup: row.bloodGroup,
    allergies: row.allergies ?? [],
    chronicConditions: row.chronicConditions ?? [],
    emergencyContactName: row.emergencyContactName,
    emergencyContactPhone: row.emergencyContactPhone,
    isPrimary: row.isPrimary,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function findProfilesByOwner(
  db: Database,
  ownerUserId: string,
): Promise<FamilyProfileDto[]> {
  const rows = await db
    .select()
    .from(familyProfiles)
    .where(eq(familyProfiles.ownerUserId, ownerUserId))
    .orderBy(desc(familyProfiles.isPrimary), asc(familyProfiles.createdAt));
  return rows.map(mapProfileRow);
}

export async function findProfileByIdAndOwner(
  db: Database,
  ownerUserId: string,
  profileId: string,
): Promise<FamilyProfileDto | null> {
  const [row] = await db
    .select()
    .from(familyProfiles)
    .where(and(eq(familyProfiles.id, profileId), eq(familyProfiles.ownerUserId, ownerUserId)))
    .limit(1);
  return row ? mapProfileRow(row) : null;
}

export async function insertProfile(
  db: Database,
  ownerUserId: string,
  input: FamilyProfileCreateInput,
): Promise<FamilyProfileDto> {
  if (input.isPrimary) {
    await db
      .update(familyProfiles)
      .set({ isPrimary: false, updatedAt: new Date() })
      .where(eq(familyProfiles.ownerUserId, ownerUserId));
  }

  const [row] = await db
    .insert(familyProfiles)
    .values({
      ownerUserId,
      displayName: input.displayName,
      relationship: input.relationship,
      ageYears: input.ageYears ?? null,
      sex: input.sex,
      city: input.city ?? null,
      state: input.state ?? null,
      bloodGroup: input.bloodGroup ?? null,
      allergies: input.allergies,
      chronicConditions: input.chronicConditions,
      emergencyContactName: input.emergencyContactName ?? null,
      emergencyContactPhone: input.emergencyContactPhone ?? null,
      isPrimary: input.isPrimary,
    })
    .returning();

  return mapProfileRow(row!);
}

export async function updateProfileRecord(
  db: Database,
  ownerUserId: string,
  profileId: string,
  input: FamilyProfileUpdateInput,
): Promise<FamilyProfileDto | null> {
  if (input.isPrimary) {
    await db
      .update(familyProfiles)
      .set({ isPrimary: false, updatedAt: new Date() })
      .where(eq(familyProfiles.ownerUserId, ownerUserId));
  }

  const [row] = await db
    .update(familyProfiles)
    .set({
      ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
      ...(input.relationship !== undefined ? { relationship: input.relationship } : {}),
      ...(input.ageYears !== undefined ? { ageYears: input.ageYears } : {}),
      ...(input.sex !== undefined ? { sex: input.sex } : {}),
      ...(input.city !== undefined ? { city: input.city } : {}),
      ...(input.state !== undefined ? { state: input.state } : {}),
      ...(input.bloodGroup !== undefined ? { bloodGroup: input.bloodGroup } : {}),
      ...(input.allergies !== undefined ? { allergies: input.allergies } : {}),
      ...(input.chronicConditions !== undefined ? { chronicConditions: input.chronicConditions } : {}),
      ...(input.emergencyContactName !== undefined
        ? { emergencyContactName: input.emergencyContactName }
        : {}),
      ...(input.emergencyContactPhone !== undefined
        ? { emergencyContactPhone: input.emergencyContactPhone }
        : {}),
      ...(input.isPrimary !== undefined ? { isPrimary: input.isPrimary } : {}),
      updatedAt: new Date(),
    })
    .where(and(eq(familyProfiles.id, profileId), eq(familyProfiles.ownerUserId, ownerUserId)))
    .returning();

  return row ? mapProfileRow(row) : null;
}

export async function deleteProfileRecord(
  db: Database,
  ownerUserId: string,
  profileId: string,
): Promise<boolean> {
  const rows = await db
    .delete(familyProfiles)
    .where(and(eq(familyProfiles.id, profileId), eq(familyProfiles.ownerUserId, ownerUserId)))
    .returning({ id: familyProfiles.id });
  return rows.length > 0;
}
