import {
  ASSUMED_PRIVATE_ESTIMATE_LABEL,
  ASSUMED_PRIVATE_MARKET_MULTIPLIER,
  ASSUMED_PRIVATE_MAX_MULTIPLIER,
  ASSUMED_PRIVATE_MIN_MULTIPLIER,
  PUBLIC_REFERENCE_LABEL,
  ROOM_CATEGORY_LABELS,
  SYNTHETIC_SAMPLE_QUOTE_LABEL,
  getOfficialServiceReference,
  pickCghsRatesForTier,
  pickPmjayRateForTier,
  resolveOfficialCityTier,
  type EstimateItem,
  type EstimateOption,
  type EstimateResponse,
  type PriceConfidence,
  type PrivateAssumptionEstimate,
  type ProviderType,
  type PublicReferenceEstimate,
  type PublicReferenceItem,
  type ResolvedCityTier,
  type RoomCategory,
  type SourceDto,
} from "@medilo/shared";
import type {
  EstimateComponent,
  EstimatePricingRow,
  EstimateService,
} from "../repositories/pricingRepository";

const CONFIDENCE_RANK: Record<PriceConfidence, number> = { low: 0, medium: 1, high: 2 };
const RANKED_CONFIDENCE: PriceConfidence[] = ["low", "medium", "high"];
const ROOM_ORDER: Record<RoomCategory, number> = {
  general: 0,
  semi_private: 1,
  private: 2,
  icu: 3,
};

export interface EstimateInput {
  service: EstimateService;
  components: EstimateComponent[];
  pricingRows: EstimatePricingRow[];
  city: string;
  roomCategory?: RoomCategory;
  providerType?: ProviderType;
  asOf: Date;
}

