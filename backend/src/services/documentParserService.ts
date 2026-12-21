import { eq } from "drizzle-orm";
import type {
  BillAuditDto,
  BillAuditManualInput,
  BillLineItem,
  ReportSummaryCreateInput,
  ReportSummaryDto,
} from "@medilo/shared";
import type { AppConfig } from "../config/env";
import type { Database } from "../db/client";
import { pricingRecords } from "../db/schema";
import {
  findBillAuditsByUser,
  findReportSummariesByUser,
  insertBillAudit,
  insertReportSummary,
} from "../repositories/documentRepository";
import { detectEmergency } from "./navigationGuide";

export function scrubPii(text: string): string {
  return text
    .replace(/\b\d{4}\s?\d{4}\s?\d{4}\b/g, "[AADHAAR_REDACTED]")
    .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/g, "[PAN_REDACTED]")
    .replace(/(?:\+91[\s-]?)?[6-9]\d{9}\b/g, "[PHONE_REDACTED]")
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[EMAIL_REDACTED]");
}

function classifyItemCategory(desc: string): BillLineItem["category"] {
  const lower = desc.toLowerCase();
  if (/consult|opd|doctor|visit/.test(lower)) return "consultation";
  if (/lab|cbc|x-ray|xray|mri|ct|scan|blood|test|ecg/.test(lower)) return "diagnostics";
  if (/surgery|procedure|ot|theatre|implant|stent|lens/.test(lower)) return "procedure";
  if (/med|pharma|tablet|injection|syrup/.test(lower)) return "medicine";
  if (/room|ward|bed|icu|nursing/.test(lower)) return "room";
  if (/glove|syringe|consumable|kit|cotton/.test(lower)) return "consumables";
  return "other";
}

export function parseBillLinesFromText(rawText: string): Array<{
  description: string;
  category: BillLineItem["category"];
  billedAmountInr: number;
}> {
  const cleaned = scrubPii(rawText);
  const lines = cleaned.split(/\r?\n/);
  const parsed: Array<{
    description: string;
    category: BillLineItem["category"];
    billedAmountInr: number;
  }> = [];

  for (const line of lines) {
    const match = line.match(/^(.{3,90}?)\s+(?:rs\.?|inr|₹)?\s*([\d,]{2,9})(?:\.\d{1,2})?\s*$/i);
    if (!match) continue;
    const description = match[1]!.replace(/[-:]+$/, "").trim();
    const amount = Number(match[2]!.replace(/,/g, ""));
    if (!description || !Number.isFinite(amount) || amount <= 0) continue;
    if (/^(total|grand total|net payable|subtotal)\b/i.test(description)) continue;
    parsed.push({
      description,
      category: classifyItemCategory(description),
      billedAmountInr: Math.round(amount),
    });
  }
  return parsed.slice(0, 60);
}

export async function auditHospitalBill(
  db: Database,
  userId: string,
  input: BillAuditManualInput,
): Promise<BillAuditDto> {
  let fairMin: number | null = null;
  let fairMax: number | null = null;

  if (input.serviceId) {
    const rows = await db
      .select({ minPrice: pricingRecords.minPrice, maxPrice: pricingRecords.maxPrice })
      .from(pricingRecords)
      .where(eq(pricingRecords.serviceId, input.serviceId));
    if (rows.length > 0) {
      fairMin = Math.min(...rows.map((r) => r.minPrice));
      fairMax = Math.max(...rows.map((r) => r.maxPrice));
    }
  }

  const rawItems =
    input.items && input.items.length > 0
      ? input.items
      : input.rawText
        ? parseBillLinesFromText(input.rawText)
        : [];

  const extractedItems: BillLineItem[] = rawItems.map((item) => {
    const bMin = fairMin !== null ? Math.round(fairMin * 0.2) : null;
    const bMax = fairMax !== null ? Math.round(fairMax * 0.6) : null;
    const varianceFlag: BillLineItem["varianceFlag"] =
      bMax === null ? "no_benchmark" : item.billedAmountInr > bMax ? "above_range" : "within_range";

    return {
      description: scrubPii(item.description),
      category: item.category,
      billedAmountInr: item.billedAmountInr,
      benchmarkMinInr: bMin,
      benchmarkMaxInr: bMax,
      varianceFlag,
    };
  });

  return insertBillAudit(db, {
    userId,
    serviceId: input.serviceId ?? null,
    providerNameRaw: input.providerNameRaw ? scrubPii(input.providerNameRaw) : null,
    city: input.city ?? null,
    totalBilledInr: input.totalBilledInr,
    estimatedFairMinInr: fairMin,
    estimatedFairMaxInr: fairMax,
    extractedItems,
    ocrConfidence: input.items && input.items.length > 0 ? 1 : 0.82,
    extractionMethod: input.items && input.items.length > 0 ? "manual" : "pdf_text",
    consentToAnonymizedShare: input.consentToAnonymizedShare,
  });
}

