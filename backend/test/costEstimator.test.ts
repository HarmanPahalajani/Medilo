import { describe, expect, it } from "vitest";
import {
  ASSUMED_PRIVATE_ESTIMATE_LABEL,
  ASSUMED_PRIVATE_MARKET_MULTIPLIER,
  OFFICIAL_CITY_TIERS,
  OFFICIAL_REFERENCE_RATES,
  PUBLIC_REFERENCE_LABEL,
  SYNTHETIC_SAMPLE_QUOTE_LABEL,
  resolveOfficialCityTier,
} from "@medilo/shared";
import type { EstimateComponent, EstimateService } from "../src/repositories/pricingRepository";
import type { EstimatePricingRow } from "../src/repositories/pricingRepository";
import { calculateEstimate, type EstimateInput } from "../src/services/costEstimator";

const service: EstimateService = {
  id: "svc-procedure",
  slug: "cataract-surgery",
  name: "Cataract surgery",
  category: "procedure",
  description: "Synthetic test service",
};

const components: EstimateComponent[] = [
  {
    serviceId: "svc-consult",
    slug: "specialist-consultation",
    name: "Specialist consultation",
    category: "consultation",
    quantity: 1,
    note: null,
  },
  {
    serviceId: "svc-test",
    slug: "eye-biometry",
    name: "Eye biometry",
    category: "diagnostic",
    quantity: 2,
    note: "Both eyes",
  },
];

const sourceOne = {
  id: "source-1",
  name: "Synthetic demo source",
  publisher: "Demo",
  url: null,
  type: "synthetic_demo" as const,
  description: "Demo source",
  lastVerifiedAt: "2026-12-10T00:00:00.000Z",
  isDemo: true,
};

const sourceTwo = {
  ...sourceOne,
  id: "source-2",
  name: "Provider demo source",
  type: "provider_submitted" as const,
  lastVerifiedAt: "2026-12-15T00:00:00.000Z",
};

function row(
  overrides: Partial<EstimatePricingRow> &
    Pick<EstimatePricingRow, "providerId" | "providerName" | "serviceId" | "minPrice" | "maxPrice">,
): EstimatePricingRow {
  return {
    providerSlug: overrides.providerId,
    providerType: "hospital",
    providerCity: "Jaipur",
    providerState: "Rajasthan",
    providerAddressLine: "1 Test Road",
    providerVerified: false,
    providerIsDemo: true,
    serviceName: overrides.serviceId,
    serviceCategory: "procedure",
    roomCategory: null,
    confidence: "high",
    effectiveFrom: "2026-01-01",
    effectiveTo: null,
    lastUpdatedAt: "2026-12-01T00:00:00.000Z",
    notes: null,
    isDemo: true,
    source: sourceOne,
    ...overrides,
  };
}

const asOf = new Date("2026-12-20T00:00:00.000Z");

function baseRows(providerId: string, providerName: string, factor = 1): EstimatePricingRow[] {
  return [
    row({
      providerId,
      providerName,
      serviceId: "svc-procedure",
      minPrice: Math.round(20000 * factor),
      maxPrice: Math.round(30000 * factor),
    }),
    row({
      providerId,
      providerName,
      serviceId: "svc-consult",
      serviceCategory: "consultation",
      minPrice: Math.round(500 * factor),
      maxPrice: Math.round(1000 * factor),
    }),
    row({
      providerId,
      providerName,
      serviceId: "svc-test",
      serviceCategory: "diagnostic",
      minPrice: Math.round(100 * factor),
      maxPrice: Math.round(200 * factor),
    }),
  ];
}

function input(pricingRows: EstimatePricingRow[], overrides: Partial<EstimateInput> = {}): EstimateInput {
  return { service, components, pricingRows, city: "Jaipur", asOf, ...overrides };
}

