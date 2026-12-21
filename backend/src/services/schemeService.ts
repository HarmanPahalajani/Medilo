import { asc } from "drizzle-orm";
import type {
  SchemeMatchItem,
  SchemeMatchRequest,
  SchemeMatchResponse,
  SchemeVerificationStatus,
} from "@medilo/shared";
import type { Database } from "../db/client";
import { schemeCatalog } from "../db/schema";

interface BuiltinSchemeDef {
  code: string;
  name: string;
  nameHi: string;
  authority: string;
  officialUrl: string;
  maxAnnualCoverInr: number | null;
  requiredDocuments: string[];
  verificationStatus: SchemeVerificationStatus;
}

const BUILTIN_SCHEMES: BuiltinSchemeDef[] = [
  {
    code: "PMJAY",
    name: "Ayushman Bharat — PM-JAY",
    nameHi: "आयुष्मान भारत — प्रधानमंत्री जन आरोग्य योजना",
    authority: "National Health Authority (NHA)",
    officialUrl: "https://beneficiary.nha.gov.in/",
    maxAnnualCoverInr: 500_000,
    requiredDocuments: ["Aadhaar card", "SECC / Ration card", "PM-JAY Ayushman card"],
    verificationStatus: "verified",
  },
  {
    code: "PMJAY_70_PLUS",
    name: "Ayushman Vaya Vandana (70+ Senior Cover)",
    nameHi: "आयुष्मान वय वंदना योजना (70+ वरिष्ठ नागरिक)",
    authority: "National Health Authority (NHA)",
    officialUrl: "https://beneficiary.nha.gov.in/",
    maxAnnualCoverInr: 500_000,
    requiredDocuments: ["Aadhaar card showing age 70+", "Vaya Vandana enrollment"],
    verificationStatus: "verified",
  },
  {
    code: "CGHS",
    name: "Central Government Health Scheme (CGHS)",
    nameHi: "केंद्र सरकार स्वास्थ्य योजना (CGHS)",
    authority: "Ministry of Health & Family Welfare",
    officialUrl: "https://cghs.gov.in/",
    maxAnnualCoverInr: null,
    requiredDocuments: ["CGHS beneficiary card", "Employee / Pensioner ID", "Referral slip (if needed)"],
    verificationStatus: "verified",
  },
  {
    code: "ESIC",
    name: "Employees' State Insurance Scheme (ESIC)",
    nameHi: "कर्मचारी राज्य बीमा योजना (ESIC)",
    authority: "Employees' State Insurance Corporation",
    officialUrl: "https://www.esic.gov.in/",
    maxAnnualCoverInr: null,
    requiredDocuments: ["ESIC e-Pehchan card", "Aadhaar card", "Employer IP number"],
    verificationStatus: "verified",
  },
  {
    code: "STATE_ASSURANCE",
    name: "State Health Assurance / Chiranjeevi-style Cover",
    nameHi: "राज्य स्वास्थ्य बीमा / मुख्यमंत्री स्वास्थ्य योजना",
    authority: "State Health Agency",
    officialUrl: "https://pmjay.gov.in/",
    maxAnnualCoverInr: 500_000,
    requiredDocuments: ["State resident proof", "Jan Aadhaar / Ration card", "Aadhaar card"],
    verificationStatus: "provisional",
  },
];

export async function ensureDefaultSchemes(db: Database): Promise<void> {
  const existing = await db.select({ code: schemeCatalog.code }).from(schemeCatalog).limit(1);
  if (existing.length > 0) return;

  await db
    .insert(schemeCatalog)
    .values(
      BUILTIN_SCHEMES.map((s) => ({
        code: s.code,
        name: s.name,
        nameHi: s.nameHi,
        authority: s.authority,
        officialUrl: s.officialUrl,
        maxAnnualCoverInr: s.maxAnnualCoverInr,
        rulesJson: { requiredDocuments: s.requiredDocuments },
        verificationStatus: s.verificationStatus,
      })),
    )
    .onConflictDoNothing();
}

