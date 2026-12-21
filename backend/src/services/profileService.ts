import { eq } from "drizzle-orm";
import {
  DEFAULT_PRE_VISIT_ITEMS,
  type FamilyProfileCreateInput,
  type FamilyProfileDto,
  type FamilyProfileUpdateInput,
  type PreVisitKitItem,
  type PreVisitKitQuery,
  type PreVisitKitResponse,
} from "@medilo/shared";
import type { Database } from "../db/client";
import { providers, services } from "../db/schema";
import { notFound } from "../lib/errors";
import {
  deleteProfileRecord,
  findProfileByIdAndOwner,
  findProfilesByOwner,
  insertProfile,
  updateProfileRecord,
} from "../repositories/profileRepository";

export async function listProfiles(db: Database, userId: string): Promise<FamilyProfileDto[]> {
  return findProfilesByOwner(db, userId);
}

export async function getProfile(
  db: Database,
  userId: string,
  profileId: string,
): Promise<FamilyProfileDto> {
  const profile = await findProfileByIdAndOwner(db, userId, profileId);
  if (!profile) throw notFound("Family profile not found.");
  return profile;
}

export async function createProfile(
  db: Database,
  userId: string,
  input: FamilyProfileCreateInput,
): Promise<FamilyProfileDto> {
  return insertProfile(db, userId, input);
}

export async function updateProfile(
  db: Database,
  userId: string,
  profileId: string,
  input: FamilyProfileUpdateInput,
): Promise<FamilyProfileDto> {
  const updated = await updateProfileRecord(db, userId, profileId, input);
  if (!updated) throw notFound("Family profile not found.");
  return updated;
}

export async function deleteProfile(
  db: Database,
  userId: string,
  profileId: string,
): Promise<void> {
  const deleted = await deleteProfileRecord(db, userId, profileId);
  if (!deleted) throw notFound("Family profile not found.");
}

export async function buildPreVisitKit(
  db: Database,
  query: PreVisitKitQuery,
): Promise<PreVisitKitResponse> {
  let serviceName = "General healthcare visit";
  let serviceCategory: string | null = null;
  let providerName: string | null = null;

  if (query.serviceId) {
    const [svc] = await db
      .select({ name: services.name, category: services.category })
      .from(services)
      .where(eq(services.id, query.serviceId))
      .limit(1);
    if (svc) {
      serviceName = svc.name;
      serviceCategory = svc.category;
    }
  }

  if (query.providerId) {
    const [prov] = await db
      .select({ name: providers.name })
      .from(providers)
      .where(eq(providers.id, query.providerId))
      .limit(1);
    if (prov) providerName = prov.name;
  }

  const items: PreVisitKitItem[] = [...DEFAULT_PRE_VISIT_ITEMS];
  if (serviceCategory === "diagnostic") {
    items.push({
      id: "fasting-check",
      category: "clinical_prep",
      labelEn: "Confirm with the lab whether fasting (8–12 hours) or full bladder is needed before arrival",
      labelHi: "जांच केंद्र से पहले ही पूछ लें कि खाली पेट (8–12 घंटे) या किसी विशेष तैयारी की आवश्यकता है या नहीं",
      required: true,
    });
  } else if (serviceCategory === "procedure") {
    items.push({
      id: "consent-escort",
      category: "clinical_prep",
      labelEn: "Arrange an adult family escort and ask about expected discharge time & post-procedure transport",
      labelHi: "साथ में एक वयस्क परिजन की व्यवस्था करें और डिस्चार्ज समय व वापसी यात्रा की जानकारी लें",
      required: true,
    });
  }

  return {
    serviceName,
    providerName,
    items,
    disclaimer:
      query.language === "hi"
        ? "यह केवल विज़िट तैयारी की सामान्य सूची है; चिकित्सीय सलाह के लिए अपने डॉक्टर के निर्देशों का पालन करें।"
        : "General visit-preparation checklist only; always follow your treating clinician's specific instructions.",
  };
}
