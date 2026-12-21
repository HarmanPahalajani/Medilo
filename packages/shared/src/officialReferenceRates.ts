export type OfficialCityTierCode = "tier_1" | "tier_2" | "tier_3" | "UNVERIFIED";

export interface OfficialSourceMeta {
  id: "pmjay_hbp_2022" | "cghs_2025";
  name: string;
  url: string;
  mirrorUrl?: string;
  retrievedAt: string;
}

export interface OfficialCityTierEntry {
  city: string;
  tier: Exclude<OfficialCityTierCode, "UNVERIFIED">;
  cghsClass: "X" | "Y" | "Z";
  tierLabel: string;
  sourceName: string;
  sourceUrl: string;
  classificationRef: string;
  pageRef: number;
  retrievedAt: string;
}

export interface PmjayProcedureRef {
  procedureCode: string;
  procedureName: string;
  tier1RateInr: number | null;
  tier2RateInr: number | null;
  tier3RateInr: number | null;
  implantNote: string | null;
  sourceName: string;
  sourceUrl: string;
  retrievedAt: string;
}

export interface CghsTierRates {
  nabhInr: number | null;
  nonNabhInr: number | null;
}

export interface CghsProcedureRef {
  procedureCode: string;
  procedureName: string;
  wardRule: "uniform" | "semi_private_base";
  tier1: CghsTierRates;
  tier2: CghsTierRates;
  tier3: CghsTierRates;
  sourceName: string;
  sourceUrl: string;
  retrievedAt: string;
}

export type ReferenceVerificationStatus = "verified" | "partial_verified" | "UNVERIFIED";

export interface OfficialServiceReference {
  serviceSlug: string;
  serviceName: string;
  verificationStatus: ReferenceVerificationStatus;
  pmjay: PmjayProcedureRef | null;
  cghs: CghsProcedureRef | null;
  notes: string | null;
}

export const OFFICIAL_REFERENCE_RETRIEVED_AT = "2026-12-21" as const;

export const PMJAY_HBP_2022_SOURCE: OfficialSourceMeta = {
  id: "pmjay_hbp_2022",
  name: "AB PM-JAY Health Benefit Package (HBP) 2022",
  url: "https://cdnbbsr.s3waas.gov.in/s3169779d3852b32ce8b1a1724dbf5217d/uploads/2024/06/20240619792610196.pdf",
  mirrorUrl: "https://www.sachis.in/assets/HBP-2022.pdf",
  retrievedAt: OFFICIAL_REFERENCE_RETRIEVED_AT,
};

export const CGHS_2025_SOURCE: OfficialSourceMeta = {
  id: "cghs_2025",
  name: "CGHS Revised Rate List (OM F.No. 5-16/CGHS(HQ)/HEC/2024, eff. 13 Oct 2025)",
  url: "https://www.csir.res.in/sites/default/files/2025-10/cghs_rates.pdf",
  retrievedAt: OFFICIAL_REFERENCE_RETRIEVED_AT,
};

export const PUBLIC_REFERENCE_LABEL = "Public reference (PM-JAY HBP 2022 / CGHS 2025)" as const;
export const ASSUMED_PRIVATE_MARKET_MULTIPLIER = 2.2 as const;
export const ASSUMED_PRIVATE_MIN_MULTIPLIER = 1.75 as const;
export const ASSUMED_PRIVATE_MAX_MULTIPLIER = 2.65 as const;
export const ASSUMED_PRIVATE_ESTIMATE_LABEL =
  `Indicative private estimate (assumed multiplier ${ASSUMED_PRIVATE_MARKET_MULTIPLIER}x, synthetic)` as const;
export const SYNTHETIC_SAMPLE_QUOTE_LABEL = "Synthetic sample quote" as const;

const CGHS_CITY_CLASSIFICATION_REF = "O.M. No. 2/5/2017-E.II(B) dated 07.07.2017 (cited in CGHS Oct 2025 OM)";

function tier1City(city: string): OfficialCityTierEntry {
  return {
    city,
    tier: "tier_1",
    cghsClass: "X",
    tierLabel: "Tier I (X City)",
    sourceName: CGHS_2025_SOURCE.name,
    sourceUrl: CGHS_2025_SOURCE.url,
    classificationRef: CGHS_CITY_CLASSIFICATION_REF,
    pageRef: 5,
    retrievedAt: OFFICIAL_REFERENCE_RETRIEVED_AT,
  };
}

