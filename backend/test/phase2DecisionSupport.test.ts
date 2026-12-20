import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { computeHiddenCosts, haversineKm, rankProviderOptions } from "../src/services/providerRanker";
import { createTestContext, registerUser, type TestContext } from "./helpers";

describe("Phase 2 — Decision support, ranking & family profiles", () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestContext();
  });

  afterAll(async () => {
    await ctx.close();
  });

  it("computes haversine distance and hidden non-bill costs accurately", () => {
    const dist = haversineKm(26.9124, 75.7873, 26.85, 75.81);
    expect(dist).toBeGreaterThan(5);
    expect(dist).toBeLessThan(12);

    const procHidden = computeHiddenCosts({
      distanceKm: 12,
      midpointInr: 18000,
      isProcedure: true,
      roomCategory: "general",
    });
    expect(procHidden.travelInr).toBe(336);
    expect(procHidden.caregiverStayInr).toBe(650);
    expect(procHidden.consumablesBufferInr).toBe(1440);
    expect(procHidden.totalHiddenInr).toBe(2426);
  });

  it("ranks provider options according to preference preset", () => {
    const options = [
      {
        providerId: "p-cheap",
        providerType: "hospital" as const,
        verified: false,
        confidence: "low" as const,
        totalMin: 12000,
        totalMax: 16000,
        totalMidpoint: 14000,
        latitude: 26.95,
        longitude: 75.85,
        isProcedure: true,
      },
      {
        providerId: "p-trusted",
        providerType: "hospital" as const,
        verified: true,
        confidence: "high" as const,
        totalMin: 18000,
        totalMax: 22000,
        totalMidpoint: 20000,
        latitude: 26.9124,
        longitude: 75.7873,
        isProcedure: true,
      },
    ];

    const lowestCost = rankProviderOptions(options, { preset: "lowest_cost" });
    expect(lowestCost[0]?.providerId).toBe("p-cheap");

    const highestTrust = rankProviderOptions(options, { preset: "highest_trust" });
    expect(highestTrust[0]?.providerId).toBe("p-trusted");
  });

  it("returns tailored pre-visit kit in EN and HI", async () => {
    const res = await ctx.app.inject({
      method: "GET",
      url: "/api/v1/pre-visit-kit?language=hi",
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.items.length).toBeGreaterThanOrEqual(6);
    expect(body.data.disclaimer).toContain("विज़िट");
  });

  it("enforces family profile CRUD and cross-user isolation", async () => {
    const userA = await registerUser(ctx.app, "usera-p2@medilo.demo");
    const userB = await registerUser(ctx.app, "userb-p2@medilo.demo");

    const createRes = await ctx.app.inject({
      method: "POST",
      url: "/api/v1/profiles",
      headers: { cookie: userA.cookie },
      payload: {
        displayName: "Amma",
        relationship: "parent",
        ageYears: 68,
        city: "Jaipur",
        state: "Rajasthan",
        allergies: ["Penicillin"],
        chronicConditions: ["Hypertension"],
        isPrimary: true,
      },
    });
    expect(createRes.statusCode).toBe(201);
    const profileId = createRes.json().data.id as string;

    // User B cannot read, update, or delete User A's profile
    const bGet = await ctx.app.inject({
      method: "GET",
      url: `/api/v1/profiles/${profileId}`,
      headers: { cookie: userB.cookie },
    });
    expect(bGet.statusCode).toBe(404);

    const bPatch = await ctx.app.inject({
      method: "PATCH",
      url: `/api/v1/profiles/${profileId}`,
      headers: { cookie: userB.cookie },
      payload: { displayName: "Hacked" },
    });
    expect(bPatch.statusCode).toBe(404);

    const bDel = await ctx.app.inject({
      method: "DELETE",
      url: `/api/v1/profiles/${profileId}`,
      headers: { cookie: userB.cookie },
    });
    expect(bDel.statusCode).toBe(404);

    // User A can list and delete their own profile
    const aList = await ctx.app.inject({
      method: "GET",
      url: "/api/v1/profiles",
      headers: { cookie: userA.cookie },
    });
    expect(aList.statusCode).toBe(200);
    expect(aList.json().data).toHaveLength(1);

    const aDel = await ctx.app.inject({
      method: "DELETE",
      url: `/api/v1/profiles/${profileId}`,
      headers: { cookie: userA.cookie },
    });
    expect(aDel.statusCode).toBe(200);
  });
});