function fallbackSlugFromName(name: string): string {
  const lower = name.trim().toLowerCase();
  const known: Record<string, string> = {
    "cataract surgery": "cataract-surgery",
    "specialist consultation": "specialist-consultation",
    "eye biometry": "eye-biometry",
    "general physician consultation": "general-consultation",
    "complete blood count (cbc)": "cbc",
    "chest x-ray": "chest-xray",
    "mri brain": "mri-brain",
    "ct abdomen": "ct-abdomen",
    ecg: "ecg",
    echocardiography: "echocardiography",
    "obstetric ultrasound": "obstetric-ultrasound",
    "normal delivery": "normal-delivery",
    "caesarean delivery": "caesarean-delivery",
    "total knee replacement": "knee-replacement",
    "coronary angioplasty": "angioplasty",
    "dialysis session": "dialysis-session",
    "ent endoscopy": "ent-endoscopy",
    "physiotherapy session": "physiotherapy-session",
    "medicines & consumables": "medicines-essentials",
    "follow-up visit": "follow-up-visit",
    appendectomy: "appendectomy",
    "laparoscopic cholecystectomy": "laparoscopic-cholecystectomy",
    "inguinal hernia repair": "inguinal-hernia-repair",
    "abdominal hysterectomy": "abdominal-hysterectomy",
    tonsillectomy: "tonsillectomy",
    "kidney stone removal (pcnl)": "kidney-stone-pcnl",
  };
  return known[lower] ?? lower.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function cghsWardMultiplier(
  wardRule: "uniform" | "semi_private_base",
  roomCategory?: RoomCategory,
): { multiplier: number; note: string | null } {
  if (!roomCategory) {
    return {
      multiplier: 1,
      note:
        wardRule === "semi_private_base"
          ? "CGHS package rates apply to Semi-Private Ward (-5% General Ward, +5% Private Ward per CGHS OM p. 5)."
          : null,
    };
  }
  if (wardRule === "uniform") {
    return {
      multiplier: 1,
      note: "CGHS OM p. 5: investigations, OPD visits and day-care rates remain uniform regardless of ward.",
    };
  }
  if (roomCategory === "general") {
    return {
      multiplier: 0.95,
      note: "CGHS OM p. 5: General Ward entitlement applies -5% from Semi-Private base rate.",
    };
  }
  if (roomCategory === "private") {
    return {
      multiplier: 1.05,
      note: "CGHS OM p. 5: Private Ward entitlement applies +5% on Semi-Private base rate.",
    };
  }
  if (roomCategory === "icu") {
    return {
      multiplier: 1,
      note: "Semi-Private package base shown; CGHS CC001 ICU/CCU/HDU bed tariff is INR 5,400/day.",
    };
  }
  return { multiplier: 1, note: "CGHS base rates correspond to Semi-Private Ward (1.00x)." };
}

function buildPublicReference(
  input: EstimateInput,
  cityTier: ResolvedCityTier,
): { publicReference: PublicReferenceEstimate; privateAssumption: PrivateAssumptionEstimate } {
  const mainSlug = input.service.slug ?? fallbackSlugFromName(input.service.name);
  const mainRef = getOfficialServiceReference(mainSlug);
  const tierForCalc = cityTier.tier;

  const pmjayMainRate = pickPmjayRateForTier(mainRef?.pmjay ?? null, tierForCalc);
  const cghsMainTierRates = pickCghsRatesForTier(mainRef?.cghs ?? null, tierForCalc);
  const wardMeta = mainRef?.cghs
    ? cghsWardMultiplier(mainRef.cghs.wardRule, input.roomCategory)
    : { multiplier: 1, note: null };

  const appliedMainNonNabh =
    cghsMainTierRates?.nonNabhInr !== null && cghsMainTierRates?.nonNabhInr !== undefined
      ? Math.round(cghsMainTierRates.nonNabhInr * wardMeta.multiplier)
      : null;
  const appliedMainNabh =
    cghsMainTierRates?.nabhInr !== null && cghsMainTierRates?.nabhInr !== undefined
      ? Math.round(cghsMainTierRates.nabhInr * wardMeta.multiplier)
      : null;

  const items: PublicReferenceItem[] = [];
  const sourceMap = new Map<string, { id: string; name: string; url: string; retrievedAt: string }>();

  const collectSources = (ref: ReturnType<typeof getOfficialServiceReference>) => {
    if (ref?.pmjay) {
      sourceMap.set("pmjay_hbp_2022", {
        id: "pmjay_hbp_2022",
        name: ref.pmjay.sourceName,
        url: ref.pmjay.sourceUrl,
        retrievedAt: ref.pmjay.retrievedAt,
      });
    }
    if (ref?.cghs) {
      sourceMap.set("cghs_2025", {
        id: "cghs_2025",
        name: ref.cghs.sourceName,
        url: ref.cghs.sourceUrl,
        retrievedAt: ref.cghs.retrievedAt,
      });
    }
  };

  collectSources(mainRef);

  const mainHasAnyVerified =
    tierForCalc !== "UNVERIFIED" && (appliedMainNabh !== null || pmjayMainRate !== null);

  items.push({
    serviceId: input.service.id,
    serviceSlug: mainSlug,
    serviceName: input.service.name,
    category: input.service.category,
    isMainProcedure: true,
    quantity: 1,
    pmjayCode: mainRef?.pmjay?.procedureCode ?? null,
    pmjayName: mainRef?.pmjay?.procedureName ?? null,
    pmjayTierRateInr: pmjayMainRate,
    cghsCode: mainRef?.cghs?.procedureCode ?? null,
    cghsName: mainRef?.cghs?.procedureName ?? null,
    cghsNonNabhInr: appliedMainNonNabh,
    cghsNabhInr: appliedMainNabh,
    appliedTotalNonNabhInr: appliedMainNonNabh,
    appliedTotalNabhInr: appliedMainNabh,
    verificationStatus: mainHasAnyVerified
      ? mainRef?.pmjay && mainRef?.cghs
        ? "verified"
        : "partial_verified"
      : "UNVERIFIED",
    note:
      tierForCalc === "UNVERIFIED"
        ? "City tier UNVERIFIED in opened official classification; cannot compute tier rate."
        : (mainRef?.pmjay?.implantNote ?? mainRef?.notes ?? null),
  });

  for (const component of input.components) {
    const compSlug = component.slug ?? fallbackSlugFromName(component.name);
    const compRef = getOfficialServiceReference(compSlug);
    collectSources(compRef);
    const compPmjay = pickPmjayRateForTier(compRef?.pmjay ?? null, tierForCalc);
    const compCghs = pickCghsRatesForTier(compRef?.cghs ?? null, tierForCalc);
    const compWard = compRef?.cghs
      ? cghsWardMultiplier(compRef.cghs.wardRule, input.roomCategory)
      : { multiplier: 1, note: null };
    const unitNonNabh =
      compCghs?.nonNabhInr !== null && compCghs?.nonNabhInr !== undefined
        ? Math.round(compCghs.nonNabhInr * compWard.multiplier)
        : null;
    const unitNabh =
      compCghs?.nabhInr !== null && compCghs?.nabhInr !== undefined
        ? Math.round(compCghs.nabhInr * compWard.multiplier)
        : null;
    const verified = tierForCalc !== "UNVERIFIED" && (unitNabh !== null || compPmjay !== null);

    items.push({
      serviceId: component.serviceId,
      serviceSlug: compSlug,
      serviceName: component.name,
      category: component.category,
      isMainProcedure: false,
      quantity: component.quantity,
      pmjayCode: compRef?.pmjay?.procedureCode ?? null,
      pmjayName: compRef?.pmjay?.procedureName ?? null,
      pmjayTierRateInr: compPmjay !== null ? compPmjay * component.quantity : null,
      cghsCode: compRef?.cghs?.procedureCode ?? null,
      cghsName: compRef?.cghs?.procedureName ?? null,
      cghsNonNabhInr: unitNonNabh,
      cghsNabhInr: unitNabh,
      appliedTotalNonNabhInr: unitNonNabh !== null ? unitNonNabh * component.quantity : null,
      appliedTotalNabhInr: unitNabh !== null ? unitNabh * component.quantity : null,
      verificationStatus: verified ? "partial_verified" : "UNVERIFIED",
      note: component.note ?? compRef?.notes ?? null,
    });
  }

  const nabhItems = items.filter((item) => item.appliedTotalNabhInr !== null);
  const nonNabhItems = items.filter((item) => item.appliedTotalNonNabhInr !== null);
  const totalNabhInr =
    nabhItems.length > 0
      ? nabhItems.reduce((sum, item) => sum + (item.appliedTotalNabhInr ?? 0), 0)
      : null;
  const totalNonNabhInr =
    nonNabhItems.length > 0
      ? nonNabhItems.reduce((sum, item) => sum + (item.appliedTotalNonNabhInr ?? 0), 0)
      : null;

  const verificationStatus: PublicReferenceEstimate["verificationStatus"] =
    tierForCalc === "UNVERIFIED" || !mainHasAnyVerified
      ? "UNVERIFIED"
      : mainRef?.pmjay && mainRef?.cghs
        ? "verified"
        : "partial_verified";

  const publicReference: PublicReferenceEstimate = {
    label: PUBLIC_REFERENCE_LABEL,
    verificationStatus,
    appliedTier: tierForCalc,
    appliedTierLabel: cityTier.tierLabel,
    roomAdjustmentNote: wardMeta.note,
    pmjay:
      mainRef?.pmjay
        ? {
            procedureCode: mainRef.pmjay.procedureCode,
            procedureName: mainRef.pmjay.procedureName,
            tier1RateInr: mainRef.pmjay.tier1RateInr,
            tier2RateInr: mainRef.pmjay.tier2RateInr,
            tier3RateInr: mainRef.pmjay.tier3RateInr,
            appliedTierRateInr: pmjayMainRate,
            implantNote: mainRef.pmjay.implantNote,
            sourceName: mainRef.pmjay.sourceName,
            sourceUrl: mainRef.pmjay.sourceUrl,
            retrievedAt: mainRef.pmjay.retrievedAt,
          }
        : null,
    cghs:
      mainRef?.cghs
        ? {
            procedureCode: mainRef.cghs.procedureCode,
            procedureName: mainRef.cghs.procedureName,
            wardRule: mainRef.cghs.wardRule,
            tier1: mainRef.cghs.tier1,
            tier2: mainRef.cghs.tier2,
            tier3: mainRef.cghs.tier3,
            appliedNonNabhInr: appliedMainNonNabh,
            appliedNabhInr: appliedMainNabh,
            sourceName: mainRef.cghs.sourceName,
            sourceUrl: mainRef.cghs.sourceUrl,
            retrievedAt: mainRef.cghs.retrievedAt,
          }
        : null,
    items,
    pmjayPackageTotalInr: pmjayMainRate,
    totalNonNabhInr,
    totalNabhInr,
    sources: [...sourceMap.values()],
    notes:
      tierForCalc === "UNVERIFIED"
        ? `City '${input.city}' was not confirmed in the opened CGHS/MoF city classification; tier rates cannot be verified.`
        : (mainRef?.notes ?? null),
  };

  const basisAmountInr = totalNabhInr ?? pmjayMainRate;
  const basisLabel =
    totalNabhInr !== null
      ? `CGHS 2025 ${cityTier.tierLabel} NABH itemized baseline`
      : pmjayMainRate !== null
        ? `AB PM-JAY HBP 2022 ${cityTier.tierLabel} baseline`
        : "UNVERIFIED baseline";

  const privateAssumption: PrivateAssumptionEstimate = {
    label: ASSUMED_PRIVATE_ESTIMATE_LABEL,
    assumedMultiplierConstantName: "ASSUMED_PRIVATE_MARKET_MULTIPLIER",
    assumedMultiplier: ASSUMED_PRIVATE_MARKET_MULTIPLIER,
    minMultiplier: ASSUMED_PRIVATE_MIN_MULTIPLIER,
    maxMultiplier: ASSUMED_PRIVATE_MAX_MULTIPLIER,
    basisLabel,
    basisAmountInr,
    estimatedMinInr:
      basisAmountInr !== null ? Math.round(basisAmountInr * ASSUMED_PRIVATE_MIN_MULTIPLIER) : null,
    estimatedMidInr:
      basisAmountInr !== null ? Math.round(basisAmountInr * ASSUMED_PRIVATE_MARKET_MULTIPLIER) : null,
    estimatedMaxInr:
      basisAmountInr !== null ? Math.round(basisAmountInr * ASSUMED_PRIVATE_MAX_MULTIPLIER) : null,
    isAssumption: true,
    disclaimer:
      `Assumption only (ASSUMED_PRIVATE_MARKET_MULTIPLIER = ${ASSUMED_PRIVATE_MARKET_MULTIPLIER}x, synthetic band ${ASSUMED_PRIVATE_MIN_MULTIPLIER}x–${ASSUMED_PRIVATE_MAX_MULTIPLIER}x over public reference). Not a hospital quote.`,
  };

  return { publicReference, privateAssumption };
}

function latestRow(rows: EstimatePricingRow[]): EstimatePricingRow | null {
  if (rows.length === 0) return null;
  return [...rows].sort((a, b) => {
    const dateCompare = b.lastUpdatedAt.localeCompare(a.lastUpdatedAt);
    if (dateCompare !== 0) return dateCompare;
    const confidenceCompare = CONFIDENCE_RANK[b.confidence] - CONFIDENCE_RANK[a.confidence];
    if (confidenceCompare !== 0) return confidenceCompare;
    return a.minPrice - b.minPrice;
  })[0]!;
}

function pickParentRow(
  rows: EstimatePricingRow[],
  requestedRoom?: RoomCategory,
): EstimatePricingRow | null {
  if (requestedRoom) {
    return latestRow(rows.filter((row) => row.roomCategory === requestedRoom));
  }
  const withoutRoom = latestRow(rows.filter((row) => row.roomCategory === null));
  if (withoutRoom) return withoutRoom;
  const general = latestRow(rows.filter((row) => row.roomCategory === "general"));
  if (general) return general;
  const sorted = [...rows].sort(
    (a, b) => ROOM_ORDER[a.roomCategory ?? "general"] - ROOM_ORDER[b.roomCategory ?? "general"],
  );
  return sorted[0] ?? null;
}

function pickComponentRow(
  rows: EstimatePricingRow[],
  requestedRoom?: RoomCategory,
): EstimatePricingRow | null {
  return (
    latestRow(rows.filter((row) => row.roomCategory === null)) ??
    (requestedRoom ? latestRow(rows.filter((row) => row.roomCategory === requestedRoom)) : null) ??
    latestRow(rows.filter((row) => row.roomCategory === "general")) ??
    latestRow(rows)
  );
}

function daysSince(iso: string, asOf: Date): number {
  const difference = asOf.getTime() - new Date(iso).getTime();
  return Math.max(0, Math.floor(difference / 86_400_000));
}

function uniqueSources(rows: EstimatePricingRow[]): SourceDto[] {
  const map = new Map<string, SourceDto>();
  for (const row of rows) map.set(row.source.id, row.source);
  return [...map.values()];
}

function confidenceAfterCoverage(
  base: PriceConfidence,
  missingCount: number,
  ageDays: number,
): PriceConfidence {
  let rank = CONFIDENCE_RANK[base];
  if (missingCount > 0) rank = Math.max(0, rank - 1);
  if (ageDays > 365) rank = Math.max(0, rank - 1);
  return RANKED_CONFIDENCE[rank]!;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[middle]!;
  return Math.round((sorted[middle - 1]! + sorted[middle]!) / 2);
}

function buildOption(
  providerRows: EstimatePricingRow[],
  input: EstimateInput,
): EstimateOption | null {
  const parentCandidates = providerRows.filter((row) => row.serviceId === input.service.id);
  const parent = pickParentRow(parentCandidates, input.roomCategory);
  if (!parent) return null;

  const items: EstimateItem[] = [
    {
      serviceId: input.service.id,
      serviceName: input.service.name,
      category: input.service.category,
      quantity: 1,
      minPrice: parent.minPrice,
      maxPrice: parent.maxPrice,
      available: true,
      confidence: parent.confidence,
      source: parent.source,
      lastUpdatedAt: parent.lastUpdatedAt,
      roomCategory: parent.roomCategory,
      note: parent.notes,
    },
  ];

  const usedRows: EstimatePricingRow[] = [parent];
  const missingComponents: string[] = [];

  for (const component of input.components) {
    const row = pickComponentRow(
      providerRows.filter((candidate) => candidate.serviceId === component.serviceId),
      input.roomCategory,
    );
    if (!row) {
      missingComponents.push(component.name);
      items.push({
        serviceId: component.serviceId,
        serviceName: component.name,
        category: component.category,
        quantity: component.quantity,
        minPrice: null,
        maxPrice: null,
        available: false,
        confidence: null,
        source: null,
        lastUpdatedAt: null,
        roomCategory: null,
        note: component.note ?? "No price data for this component",
      });
      continue;
    }
    usedRows.push(row);
    items.push({
      serviceId: component.serviceId,
      serviceName: component.name,
      category: component.category,
      quantity: component.quantity,
      minPrice: row.minPrice * component.quantity,
      maxPrice: row.maxPrice * component.quantity,
      available: true,
      confidence: row.confidence,
      source: row.source,
      lastUpdatedAt: row.lastUpdatedAt,
      roomCategory: row.roomCategory,
      note: component.note ?? row.notes,
    });
  }

  const totalMin = items.reduce((sum, item) => sum + (item.minPrice ?? 0), 0);
  const totalMax = items.reduce((sum, item) => sum + (item.maxPrice ?? 0), 0);
  const ageDays = daysSince(parent.lastUpdatedAt, input.asOf);
  const confidence = confidenceAfterCoverage(
    parent.confidence,
    missingComponents.length,
    ageDays,
  );
  const sources = uniqueSources(usedRows);
  const latestSourceVerifiedAt = sources
    .map((source) => source.lastVerifiedAt)
    .sort()
    .at(-1)!;

  const factors: string[] = [];
  factors.push(
    missingComponents.length === 0
      ? `All ${input.components.length} care components have a price range.`
      : `${missingComponents.length} of ${input.components.length} care components have no price data, so the range is less complete.`,
  );
  factors.push(
    parent.roomCategory
      ? `Priced for a ${ROOM_CATEGORY_LABELS[parent.roomCategory].toLowerCase()}.`
      : "No room category applies to this price record.",
  );
  factors.push(`Most recent price update was ${ageDays} day${ageDays === 1 ? "" : "s"} ago.`);
  factors.push(
    parent.confidence === "high"
      ? "The base price record is marked high confidence."
      : `The base price record is marked ${parent.confidence} confidence.`,
  );
  if (parent.providerVerified && !parent.providerIsDemo) {
    factors.push("Provider listing is marked verified.");
  }
  if (parent.providerIsDemo) factors.push("Demo provider listing with synthetic pricing data.");

  return {
    providerId: parent.providerId,
    providerName: parent.providerName,
    providerSlug: parent.providerSlug,
    providerType: parent.providerType,
    verified: parent.providerVerified && !parent.providerIsDemo,
    isDemo: parent.providerIsDemo || usedRows.some((row) => row.isDemo),
    quoteLabel: SYNTHETIC_SAMPLE_QUOTE_LABEL,
    locality: `${parent.providerAddressLine}, ${parent.providerCity}`,
    audit: `${usedRows.length} price record${usedRows.length === 1 ? "" : "s"} · updated ${ageDays} day${ageDays === 1 ? "" : "s"} ago`,
    items,
    missingComponents,
    totalMin,
    totalMax,
    totalMidpoint: Math.round((totalMin + totalMax) / 2),
    confidence,
    sourceNames: sources.map((source) => source.name),
    sources,
    lastUpdatedAt: parent.lastUpdatedAt,
    latestSourceVerifiedAt,
    factors,
    recommended: false,
  };
}

/**
 * Deterministic, pure cost estimator. Returns verified official AB PM-JAY HBP 2022 /
 * CGHS Oct 2025 public reference tariffs alongside any seeded synthetic provider quotes.
 */
export function calculateEstimate(input: EstimateInput): EstimateResponse {
  const cityTier = resolveOfficialCityTier(input.city);
  const { publicReference, privateAssumption } = buildPublicReference(input, cityTier);

  const byProvider = new Map<string, EstimatePricingRow[]>();
  for (const row of input.pricingRows) {
    const list = byProvider.get(row.providerId) ?? [];
    list.push(row);
    byProvider.set(row.providerId, list);
  }

  const options: EstimateOption[] = [];
  for (const rows of byProvider.values()) {
    const option = buildOption(rows, input);
    if (option) options.push(option);
  }

  options.sort((a, b) => {
    if (a.totalMidpoint !== b.totalMidpoint) return a.totalMidpoint - b.totalMidpoint;
    const confidenceCompare = CONFIDENCE_RANK[b.confidence] - CONFIDENCE_RANK[a.confidence];
    if (confidenceCompare !== 0) return confidenceCompare;
    return a.providerName.localeCompare(b.providerName);
  });

  const recommended =
    options.find((option) => option.confidence !== "low") ?? options[0] ?? null;
  if (recommended) recommended.recommended = true;

  const lowestMidpoint = options[0]?.totalMidpoint ?? 0;
  const comparison = options.map((option, index) => {
    const difference = option.totalMidpoint - lowestMidpoint;
    const coverage =
      option.missingComponents.length === 0
        ? "all care components priced"
        : `${option.missingComponents.length} component(s) missing`;
    const position =
      difference === 0
        ? "Lowest estimated midpoint"
        : `₹${difference.toLocaleString("en-IN")} above the lowest midpoint`;
    return {
      providerId: option.providerId,
      providerName: option.providerName,
      totalMin: option.totalMin,
      totalMax: option.totalMax,
      totalMidpoint: option.totalMidpoint,
      confidence: option.confidence,
      rank: index + 1,
      reason: `${position}; ${coverage}; ${option.confidence}-confidence data; ${option.audit}.`,
    };
  });

  const roomLabel = input.roomCategory
    ? ROOM_CATEGORY_LABELS[input.roomCategory].toLowerCase()
    : null;

  const assumptions = [
    `Public reference schedules use verified AB PM-JAY HBP 2022 and CGHS Oct 2025 tariffs mapped to ${cityTier.tierLabel}. Missing official items are marked UNVERIFIED.`,
    `Private-market range uses named constant ASSUMED_PRIVATE_MARKET_MULTIPLIER = ${ASSUMED_PRIVATE_MARKET_MULTIPLIER}x (${ASSUMED_PRIVATE_MIN_MULTIPLIER}x–${ASSUMED_PRIVATE_MAX_MULTIPLIER}x) — an illustrative assumption, not a real hospital quote.`,
    `Provider cards below are marked "${SYNTHETIC_SAMPLE_QUOTE_LABEL}" and come only from seeded synthetic records in ${input.city} with no invented hospitals.`,
    roomLabel
      ? `The estimate assumes a ${roomLabel}. CGHS OM p. 5 applies -5% (General) / +5% (Private) on Semi-Private inpatient packages; investigations and OPD stay uniform.`
      : "The estimate uses the standard or Semi-Private/day-care tariff where applicable.",
    "Always confirm the final package, implants/stents/lenses, inclusions and exclusions directly with the hospital.",
  ];

  return {
    service: {
      id: input.service.id,
      slug: input.service.slug,
      name: input.service.name,
      category: input.service.category,
      description: input.service.description,
    },
    city: input.city,
    cityTier,
    roomCategory: input.roomCategory ?? null,
    providerType: input.providerType ?? null,
    publicReference,
    privateAssumption,
    options,
    comparison,
    citySummary:
      options.length === 0
        ? null
        : {
            providerCount: options.length,
            lowestMin: Math.min(...options.map((option) => option.totalMin)),
            lowestMax: Math.min(...options.map((option) => option.totalMax)),
            highestMin: Math.max(...options.map((option) => option.totalMin)),
            highestMax: Math.max(...options.map((option) => option.totalMax)),
            medianMin: median(options.map((option) => option.totalMin)),
            medianMax: median(options.map((option) => option.totalMax)),
          },
    assumptions,
    disclaimer:
      "Indicative only. Public reference figures come from official AB PM-JAY HBP 2022 and CGHS Oct 2025 schedules; private multipliers and demo provider listings are synthetic/assumed and not real quotes.",
    generatedAt: input.asOf.toISOString(),
  };
}