function tier2City(city: string): OfficialCityTierEntry {
  return {
    city,
    tier: "tier_2",
    cghsClass: "Y",
    tierLabel: "Tier II (Y City)",
    sourceName: CGHS_2025_SOURCE.name,
    sourceUrl: CGHS_2025_SOURCE.url,
    classificationRef: CGHS_CITY_CLASSIFICATION_REF,
    pageRef: 110,
    retrievedAt: OFFICIAL_REFERENCE_RETRIEVED_AT,
  };
}

// Verified directly against CGHS Oct 2025 PDF:
// - Part A (p. 5): Delhi, Mumbai, Bengaluru, Chennai, Hyderabad, Kolkata, Pune, Ahmedabad -> X (Tier I)
// - Part B (p. 110): Includes Bhopal, Coimbatore, Indore, Jaipur, Lucknow, Nagpur, Patna, Surat -> Y (Tier II)
export const OFFICIAL_CITY_TIERS: Record<string, OfficialCityTierEntry> = {
  bhopal: tier2City("Bhopal"),
  coimbatore: tier2City("Coimbatore"),
  indore: tier2City("Indore"),
  jaipur: tier2City("Jaipur"),
  lucknow: tier2City("Lucknow"),
  nagpur: tier2City("Nagpur"),
  patna: tier2City("Patna"),
  surat: tier2City("Surat"),
  ahmedabad: tier1City("Ahmedabad"),
  bengaluru: tier1City("Bengaluru"),
  chennai: tier1City("Chennai"),
  delhi: tier1City("Delhi"),
  hyderabad: tier1City("Hyderabad"),
  kolkata: tier1City("Kolkata"),
  mumbai: tier1City("Mumbai"),
  pune: tier1City("Pune"),
};

export interface ResolvedCityTier {
  city: string;
  tier: OfficialCityTierCode;
  cghsClass: "X" | "Y" | "Z" | "UNVERIFIED";
  tierLabel: string;
  classificationRef: string;
  sourceName: string;
  sourceUrl: string;
  pageRef: number | null;
  retrievedAt: string;
}

export function resolveOfficialCityTier(city: string): ResolvedCityTier {
  const normalized = city.trim().toLowerCase();
  const entry = OFFICIAL_CITY_TIERS[normalized];
  if (entry) {
    return {
      city: entry.city,
      tier: entry.tier,
      cghsClass: entry.cghsClass,
      tierLabel: entry.tierLabel,
      classificationRef: entry.classificationRef,
      sourceName: entry.sourceName,
      sourceUrl: entry.sourceUrl,
      pageRef: entry.pageRef,
      retrievedAt: entry.retrievedAt,
    };
  }
  return {
    city: city.trim(),
    tier: "UNVERIFIED",
    cghsClass: "UNVERIFIED",
    tierLabel: "UNVERIFIED (city tier not confirmed in opened official list)",
    classificationRef: CGHS_CITY_CLASSIFICATION_REF,
    sourceName: CGHS_2025_SOURCE.name,
    sourceUrl: CGHS_2025_SOURCE.url,
    pageRef: null,
    retrievedAt: OFFICIAL_REFERENCE_RETRIEVED_AT,
  };
}

function pmjayRow(
  procedureCode: string,
  procedureName: string,
  tier1RateInr: number | null,
  tier2RateInr: number | null,
  tier3RateInr: number | null,
  implantNote: string | null = null,
  sourceUrl: string = PMJAY_HBP_2022_SOURCE.url,
): PmjayProcedureRef {
  return {
    procedureCode,
    procedureName,
    tier1RateInr,
    tier2RateInr,
    tier3RateInr,
    implantNote,
    sourceName: PMJAY_HBP_2022_SOURCE.name,
    sourceUrl,
    retrievedAt: OFFICIAL_REFERENCE_RETRIEVED_AT,
  };
}

function cghsRow(
  procedureCode: string,
  procedureName: string,
  wardRule: "uniform" | "semi_private_base",
  tier1: [nonNabh: number, nabh: number],
  tier2: [nonNabh: number, nabh: number],
  tier3: [nonNabh: number, nabh: number],
): CghsProcedureRef {
  return {
    procedureCode,
    procedureName,
    wardRule,
    tier1: { nonNabhInr: tier1[0], nabhInr: tier1[1] },
    tier2: { nonNabhInr: tier2[0], nabhInr: tier2[1] },
    tier3: { nonNabhInr: tier3[0], nabhInr: tier3[1] },
    sourceName: CGHS_2025_SOURCE.name,
    sourceUrl: CGHS_2025_SOURCE.url,
    retrievedAt: OFFICIAL_REFERENCE_RETRIEVED_AT,
  };
}

