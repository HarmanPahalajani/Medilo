import { z } from "zod";

export const emergencySearchQuerySchema = z.object({
  city: z.string().trim().max(60).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
});

export type EmergencySearchQuery = z.infer<typeof emergencySearchQuerySchema>;

export interface EmergencyHelpline {
  label: string;
  labelHi: string;
  number: string;
  description: string;
}

export interface EmergencyFacility {
  id: string;
  slug: string;
  name: string;
  city: string;
  state: string;
  addressLine: string;
  phone: string;
  latitude: number;
  longitude: number;
  distanceKm: number | null;
  verified: boolean;
  openingHours: string | null;
}

export interface EmergencyResponse {
  helplines: EmergencyHelpline[];
  facilities: EmergencyFacility[];
  redFlagChecklist: string[];
  disclaimer: string;
  generatedAt: string;
}