export async function listSchemes(db: Database) {
  await ensureDefaultSchemes(db);
  return db.select().from(schemeCatalog).orderBy(asc(schemeCatalog.code));
}

export async function matchSchemes(
  db: Database,
  input: SchemeMatchRequest,
): Promise<SchemeMatchResponse> {
  const rows = await listSchemes(db);
  const nowIso = new Date().toISOString();
  const isSenior = input.isSeniorCitizen ?? input.ageYears >= 70;

  const matches: SchemeMatchItem[] = rows.map((row) => {
    const def = BUILTIN_SCHEMES.find((b) => b.code === row.code);
    const docs =
      ((row.rulesJson as { requiredDocuments?: string[] })?.requiredDocuments) ??
      def?.requiredDocuments ??
      [];

    let status: SchemeMatchItem["eligibilityStatus"] = "check_criteria";
    let score = 35;
    const reasons: string[] = [];

    if (row.code === "PMJAY") {
      if (input.isBplOrRationCardHolder || (input.annualHouseholdIncomeInr ?? 999_999) <= 250_000) {
        status = "likely_eligible";
        score = 88;
        reasons.push("BPL / Ration card or lower-income household indicator matches SECC/state criteria.");
      } else {
        status = "check_criteria";
        score = 45;
        reasons.push("Verify beneficiary status on beneficiary.nha.gov.in using Aadhaar or ration card.");
      }
    } else if (row.code === "PMJAY_70_PLUS") {
      if (isSenior || input.ageYears >= 70) {
        status = "likely_eligible";
        score = 94;
        reasons.push("Senior citizens aged 70+ are eligible regardless of income under Vaya Vandana.");
      } else {
        status = "unlikely";
        score = 10;
        reasons.push("Requires beneficiary age 70 years or above.");
      }
    } else if (row.code === "CGHS") {
      if (input.isCentralGovtEmployeeOrPensioner) {
        status = "likely_eligible";
        score = 92;
        reasons.push("Central government employees, pensioners, and eligible dependents qualify.");
      } else {
        status = "unlikely";
        score = 12;
        reasons.push("Limited to central government employees, pensioners, and dependents.");
      }
    } else if (row.code === "ESIC") {
      const wageOk = input.monthlyWageInr === undefined || input.monthlyWageInr <= 21_000;
      if (input.isEsiCoveredWorker && wageOk) {
        status = "likely_eligible";
        score = 90;
        reasons.push("Active ESIC-covered worker within wage ceiling (₹21,000/month).");
      } else if (input.isEsiCoveredWorker) {
        status = "check_criteria";
        score = 55;
        reasons.push("Confirm active ESIC IP status with your employer.");
      } else {
        status = "unlikely";
        score = 15;
        reasons.push("Requires formal-sector employment covered under ESIC.");
      }
    } else {
      status = "check_criteria";
      score = input.state ? 62 : 48;
      reasons.push(
        input.state
          ? `Check state-specific health assurance portal in ${input.state} for resident coverage.`
          : "Many states offer universal or low-premium resident health cover; verify on your state portal.",
      );
    }

    return {
      code: row.code,
      name: row.name,
      nameHi: row.nameHi,
      authority: row.authority,
      officialUrl: row.officialUrl,
      maxAnnualCoverInr: row.maxAnnualCoverInr,
      eligibilityStatus: status,
      matchScore: score,
      reasons,
      requiredDocuments: docs,
      verificationStatus: row.verificationStatus as SchemeVerificationStatus,
      lastVerifiedAt: row.lastVerifiedAt.toISOString(),
    };
  });

  matches.sort((a, b) => b.matchScore - a.matchScore);

  return {
    matches,
    disclaimer:
      "Rules-based indicative screening only. Always confirm final eligibility and empanelment on the official government portal or hospital Ayushman Mitra desk.",
    generatedAt: nowIso,
  };
}