export async function listUserBillAudits(db: Database, userId: string): Promise<BillAuditDto[]> {
  return findBillAuditsByUser(db, userId);
}

const REPORT_RED_FLAG_REGEX =
  /\b(critical|panic|urgent|emergency|malignant|blast|troponin\s*high|severe\s*anemia|hb\s*[2-6]\.\d|sepsis|acute\s*ischemia)\b/i;

export async function summarizeMedicalReport(
  db: Database,
  _config: AppConfig,
  userId: string,
  input: ReportSummaryCreateInput,
): Promise<ReportSummaryDto> {
  const scrubbed = scrubPii(input.rawText);
  const redFlagsDetected =
    detectEmergency(scrubbed) || REPORT_RED_FLAG_REGEX.test(scrubbed);

  const lines = scrubbed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 4)
    .slice(0, 6);

  const hi = input.language === "hi";
  const keyFindings =
    lines.length > 0
      ? lines.map((l) => (l.length > 140 ? `${l.slice(0, 137)}...` : l))
      : [hi ? "डॉक्टर की समीक्षा के लिए रिपोर्ट पाठ दर्ज किया गया।" : "Report text recorded for clinician review."];

  const questionsForDoctor = hi
    ? [
        "इस रिपोर्ट में कौन-से मान मेरी उम्र के अनुसार सामान्य सीमा से बाहर हैं?",
        "क्या किसी निष्कर्ष के लिए दोबारा जांच, दवा में बदलाव या विशेषज्ञ सलाह की जरूरत है?",
        "अगली तय विज़िट से पहले किन लक्षणों के दिखने पर तुरंत डॉक्टर से मिलना चाहिए?",
      ]
    : [
        "Which values in this report are outside the lab's reference range for my age?",
        "Do any findings require repeat testing, medicine changes, or specialist follow-up?",
        "What symptoms should prompt an earlier review before the next scheduled visit?",
      ];

  const plainSummaryEn = redFlagsDetected
    ? `Red-flag terms were detected in this ${input.reportType.replace("_", " ")}. Please seek prompt medical review (call 112/108 if acute symptoms are present). Key lines extracted: ${keyFindings.length}.`
    : `Structured ${input.reportType.replace("_", " ")} summary prepared (${keyFindings.length} key lines). Share this alongside your original report during your doctor visit.`;

  const plainSummaryHi = redFlagsDetected
    ? `इस रिपोर्ट में तत्काल ध्यान देने योग्य संकेत मिले हैं। कृपया शीघ्र डॉक्टर से मिलें (आपात स्थिति में 112/108 पर कॉल करें)।`
    : `आपकी रिपोर्ट का सरल सारांश (${keyFindings.length} मुख्य बिंदु) तैयार है। कृपया मूल रिपोर्ट के साथ डॉक्टर को दिखाएं।`;

  return insertReportSummary(db, {
    userId,
    profileId: input.profileId ?? null,
    reportType: input.reportType,
    plainSummaryEn,
    plainSummaryHi,
    keyFindings,
    questionsForDoctor,
    redFlagsDetected,
    generationMode: "deterministic",
  });
}

export async function listUserReportSummaries(
  db: Database,
  userId: string,
): Promise<ReportSummaryDto[]> {
  return findReportSummariesByUser(db, userId);
}
