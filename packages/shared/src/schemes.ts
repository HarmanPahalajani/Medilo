import { z } from "zod";

export const SCHEME_VERIFICATION_STATUSES = ["verified", "provisional", "needs_review"] as const;
export type SchemeVerificationStatus = (typeof SCHEME_VERIFICATION_STATUSES)[number];

export const schemeMatchRequestSchema = z.object({
  ageYears: z.coerce.number().int().min(0).max(120).default(35),
  annualHouseholdIncomeInr: z.coerce.number().int().min(0).max(50_000_000).optional(),
  state: z.string().trim().max(60).optional(),
  isSeniorCitizen: z.boolean().optional(),
  isBplOrRationCardHolder: z.boolean().default(false),
  isCentralGovtEmployeeOrPensioner: z.boolean().default(false),
  isEsiCoveredWorker: z.boolean().default(false),
  monthlyWageInr: z.coerce.number().int().min(0).max(5_000_000).optional(),
  serviceCategory: z.string().trim().max(40).optional(),
});

export type SchemeMatchRequest = z.infer<typeof schemeMatchRequestSchema>;

export interface SchemeMatchItem {
  code: string;
  name: string;
  nameHi: string;
  authority: string;
  officialUrl: string;
  maxAnnualCoverInr: number | null;
  eligibilityStatus: "likely_eligible" | "check_criteria" | "unlikely";
  matchScore: number;
  reasons: string[];
  requiredDocuments: string[];
  verificationStatus: SchemeVerificationStatus;
  lastVerifiedAt: string;
}

export interface SchemeMatchResponse {
  matches: SchemeMatchItem[];
  disclaimer: string;
  generatedAt: string;
}
