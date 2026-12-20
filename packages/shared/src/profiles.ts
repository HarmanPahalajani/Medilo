import { z } from "zod";

export const PROFILE_RELATIONSHIPS = ["self", "parent", "spouse", "child", "sibling", "other"] as const;
export type ProfileRelationship = (typeof PROFILE_RELATIONSHIPS)[number];

export const PROFILE_SEX_OPTIONS = ["female", "male", "other", "prefer_not_to_say"] as const;
export type ProfileSex = (typeof PROFILE_SEX_OPTIONS)[number];

export const familyProfileCreateSchema = z.object({
  displayName: z.string().trim().min(2, "Enter a name").max(80),
  relationship: z.enum(PROFILE_RELATIONSHIPS).default("self"),
  ageYears: z.coerce.number().int().min(0).max(120).nullable().optional(),
  sex: z.enum(PROFILE_SEX_OPTIONS).default("prefer_not_to_say"),
  city: z.string().trim().max(60).nullable().optional(),
  state: z.string().trim().max(60).nullable().optional(),
  bloodGroup: z.string().trim().max(10).nullable().optional(),
  allergies: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
  chronicConditions: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
  emergencyContactName: z.string().trim().max(80).nullable().optional(),
  emergencyContactPhone: z.string().trim().max(24).nullable().optional(),
  isPrimary: z.boolean().default(false),
});

export const familyProfileUpdateSchema = familyProfileCreateSchema
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Provide at least one field to update");

export type FamilyProfileCreateInput = z.infer<typeof familyProfileCreateSchema>;
export type FamilyProfileUpdateInput = z.infer<typeof familyProfileUpdateSchema>;

export interface FamilyProfileDto {
  id: string;
  ownerUserId: string;
  displayName: string;
  relationship: ProfileRelationship;
  ageYears: number | null;
  sex: ProfileSex;
  city: string | null;
  state: string | null;
  bloodGroup: string | null;
  allergies: string[];
  chronicConditions: string[];
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  isPrimary: boolean;
  createdAt: string;
  updatedAt: string;
}
