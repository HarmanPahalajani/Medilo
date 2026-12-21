import { and, eq, ilike } from "drizzle-orm";
import type {
  EmergencyFacility,
  EmergencyHelpline,
  EmergencyResponse,
  EmergencySearchQuery,
} from "@medilo/shared";
import type { Database } from "../db/client";
import { providers } from "../db/schema";
import { haversineKm } from "./providerRanker";

export const INDIAN_EMERGENCY_HELPLINES: EmergencyHelpline[] = [
  {
    label: "National Emergency (ERSS)",
    labelHi: "राष्ट्रीय आपातकालीन सेवा",
    number: "112",
    description: "Unified emergency response across India (police, fire, medical).",
  },
  {
    label: "Ambulance / Medical Emergency",
    labelHi: "एम्बुलेंस / चिकित्सा आपातकाल",
    number: "108",
    description: "Free 24x7 emergency ambulance dispatch in most Indian states.",
  },
  {
    label: "Maternal & Child Ambulance",
    labelHi: "मातृ एवं शिशु एम्बुलेंस",
    number: "102",
    description: "Free ambulance support for pregnant women and newborns.",
  },
  {
    label: "State Health Helpline",
    labelHi: "राज्य स्वास्थ्य हेल्पलाइन",
    number: "104",
    description: "24x7 medical advice & health grievance helpline in participating states.",
  },
];

export const EMERGENCY_RED_FLAGS: string[] = [
  "Chest pain, pressure, or pain spreading to arm/jaw/back",
  "Severe difficulty breathing or bluish lips",
  "Sudden face drooping, arm weakness, or slurred speech",
  "Uncontrolled bleeding, severe trauma, or loss of consciousness",
  "Seizures, severe allergic reaction (swelling of face/throat), or poisoning",
];

export async function getEmergencyGuidance(
  db: Database,
  query: EmergencySearchQuery,
): Promise<EmergencyResponse> {
  const conditions = [eq(providers.active, true), eq(providers.type, "hospital")];
  if (query.city) {
    conditions.push(ilike(providers.city, `%${query.city}%`));
  }

  const rows = await db
    .select({
      id: providers.id,
      slug: providers.slug,
      name: providers.name,
      city: providers.city,
      state: providers.state,
      addressLine: providers.addressLine,
      phone: providers.phone,
      latitude: providers.latitude,
      longitude: providers.longitude,
      verified: providers.verified,
      openingHours: providers.openingHours,
    })
    .from(providers)
    .where(and(...conditions))
    .limit(20);

  const facilities: EmergencyFacility[] = rows
    .map((r) => ({
      ...r,
      distanceKm:
        query.lat !== undefined && query.lng !== undefined
          ? haversineKm(query.lat, query.lng, r.latitude, r.longitude)
          : null,
    }))
    .sort((a, b) => {
      if (a.distanceKm !== null && b.distanceKm !== null) return a.distanceKm - b.distanceKm;
      return Number(b.verified) - Number(a.verified);
    })
    .slice(0, 8);

  return {
    helplines: INDIAN_EMERGENCY_HELPLINES,
    facilities,
    redFlagChecklist: EMERGENCY_RED_FLAGS,
    disclaimer:
      "In a life-threatening emergency, call 112 or 108 immediately or go to the nearest emergency department. Medilo does not provide medical triage or dispatch.",
    generatedAt: new Date().toISOString(),
  };
}
