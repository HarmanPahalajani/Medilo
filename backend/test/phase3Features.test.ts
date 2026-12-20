import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestContext, type TestContext } from "./helpers";

describe("Phase 3 — ML quantile predictor, Emergency SOS & Scheme matcher", () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestContext();
  });

  afterAll(async () => {
    await ctx.close();
  });

  it("predicts ordered P25/P50/P75 cost quantiles with feature explanations", async () => {
    const catRes = await ctx.app.inject({ method: "GET", url: "/api/v1/catalog" });
    const services = catRes.json().data.services as Array<{ id: string; slug: string }>;
    const cataract = services.find((s) => s.slug === "cataract-surgery") ?? services[0]!;

    const res = await ctx.app.inject({
      method: "POST",
      url: "/api/v1/estimates/predict",
      payload: {
        serviceId: cataract.id,
        city: "Jaipur",
        roomCategory: "private",
        providerType: "hospital",
        ageYears: 70,
        hasComorbidity: true,
      },
    });

    expect(res.statusCode).toBe(200);
    const pred = res.json().data;
    expect(pred.p25Inr).toBeLessThanOrEqual(pred.p50Inr);
    expect(pred.p50Inr).toBeLessThanOrEqual(pred.p75Inr);
    expect(pred.featureContributions.length).toBeGreaterThanOrEqual(3);
    expect(pred.disclaimer).toContain("Indicative");
  });

  it("returns Indian emergency helplines (108/112) and nearest hospitals", async () => {
    const res = await ctx.app.inject({
      method: "GET",
      url: "/api/v1/emergency?city=Jaipur&lat=26.9124&lng=75.7873",
    });

    expect(res.statusCode).toBe(200);
    const data = res.json().data;
    const numbers = (data.helplines as Array<{ number: string }>).map((h) => h.number);
    expect(numbers).toContain("112");
    expect(numbers).toContain("108");
    expect(data.facilities.length).toBeGreaterThan(0);
    expect(data.facilities[0].distanceKm).not.toBeNull();
  });

  it("matches PM-JAY 70+ Vaya Vandana for senior citizens and ESIC for covered workers", async () => {
    const res = await ctx.app.inject({
      method: "POST",
      url: "/api/v1/schemes/match",
      payload: {
        ageYears: 72,
        isBplOrRationCardHolder: true,
        isEsiCoveredWorker: true,
        monthlyWageInr: 18000,
      },
    });

    expect(res.statusCode).toBe(200);
    const matches = res.json().data.matches as Array<{ code: string; eligibilityStatus: string }>;
    const vaya = matches.find((m) => m.code === "PMJAY_70_PLUS");
    const pmjay = matches.find((m) => m.code === "PMJAY");
    const esic = matches.find((m) => m.code === "ESIC");

    expect(vaya?.eligibilityStatus).toBe("likely_eligible");
    expect(pmjay?.eligibilityStatus).toBe("likely_eligible");
    expect(esic?.eligibilityStatus).toBe("likely_eligible");
  });
});