describe("calculateEstimate", () => {
  it("returns itemised totals, orders by midpoint, and recommends a confident option", () => {
    const rows = [...baseRows("a", "Alpha Hospital", 1), ...baseRows("b", "Beta Eye Hospital", 0.9)];
    const result = calculateEstimate(input(rows));

    expect(result.options.map((option) => option.providerName)).toEqual([
      "Beta Eye Hospital",
      "Alpha Hospital",
    ]);
    const [first, second] = result.options;
    expect(first!.totalMin).toBe(18630);
    expect(first!.totalMax).toBe(28260);
    expect(first!.items).toHaveLength(3);
    expect(first!.items[1]).toMatchObject({ serviceName: "Specialist consultation", quantity: 1, minPrice: 450 });
    expect(first!.items[2]).toMatchObject({ serviceName: "Eye biometry", quantity: 2, minPrice: 180, maxPrice: 360 });
    expect(first!.recommended).toBe(true);
    expect(second!.recommended).toBe(false);
    expect(first!.quoteLabel).toBe(SYNTHETIC_SAMPLE_QUOTE_LABEL);

    expect(result.comparison).toHaveLength(2);
    expect(result.comparison[0]).toMatchObject({ rank: 1, providerId: "b" });
    expect(result.comparison[0]!.reason).toContain("Lowest estimated midpoint");
    expect(result.comparison[1]!.reason).toContain("above the lowest midpoint");

    expect(result.citySummary).toMatchObject({
      providerCount: 2,
      lowestMin: 18630,
      lowestMax: 28260,
      highestMin: 20700,
      highestMax: 31400,
      medianMin: 19665,
      medianMax: 29830,
    });
    expect(result.assumptions.length).toBeGreaterThanOrEqual(4);
    expect(result.disclaimer).toContain("Indicative only");
  });

  it("is deterministic for the same inputs and asOf timestamp", () => {
    const rows = [...baseRows("a", "Alpha Hospital"), ...baseRows("b", "Beta Eye Hospital", 0.9)];
    const first = calculateEstimate(input(rows));
    const second = calculateEstimate(input([...rows].reverse()));
    expect(second).toEqual(first);
  });

  it("selects the requested room category and excludes providers without it", () => {
    const rows: EstimatePricingRow[] = [
      row({ providerId: "a", providerName: "Alpha", serviceId: "svc-procedure", roomCategory: "general", minPrice: 20000, maxPrice: 30000 }),
      row({ providerId: "a", providerName: "Alpha", serviceId: "svc-procedure", roomCategory: "private", minPrice: 45000, maxPrice: 60000 }),
      row({ providerId: "b", providerName: "Beta", serviceId: "svc-procedure", roomCategory: "general", minPrice: 18000, maxPrice: 28000 }),
    ];
    const privateOnly = calculateEstimate(
      input(rows, { components: [], roomCategory: "private" }),
    );
    expect(privateOnly.options).toHaveLength(1);
    expect(privateOnly.options[0]).toMatchObject({
      providerName: "Alpha",
      totalMin: 45000,
      totalMax: 60000,
    });
    expect(privateOnly.options[0]!.items[0]).toMatchObject({ roomCategory: "private" });
    expect(privateOnly.assumptions.join(" ")).toContain("private room");

    const unspecified = calculateEstimate(input(rows, { components: [] }));
    expect(unspecified.options).toHaveLength(2);
    expect(unspecified.options.every((option) => option.items[0]!.roomCategory === "general")).toBe(true);

    const icuOnly = calculateEstimate(input(rows, { components: [], roomCategory: "icu" }));
    expect(icuOnly.options).toHaveLength(0);
    expect(icuOnly.citySummary).toBeNull();
    expect(icuOnly.comparison).toHaveLength(0);
  });

  it("lists missing components, excludes them from totals and lowers confidence", () => {
    const rows = baseRows("a", "Alpha Hospital").filter((item) => item.serviceId !== "svc-consult");
    const result = calculateEstimate(input(rows));
    const option = result.options[0]!;
    expect(option.missingComponents).toEqual(["Specialist consultation"]);
    expect(option.items[1]).toMatchObject({
      serviceName: "Specialist consultation",
      available: false,
      minPrice: null,
      maxPrice: null,
    });
    expect(option.totalMin).toBe(20200);
    expect(option.totalMax).toBe(30400);
    expect(option.confidence).toBe("medium");
    expect(option.factors.join(" ")).toContain("no price data");
  });

  it("lowers confidence for stale price records and combinations of problems", () => {
    const stale = new Date("2024-01-01T00:00:00.000Z").toISOString();
    const staleRows = baseRows("a", "Alpha Hospital").map((item) =>
      item.serviceId === "svc-procedure" ? { ...item, lastUpdatedAt: stale } : item,
    );
    expect(calculateEstimate(input(staleRows)).options[0]!.confidence).toBe("medium");

    const staleAndMissing = staleRows.filter((item) => item.serviceId !== "svc-test");
    const option = calculateEstimate(input(staleAndMissing)).options[0]!;
    expect(option.confidence).toBe("low");
    expect(option.factors.join(" ")).toContain("Most recent price update was");
  });

  it("uses the most recent record when multiple price records exist", () => {
    const rows = [
      ...baseRows("a", "Alpha Hospital"),
      row({
        providerId: "a",
        providerName: "Alpha Hospital",
        serviceId: "svc-test",
        minPrice: 900,
        maxPrice: 1000,
        lastUpdatedAt: "2026-12-18T00:00:00.000Z",
      }),
    ];
    const option = calculateEstimate(input(rows, { components: [components[1]!] })).options[0]!;
    expect(option.items[1]).toMatchObject({ minPrice: 1800, maxPrice: 2000 });
  });

  it("collects unique sources, confidence downgrade only once for missing data, and handles low base confidence", () => {
    const rows = baseRows("a", "Alpha Hospital").map((item) =>
      item.serviceId === "svc-consult"
        ? { ...item, source: sourceTwo, confidence: "low" as const }
        : item,
    );
    const option = calculateEstimate(
      input(rows, { components: [components[0]!] }),
    ).options[0]!;
    expect(option.sourceNames).toEqual(["Synthetic demo source", "Provider demo source"]);
    expect(option.sources).toHaveLength(2);
    expect(option.latestSourceVerifiedAt).toBe("2026-12-15T00:00:00.000Z");
    expect(option.confidence).toBe("high");
  });

  it("filters by provider type at the data layer boundary (no rows means no options)", () => {
    const result = calculateEstimate(input([], { providerType: "clinic" }));
    expect(result.options).toEqual([]);
    expect(result.citySummary).toBeNull();
    expect(result.generatedAt).toBe(asOf.toISOString());
    expect(result.publicReference.label).toBe(PUBLIC_REFERENCE_LABEL);
    expect(result.privateAssumption.label).toBe(ASSUMED_PRIVATE_ESTIMATE_LABEL);
  });

  it("applies CGHS OM p. 5 -5% General / +5% Private ward adjustment and separates assumed private range", () => {
    const deliveryService: EstimateService = {
      id: "svc-deliv",
      slug: "normal-delivery",
      name: "Normal delivery",
      category: "procedure",
      description: "Delivery",
    };

    const semi = calculateEstimate({
      service: deliveryService,
      components: [],
      pricingRows: [],
      city: "Lucknow",
      roomCategory: "semi_private",
      asOf,
    });
    const general = calculateEstimate({
      service: deliveryService,
      components: [],
      pricingRows: [],
      city: "Lucknow",
      roomCategory: "general",
      asOf,
    });
    const priv = calculateEstimate({
      service: deliveryService,
      components: [],
      pricingRows: [],
      city: "Lucknow",
      roomCategory: "private",
      asOf,
    });

    const baseNabh = semi.publicReference.totalNabhInr!;
    expect(general.publicReference.totalNabhInr).toBe(Math.round(baseNabh * 0.95));
    expect(priv.publicReference.totalNabhInr).toBe(Math.round(baseNabh * 1.05));
    expect(semi.privateAssumption.assumedMultiplier).toBe(ASSUMED_PRIVATE_MARKET_MULTIPLIER);
    expect(semi.privateAssumption.estimatedMidInr).toBe(
      Math.round(baseNabh * ASSUMED_PRIVATE_MARKET_MULTIPLIER),
    );
  });

  it("verifies official city tier mapping and marks unverified cities/medicines honestly", () => {
    expect(Object.keys(OFFICIAL_REFERENCE_RATES).length).toBeGreaterThanOrEqual(25);
    expect(OFFICIAL_CITY_TIERS.jaipur?.tier).toBe("tier_2");
    expect(OFFICIAL_CITY_TIERS.delhi?.tier).toBe("tier_1");
    expect(resolveOfficialCityTier("Ranchi").tier).toBe("UNVERIFIED");

    const unknownCity = calculateEstimate(input([], { city: "Ranchi", components: [] }));
    expect(unknownCity.cityTier.tier).toBe("UNVERIFIED");
    expect(unknownCity.publicReference.verificationStatus).toBe("UNVERIFIED");
    expect(unknownCity.publicReference.totalNabhInr).toBeNull();
    expect(unknownCity.privateAssumption.estimatedMidInr).toBeNull();

    const meds = calculateEstimate({
      service: {
        id: "svc-meds",
        slug: "medicines-essentials",
        name: "Medicines & consumables",
        category: "medicine",
        description: "Medicines & consumables",
      },
      components: [],
      pricingRows: [],
      city: "Jaipur",
      asOf,
    });
    expect(meds.publicReference.verificationStatus).toBe("UNVERIFIED");
    expect(meds.publicReference.pmjay).toBeNull();
    expect(meds.publicReference.cghs).toBeNull();
  });
});