// 25 verified core services (+ explicit UNVERIFIED row for medicines-essentials).
// Every rate below is read verbatim from:
// 1. https://www.csir.res.in/sites/default/files/2025-10/cghs_rates.pdf (Pages 6-332)
// 2. https://cdnbbsr.s3waas.gov.in/.../20240619792610196.pdf & https://www.sachis.in/assets/HBP-2022.pdf
export const OFFICIAL_REFERENCE_RATES: Record<string, OfficialServiceReference> = {
  "general-consultation": {
    serviceSlug: "general-consultation",
    serviceName: "General physician consultation",
    verificationStatus: "verified",
    pmjay: null,
    cghs: cghsRow("CN001", "Consultation OPD", "uniform", [350, 350], [350, 350], [350, 350]),
    notes: "PM-JAY HBP 2022 covers inpatient packages only; standalone OPD rate marked UNVERIFIED.",
  },
  "specialist-consultation": {
    serviceSlug: "specialist-consultation",
    serviceName: "Specialist consultation",
    verificationStatus: "verified",
    pmjay: null,
    cghs: cghsRow(
      "CN003",
      "Consultation OPD - Super speciality/Psychiatry",
      "uniform",
      [700, 700],
      [700, 700],
      [700, 700],
    ),
    notes: "PM-JAY HBP 2022 covers inpatient packages only; standalone OPD specialist rate marked UNVERIFIED.",
  },
  cbc: {
    serviceSlug: "cbc",
    serviceName: "Complete blood count (CBC)",
    verificationStatus: "verified",
    pmjay: null,
    cghs: cghsRow(
      "LB012",
      "Complete Haemogram/CBC, Hb, RBC Count and Indices, TLC, DLC, Platelet",
      "uniform",
      [255, 300],
      [230, 270],
      [204, 240],
    ),
    notes: "Outpatient laboratory test priced via CGHS Oct 2025; standalone OPD diagnostic marked UNVERIFIED in HBP 2022.",
  },
  "chest-xray": {
    serviceSlug: "chest-xray",
    serviceName: "Chest X-ray",
    verificationStatus: "verified",
    pmjay: null,
    cghs: cghsRow(
      "RI034",
      "X Ray Chest PA /AP/ Oblique view (one film)",
      "uniform",
      [196, 230],
      [176, 207],
      [156, 184],
    ),
    notes: "Radiological investigation priced via CGHS Oct 2025; standalone OPD diagnostic marked UNVERIFIED in HBP 2022.",
  },
  "mri-brain": {
    serviceSlug: "mri-brain",
    serviceName: "MRI brain",
    verificationStatus: "verified",
    pmjay: null,
    cghs: cghsRow(
      "RI089",
      "MRI Head / Brain - Without Contrast",
      "uniform",
      [2338, 2750],
      [2104, 2475],
      [1870, 2200],
    ),
    notes: "CGHS RI090 (With Contrast) is higher (Tier II: INR 3,825 Non-NABH / INR 4,500 NABH). Adult outpatient MRI marked UNVERIFIED in HBP 2022.",
  },
  "ct-abdomen": {
    serviceSlug: "ct-abdomen",
    serviceName: "CT abdomen",
    verificationStatus: "verified",
    pmjay: null,
    cghs: cghsRow(
      "RI070",
      "CT Scan Whole Abdomen With Contrast",
      "uniform",
      [4399, 5175],
      [3959, 4658],
      [3519, 4140],
    ),
    notes: "CGHS RI069 (Without Contrast) is INR 2,639 / INR 3,105 in Tier II. Adult outpatient CT marked UNVERIFIED in HBP 2022.",
  },
  ecg: {
    serviceSlug: "ecg",
    serviceName: "ECG",
    verificationStatus: "verified",
    pmjay: null,
    cghs: cghsRow("CI001", "Electrocardiogram (ECG)", "uniform", [149, 175], [134, 158], [119, 140]),
    notes: "Cardiology investigation priced via CGHS Oct 2025; standalone OPD ECG marked UNVERIFIED in HBP 2022.",
  },
  echocardiography: {
    serviceSlug: "echocardiography",
    serviceName: "Echocardiography",
    verificationStatus: "verified",
    pmjay: null,
    cghs: cghsRow("RI001", "2D echocardiography", "uniform", [1254, 1475], [1128, 1328], [1003, 1180]),
    notes: "2D echocardiography priced via CGHS Oct 2025; standalone OPD echo marked UNVERIFIED in HBP 2022.",
  },
  "obstetric-ultrasound": {
    serviceSlug: "obstetric-ultrasound",
    serviceName: "Obstetric ultrasound",
    verificationStatus: "verified",
    pmjay: null,
    cghs: cghsRow(
      "RI016",
      "1st trimester scan-dating scan/NT scan/Early pregnancy scan",
      "uniform",
      [595, 700],
      [536, 630],
      [476, 560],
    ),
    notes: "CGHS RI019 (Anomaly scan) is higher (Tier II: INR 1,530 Non-NABH / INR 1,800 NABH). Outpatient scan marked UNVERIFIED in HBP 2022.",
  },
  "eye-biometry": {
    serviceSlug: "eye-biometry",
    serviceName: "Eye biometry",
    verificationStatus: "verified",
    pmjay: null,
    cghs: cghsRow(
      "OI009",
      "Ultrasound A- Scan/optical biometry[lenstar, IOL master] - Both Eyes",
      "uniform",
      [850, 1000],
      [765, 900],
      [680, 800],
    ),
    notes: "Ophthalmology investigation priced via CGHS Oct 2025; pre-op outpatient scan marked UNVERIFIED in HBP 2022.",
  },
  "cataract-surgery": {
    serviceSlug: "cataract-surgery",
    serviceName: "Cataract surgery",
    verificationStatus: "verified",
    pmjay: pmjayRow(
      "SE020A",
      "Phaco emulsification with foldable hydrophobic acrylic IOL",
      5700,
      5300,
      4500,
      "Foldable hydrophobic acrylic IOL mapped at INR 3,000 in HBP 2022.",
    ),
    cghs: cghsRow(
      "OP100",
      "Phaco with foldable IOL (silicone and acrylic)/PMMA IOL / MICS surgery excluding the cost of IOL per eye",
      "uniform",
      [14450, 17000],
      [13005, 15300],
      [11560, 13600],
    ),
    notes: "CGHS OP100 explicitly excludes cost of intraocular lens (IOL); HBP 2022 SE020A maps standard foldable IOL separately at INR 3,000.",
  },
  "normal-delivery": {
    serviceSlug: "normal-delivery",
    serviceName: "Normal delivery",
    verificationStatus: "verified",
    pmjay: pmjayRow("SO074A", "Normal vaginal delivery", 10000, 8800, 8000),
    cghs: cghsRow(
      "OG002",
      "Normal delivery with or without Episiotomy & P. repair/ forceps delivery /Vacuum delivery/assisted breech delivery including Routine New Born Care",
      "semi_private_base",
      [29750, 35000],
      [26775, 31500],
      [23800, 28000],
    ),
    notes: "CGHS OG002 base rates apply to Semi-Private Ward (-5% General Ward, +5% Private Ward per OM p. 5).",
  },
  "caesarean-delivery": {
    serviceSlug: "caesarean-delivery",
    serviceName: "Caesarean delivery",
    verificationStatus: "verified",
    pmjay: pmjayRow("SO057A", "Caesarean Delivery", 15000, 14100, 12000),
    cghs: cghsRow(
      "OG004",
      "Caesarean Section(CS) with or without Sterilization including Routine New Born Care",
      "semi_private_base",
      [45050, 53000],
      [40545, 47700],
      [36040, 42400],
    ),
    notes: "CGHS OG004 base rates apply to Semi-Private Ward (-5% General Ward, +5% Private Ward per OM p. 5).",
  },
  "knee-replacement": {
    serviceSlug: "knee-replacement",
    serviceName: "Total knee replacement",
    verificationStatus: "verified",
    pmjay: pmjayRow(
      "SB039A",
      "Primary - Total Knee Replacement",
      43600,
      41300,
      36400,
      "Implant for Total Knee Replacement mapped separately at INR 55,000 in HBP 2022.",
    ),
    cghs: cghsRow(
      "OR089",
      "Total Knee Joint Replacement (TKR) - Unilateral",
      "semi_private_base",
      [129200, 152000],
      [116280, 136800],
      [103360, 121600],
    ),
    notes: "HBP 2022 procedure package (INR 41,300 Tier II) maps TKR implant separately at INR 55,000. CGHS OR089 covers unilateral TKR.",
  },
  angioplasty: {
    serviceSlug: "angioplasty",
    serviceName: "Coronary angioplasty",
    verificationStatus: "verified",
    pmjay: pmjayRow(
      "MC011A",
      "PTCA, inclusive of diagnostic angiogram",
      60900,
      57700,
      50800,
      "Coronary Stent mapped separately (Drug Eluting INR 29,373–32,352 + GST; Bare Metal INR 8,885) per HBP 2022.",
      PMJAY_HBP_2022_SOURCE.mirrorUrl!,
    ),
    cghs: cghsRow(
      "CP002",
      "Balloon Coronary Angioplasty / PTCA / PCI without Vascular closure device (VCD) excluding cost of Stent",
      "semi_private_base",
      [71166, 83725],
      [64050, 75353],
      [56933, 66980],
    ),
    notes: "HBP 2022 Tier I read from SACHIS master (INR 60,900; Haryana copy prints INR 52,800). Tier II (INR 57,700) & Tier III (INR 50,800) match both.",
  },
  "dialysis-session": {
    serviceSlug: "dialysis-session",
    serviceName: "Dialysis session",
    verificationStatus: "verified",
    pmjay: pmjayRow("MG072D", "Chronic Haemodialysis", 1800, 1800, 1500),
    cghs: cghsRow(
      "NU122",
      "Haemodialysis for Sero negative cases including Dialyser and all other Consumables",
      "uniform",
      [2125, 2500],
      [1913, 2250],
      [1700, 2000],
    ),
    notes: "Day-care haemodialysis per session (uniform across ward classes per CGHS OM p. 5).",
  },
  "ent-endoscopy": {
    serviceSlug: "ent-endoscopy",
    serviceName: "ENT endoscopy",
    verificationStatus: "verified",
    pmjay: null,
    cghs: cghsRow(
      "EI017",
      "Fibro optic Nasal Endoscopy",
      "uniform",
      [1955, 2300],
      [1760, 2070],
      [1564, 1840],
    ),
    notes: "ENT diagnostic procedure priced via CGHS Oct 2025; outpatient endoscopy marked UNVERIFIED in HBP 2022.",
  },
  "physiotherapy-session": {
    serviceSlug: "physiotherapy-session",
    serviceName: "Physiotherapy session",
    verificationStatus: "verified",
    pmjay: null,
    cghs: cghsRow(
      "PT003",
      "Exercises/Orthopaedic Rehabilitation (Joint Replacement/Post Surgery)/Hand Rehab (per session)",
      "uniform",
      [255, 300],
      [230, 270],
      [204, 240],
    ),
    notes: "Per-session rehabilitation tariff priced via CGHS Oct 2025; standalone outpatient PT marked UNVERIFIED in HBP 2022.",
  },
  "follow-up-visit": {
    serviceSlug: "follow-up-visit",
    serviceName: "Follow-up visit",
    verificationStatus: "verified",
    pmjay: null,
    cghs: cghsRow("CN001", "Consultation OPD", "uniform", [350, 350], [350, 350], [350, 350]),
    notes: "OPD follow-up consultation priced under CGHS CN001; HBP 2022 post-discharge OPD visits marked UNVERIFIED.",
  },
  appendectomy: {
    serviceSlug: "appendectomy",
    serviceName: "Appendectomy",
    verificationStatus: "verified",
    pmjay: pmjayRow("SG017A", "Appendicectomy - Open", 25000, 23400, 20000),
    cghs: cghsRow(
      "AG045",
      "Appendicectomy",
      "semi_private_base",
      [17765, 20900],
      [15989, 18810],
      [14212, 16720],
    ),
    notes: "CGHS AG095 (Laparoscopic Appendectomy) is INR 25,245 / INR 29,700 in Tier II; HBP 2022 SG017B matches Open (INR 23,400 Tier II).",
  },
  "laparoscopic-cholecystectomy": {
    serviceSlug: "laparoscopic-cholecystectomy",
    serviceName: "Laparoscopic cholecystectomy",
    verificationStatus: "verified",
    pmjay: pmjayRow("SG039C", "Cholecystectomy - Without Exploration of CBD - Lap", 38900, 36400, 31100),
    cghs: cghsRow(
      "AG094",
      "Laparoscopic Cholecystectomy",
      "semi_private_base",
      [30855, 36300],
      [27770, 32670],
      [24684, 29040],
    ),
    notes: "CGHS AG094 base rates apply to Semi-Private Ward (-5% General, +5% Private).",
  },
  "inguinal-hernia-repair": {
    serviceSlug: "inguinal-hernia-repair",
    serviceName: "Inguinal hernia repair",
    verificationStatus: "verified",
    pmjay: pmjayRow(
      "SG050A",
      "Groin Hernia Repair - Inguinal - Open",
      25000,
      23400,
      20000,
      "Polypropylene mesh implant listed separately in HBP 2022 (INR 800 in SACHIS SG050A).",
    ),
    cghs: cghsRow(
      "AG025",
      "Inguinal Hernia - Hernioplasty excluding the cost of mesh and tacker",
      "semi_private_base",
      [29750, 35000],
      [26775, 31500],
      [23800, 28000],
    ),
    notes: "Both CGHS AG025 and HBP 2022 SG050A exclude mesh/tacker implant hardware from the base surgical rate.",
  },
  "abdominal-hysterectomy": {
    serviceSlug: "abdominal-hysterectomy",
    serviceName: "Abdominal hysterectomy",
    verificationStatus: "verified",
    pmjay: pmjayRow("SO010A", "Abdominal Hysterectomy", 25000, 23400, 20000),
    cghs: cghsRow(
      "OG026",
      "Abdominal Hysterectomy with or without salpingo- oophorectomy",
      "semi_private_base",
      [36550, 43000],
      [32895, 38700],
      [29240, 34400],
    ),
    notes: "CGHS OG046 (Total Laparoscopic Hysterectomy) is higher (Tier II: INR 48,195 / INR 56,700).",
  },
  tonsillectomy: {
    serviceSlug: "tonsillectomy",
    serviceName: "Tonsillectomy",
    verificationStatus: "verified",
    pmjay: pmjayRow("SL016A", "Tonsillectomy - U/L tonsillectomy (unilateral/bilateral)", 15300, 14300, 12200),
    cghs: cghsRow(
      "EP033",
      "Tonsillectomy",
      "semi_private_base",
      [23375, 27500],
      [21038, 24750],
      [18700, 22000],
    ),
    notes: "CGHS EP033 base rates apply to Semi-Private Ward (-5% General, +5% Private).",
  },
  "kidney-stone-pcnl": {
    serviceSlug: "kidney-stone-pcnl",
    serviceName: "Kidney stone removal (PCNL)",
    verificationStatus: "verified",
    pmjay: pmjayRow(
      "SU007A",
      "PCNL (Percutaneous Nephrolithotomy)",
      56300,
      52700,
      45000,
      "Unilateral/Bilateral stratification noted in HBP 2022 master.",
    ),
    cghs: cghsRow(
      "NU128",
      "Percutaneous Nephrolithotomy (PCNL) - Unilateral",
      "semi_private_base",
      [45050, 53000],
      [40545, 47700],
      [36040, 42400],
    ),
    notes: "Verified across both AB PM-JAY HBP 2022 (SU007A) and CGHS Oct 2025 (NU128).",
  },
  "medicines-essentials": {
    serviceSlug: "medicines-essentials",
    serviceName: "Medicines & consumables",
    verificationStatus: "UNVERIFIED",
    pmjay: null,
    cghs: null,
    notes:
      "UNVERIFIED: Neither AB PM-JAY HBP 2022 nor CGHS Annexure-I publishes a standalone flat rate for generic medicines & consumables (inpatient medicines are bundled in package rates).",
  },
};

export function getOfficialServiceReference(serviceSlug: string): OfficialServiceReference | null {
  return OFFICIAL_REFERENCE_RATES[serviceSlug] ?? null;
}

export function pickPmjayRateForTier(
  ref: PmjayProcedureRef | null,
  tier: OfficialCityTierCode,
): number | null {
  if (!ref) return null;
  if (tier === "tier_1") return ref.tier1RateInr;
  if (tier === "tier_2") return ref.tier2RateInr;
  if (tier === "tier_3") return ref.tier3RateInr;
  return null;
}

export function pickCghsRatesForTier(
  ref: CghsProcedureRef | null,
  tier: OfficialCityTierCode,
): CghsTierRates | null {
  if (!ref) return null;
  if (tier === "tier_1") return ref.tier1;
  if (tier === "tier_2") return ref.tier2;
  if (tier === "tier_3") return ref.tier3;
  return null;
}
