import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type {
  AdminPricingRecord,
  AdminProvider,
  AdminService,
  AdminSource,
  AdminStats,
  ApiErrorBody,
  ApiSuccess,
  AppointmentDto,
  AssistantReply,
  AssistantStatus,
  AuditEventDto,
  CarePlanDetail,
  CatalogResponse,
  EstimateResponse,
  ExpenseDto,
  GuideResponse,
  ProviderDetail,
  ProviderSummary,
  ReminderDto,
  SavedProviderDto,
} from "@medilo/shared";
import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  DEMO_PATIENT_EMAIL,
  DEMO_PATIENT_PASSWORD,
  TEST_PASSWORD,
  createTestContext,
  login,
  registerUser,
  type TestContext,
} from "./helpers";

let ctx: TestContext;
let app: FastifyInstance;
let catalog: CatalogResponse;

function serviceId(slug: string): string {
  const found = catalog.services.find((service) => service.slug === slug);
  if (!found) throw new Error(`Missing seeded service: ${slug}`);
  return found.id;
}

function specialtyId(slug: string): string {
  const found = catalog.specialties.find((specialty) => specialty.slug === slug);
  if (!found) throw new Error(`Missing seeded specialty: ${slug}`);
  return found.id;
}

beforeAll(async () => {
  ctx = await createTestContext();
  app = ctx.app;
  const response = await app.inject({ method: "GET", url: "/api/v1/catalog" });
  catalog = (response.json() as ApiSuccess<CatalogResponse>).data;
});

afterAll(async () => {
  await ctx.close();
});

describe("health and public catalog", () => {
  it("reports API, database and honest assistant availability", async () => {
    const response = await app.inject({ method: "GET", url: "/api/v1/health" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      data: { status: "ok", database: "ok", assistant: "unavailable" },
    });
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expect(response.headers["cache-control"]).toBe("no-store");
  });

  it("returns a catalog with all seeded cities and services", async () => {
    expect(catalog.cities).toHaveLength(8);
    expect(catalog.cities).toContain("Jaipur");
    expect(catalog.cities).toContain("Patna");
    expect(catalog.services).toHaveLength(26);
    expect(catalog.sources).toHaveLength(3);
    expect(catalog.sources.every((source) => source.type === "synthetic_demo" && source.isDemo)).toBe(true);
    expect(catalog.specialties.length).toBeGreaterThanOrEqual(10);
  });
});

describe("provider discovery", () => {
  it("paginates and filters providers by city, specialty and service", async () => {
    const page = await app.inject({ method: "GET", url: "/api/v1/providers?city=Jaipur&pageSize=2" });
    expect(page.statusCode).toBe(200);
    const pageBody = page.json() as ApiSuccess<ProviderSummary[]>;
    expect(pageBody.data).toHaveLength(2);
    expect(pageBody.meta).toEqual({ page: 1, pageSize: 2, total: 5, totalPages: 3 });
    expect(pageBody.data[0]!.specialties.length).toBeGreaterThan(0);

    const eye = await app.inject({
      method: "GET",
      url: "/api/v1/providers?city=Jaipur&specialty=ophthalmology",
    });
    const eyeBody = eye.json() as ApiSuccess<ProviderSummary[]>;
    expect(eyeBody.meta?.total).toBe(3);

    const cataract = await app.inject({
      method: "GET",
      url: `/api/v1/providers?city=Jaipur&serviceId=${serviceId("cataract-surgery")}`,
    });
    const cataractBody = cataract.json() as ApiSuccess<ProviderSummary[]>;
    expect(cataractBody.data.map((item) => item.slug).sort()).toEqual([
      "arogya-care-hospital",
      "pink-city-eye-hospital",
    ]);
    expect(cataractBody.data.every((item) => item.indicativeFrom !== null)).toBe(true);
  });

  it("filters by indicative cost and sorts by distance when location is provided", async () => {
    const expensive = await app.inject({
      method: "GET",
      url: "/api/v1/providers?city=Jaipur&minCost=100000",
    });
    expect((expensive.json() as ApiSuccess<ProviderSummary[]>).meta?.total).toBe(2);

    const nearby = await app.inject({
      method: "GET",
      url: "/api/v1/providers?city=Jaipur&lat=26.9124&lng=75.7873&radiusKm=2&sort=distance",
    });
    const nearbyBody = nearby.json() as ApiSuccess<ProviderSummary[]>;
    expect(nearbyBody.data).toHaveLength(1);
    expect(nearbyBody.data[0]!.slug).toBe("arogya-care-hospital");
    expect(nearbyBody.data[0]!.distanceKm).toBeCloseTo(0, 1);
  });

  it("validates query input and treats search text as data", async () => {
    const tooLarge = await app.inject({ method: "GET", url: "/api/v1/providers?pageSize=51" });
    expect(tooLarge.statusCode).toBe(400);
    expect((tooLarge.json() as ApiErrorBody).error.code).toBe("VALIDATION_ERROR");

    const halfLocation = await app.inject({ method: "GET", url: "/api/v1/providers?lat=26.9" });
    expect(halfLocation.statusCode).toBe(400);

    const badRange = await app.inject({
      method: "GET",
      url: "/api/v1/providers?minCost=5000&maxCost=100",
    });
    expect(badRange.statusCode).toBe(400);

    const injection = await app.inject({
      method: "GET",
      url: `/api/v1/providers?q=${encodeURIComponent("' OR 1=1 --")}`,
    });
    expect(injection.statusCode).toBe(200);
    expect((injection.json() as ApiSuccess<ProviderSummary[]>).meta?.total).toBe(0);
  });

  it("returns provider detail with pricing provenance and 404 for unknown slugs", async () => {
    const detail = await app.inject({
      method: "GET",
      url: "/api/v1/providers/pink-city-eye-hospital",
    });
    expect(detail.statusCode).toBe(200);
    const provider = (detail.json() as ApiSuccess<ProviderDetail>).data;
    expect(provider.isDemo).toBe(true);
    expect(provider.verified).toBe(false);
    expect(provider.lastUpdatedAt).not.toBeNull();
    const cataract = provider.services.find((entry) => entry.service.slug === "cataract-surgery");
    expect(cataract?.pricing.length).toBeGreaterThan(0);
    expect(cataract?.pricing[0]?.source.isDemo).toBe(true);
    expect(cataract?.pricing[0]?.effectiveFrom).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    const missing = await app.inject({ method: "GET", url: "/api/v1/providers/not-a-real-provider" });
    expect(missing.statusCode).toBe(404);
    expect((missing.json() as ApiErrorBody).error.code).toBe("NOT_FOUND");
  });
});

describe("cost estimator API", () => {
  it("returns an itemised, sourced estimate for cataract surgery in Jaipur", async () => {
    const response = await app.inject({
      method: "GET",
      url: `/api/v1/estimates?serviceId=${serviceId("cataract-surgery")}&city=Jaipur`,
    });
    expect(response.statusCode).toBe(200);
    const estimate = (response.json() as ApiSuccess<EstimateResponse>).data;
    expect(estimate.options).toHaveLength(2);
    expect(estimate.options[0]).toMatchObject({
      providerName: "Pink City Eye Hospital",
      totalMin: 21200,
      totalMax: 43200,
      confidence: "high",
      recommended: true,
      missingComponents: [],
    });
    expect(estimate.options[0]!.items.map((item) => item.category)).toEqual([
      "procedure",
      "consultation",
      "diagnostic",
      "medicine",
      "follow_up",
    ]);
    expect(estimate.options[1]).toMatchObject({
      providerName: "Arogya Care Hospital",
      totalMin: 24650,
      totalMax: 48100,
      missingComponents: [],
    });
    expect(estimate.citySummary?.providerCount).toBe(2);
    expect(estimate.comparison).toHaveLength(2);
    expect(estimate.disclaimer).toContain("Indicative only");
    expect(estimate.options[0]!.sources[0]!.isDemo).toBe(true);
    expect(estimate.options[0]!.quoteLabel).toBe("Synthetic sample quote");
    expect(estimate.cityTier.tier).toBe("tier_2");
    expect(estimate.publicReference.label).toBe("Public reference (PM-JAY HBP 2022 / CGHS 2025)");
    expect(estimate.publicReference.verificationStatus).toBe("verified");
    expect(estimate.publicReference.pmjay?.procedureCode).toBe("SE020A");
    expect(estimate.publicReference.cghs?.procedureCode).toBe("OP100");
    expect(estimate.publicReference.items.length).toBeGreaterThanOrEqual(4);
    expect(estimate.privateAssumption.label).toBe(
      "Indicative private estimate (assumed multiplier 2.2x, synthetic)",
    );
    expect(estimate.privateAssumption.isAssumption).toBe(true);
  });

  it("applies room category pricing and reports missing components honestly", async () => {
    const privateRoom = await app.inject({
      method: "GET",
      url: `/api/v1/estimates?serviceId=${serviceId("normal-delivery")}&city=Lucknow&roomCategory=private`,
    });
    const privateEstimate = (privateRoom.json() as ApiSuccess<EstimateResponse>).data;
    expect(privateEstimate.options).toHaveLength(1);
    expect(privateEstimate.options[0]).toMatchObject({
      providerName: "Awadh Women's Hospital",
      totalMin: 48700,
      totalMax: 76300,
      quoteLabel: "Synthetic sample quote",
    });
    expect(privateEstimate.assumptions.join(" ")).toContain("private room");

    const coimbatore = await app.inject({
      method: "GET",
      url: `/api/v1/estimates?serviceId=${serviceId("normal-delivery")}&city=Coimbatore`,
    });
    const partial = (coimbatore.json() as ApiSuccess<EstimateResponse>).data.options[0]!;
    expect(partial.providerName).toBe("Kongu Women's Clinic");
    expect(partial.missingComponents).toEqual(["Follow-up visit"]);
    expect(partial.confidence).toBe("medium");
    expect(partial.items.find((item) => item.serviceName === "Follow-up visit")?.available).toBe(false);

    const clinicsOnly = await app.inject({
      method: "GET",
      url: `/api/v1/estimates?serviceId=${serviceId("cataract-surgery")}&city=Jaipur&providerType=clinic`,
    });
    const empty = (clinicsOnly.json() as ApiSuccess<EstimateResponse>).data;
    expect(empty.options).toEqual([]);
    expect(empty.citySummary).toBeNull();
    // Even with zero provider sample quotes, verified public reference + private assumption remain populated
    expect(empty.publicReference.totalNabhInr).toBeGreaterThan(0);
    expect(empty.privateAssumption.estimatedMidInr).toBeGreaterThan(0);
  });

  it("returns an itemized official reference estimate for every supported (city, serviceSlug) pair and marks UNVERIFIED gaps", async () => {
    const coreServices = catalog.services.filter((s) => s.category !== "medicine");
    expect(coreServices).toHaveLength(25);

    for (const city of catalog.cities) {
      for (const svc of coreServices) {
        const res = await app.inject({
          method: "GET",
          url: `/api/v1/estimates?serviceSlug=${encodeURIComponent(svc.slug)}&city=${encodeURIComponent(city)}`,
        });
        expect(res.statusCode).toBe(200);
        const body = (res.json() as ApiSuccess<EstimateResponse>).data;
        expect(body.cityTier.tier).toBe("tier_2");
        expect(body.publicReference.label).toBe("Public reference (PM-JAY HBP 2022 / CGHS 2025)");
        expect(body.publicReference.items.length).toBeGreaterThanOrEqual(1);
        expect(body.publicReference.totalNabhInr).toBeGreaterThan(0);
        expect(body.privateAssumption.label).toBe(
          "Indicative private estimate (assumed multiplier 2.2x, synthetic)",
        );
        expect(body.privateAssumption.estimatedMidInr).toBeGreaterThan(0);
        for (const opt of body.options) {
          expect(opt.quoteLabel).toBe("Synthetic sample quote");
        }
      }
    }

    // Case-insensitive city matching via serviceSlug
    const lowerCity = await app.inject({
      method: "GET",
      url: "/api/v1/estimates?serviceSlug=appendectomy&city=jaipur",
    });
    expect(lowerCity.statusCode).toBe(200);
    const lowerData = (lowerCity.json() as ApiSuccess<EstimateResponse>).data;
    expect(lowerData.publicReference.pmjay?.procedureCode).toBe("SG017A");
    expect(lowerData.publicReference.cghs?.procedureCode).toBe("AG045");

    // Outpatient imaging is verified under CGHS 2025 while PM-JAY HBP 2022 standalone rate is UNVERIFIED
    const mriRes = await app.inject({
      method: "GET",
      url: `/api/v1/estimates?serviceId=${serviceId("mri-brain")}&city=Surat`,
    });
    const mri = (mriRes.json() as ApiSuccess<EstimateResponse>).data;
    expect(mri.publicReference.verificationStatus).toBe("partial_verified");
    expect(mri.publicReference.pmjay).toBeNull();
    expect(mri.publicReference.cghs?.procedureCode).toBe("RI089");

    // Unknown city and standalone medicines are honestly flagged UNVERIFIED
    const unknownCityRes = await app.inject({
      method: "GET",
      url: `/api/v1/estimates?serviceId=${serviceId("cataract-surgery")}&city=UnknownVille`,
    });
    const unknownCity = (unknownCityRes.json() as ApiSuccess<EstimateResponse>).data;
    expect(unknownCity.cityTier.tier).toBe("UNVERIFIED");
    expect(unknownCity.publicReference.verificationStatus).toBe("UNVERIFIED");
    expect(unknownCity.publicReference.totalNabhInr).toBeNull();
    expect(unknownCity.privateAssumption.estimatedMidInr).toBeNull();
  });

  it("rejects invalid estimate input", async () => {
    const badUuid = await app.inject({
      method: "GET",
      url: "/api/v1/estimates?serviceId=nope&city=Jaipur",
    });
    expect(badUuid.statusCode).toBe(400);
    const missing = await app.inject({
      method: "GET",
      url: `/api/v1/estimates?serviceId=${serviceId("cataract-surgery")}`,
    });
    expect(missing.statusCode).toBe(400);
    const missingBothServices = await app.inject({
      method: "GET",
      url: "/api/v1/estimates?city=Jaipur",
    });
    expect(missingBothServices.statusCode).toBe(400);
    const unknown = await app.inject({
      method: "GET",
      url: "/api/v1/estimates?serviceId=11111111-1111-4111-8111-111111111111&city=Jaipur",
    });
    expect(unknown.statusCode).toBe(404);
  });
});

describe("authentication and validation", () => {
  it("rejects invalid registration payloads with field-level errors", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      payload: { fullName: "A", email: "not-an-email", password: "short", consent: false },
    });
    expect(response.statusCode).toBe(400);
    const error = (response.json() as ApiErrorBody).error;
    expect(error.code).toBe("VALIDATION_ERROR");
    const fieldErrors = (error.details as { fieldErrors: Record<string, string[]> }).fieldErrors;
    expect(Object.keys(fieldErrors)).toEqual(
      expect.arrayContaining(["fullName", "email", "password", "consent"]),
    );
  });

  it("registers a patient, sets an httpOnly cookie, prevents duplicates and logs in/out", async () => {
    const registered = await registerUser(app, "Asha.Patient@Example.test", "Asha Patient");
    expect(registered.response.statusCode).toBe(201);
    const setCookie = registered.response.headers["set-cookie"];
    expect(String(setCookie)).toContain("HttpOnly");
    expect(String(setCookie)).toContain("SameSite=Lax");
    expect(registered.cookie).not.toBe("");

    const me = await app.inject({
      method: "GET",
      url: "/api/v1/auth/me",
      headers: { cookie: registered.cookie },
    });
    const meBody = me.json() as ApiSuccess<{ user: { email: string; role: string; isDemo: boolean } }>;
    expect(meBody.data.user).toMatchObject({
      email: "asha.patient@example.test",
      role: "patient",
      isDemo: false,
    });

    const duplicate = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      payload: {
        fullName: "Asha Again",
        email: "ASHA.PATIENT@example.test",
        password: TEST_PASSWORD,
        consent: true,
      },
    });
    expect(duplicate.statusCode).toBe(409);
    expect((duplicate.json() as ApiErrorBody).error.code).toBe("CONFLICT");

    const wrong = await login(app, "asha.patient@example.test", "WrongPassword!1");
    expect(wrong.response.statusCode).toBe(401);
    expect((wrong.response.json() as ApiErrorBody).error.message).toBe("Email or password is incorrect.");

    const ok = await login(app, "asha.patient@example.test", TEST_PASSWORD);
    expect(ok.response.statusCode).toBe(200);

    const logout = await app.inject({ method: "POST", url: "/api/v1/auth/logout" });
    expect(logout.statusCode).toBe(200);
    expect(String(logout.headers["set-cookie"])).toContain("medilo_session=;");
  });

  it("never lets patients access admin endpoints", async () => {
    const patient = await registerUser(app, "not.admin@example.test");
    const anonymous = await app.inject({ method: "GET", url: "/api/v1/admin/stats" });
    expect(anonymous.statusCode).toBe(401);
    const forbidden = await app.inject({
      method: "GET",
      url: "/api/v1/admin/stats",
      headers: { cookie: patient.cookie },
    });
    expect(forbidden.statusCode).toBe(403);
    expect((forbidden.json() as ApiErrorBody).error.code).toBe("FORBIDDEN");

    const createAttempt = await app.inject({
      method: "POST",
      url: "/api/v1/admin/pricing",
      headers: { cookie: patient.cookie },
      payload: {},
    });
    expect(createAttempt.statusCode).toBe(403);
  });
});

describe("admin management and audit trail", () => {
  let adminCookie = "";
  let createdProvider: AdminProvider;
  let createdService: AdminService;
  let createdSource: AdminSource;
  let createdPricing: AdminPricingRecord;

  beforeAll(async () => {
    const admin = await login(app, ADMIN_EMAIL, ADMIN_PASSWORD);
    expect(admin.response.statusCode).toBe(200);
    adminCookie = admin.cookie;
  });

  it("creates and updates a provider with audit logging and slug de-duplication", async () => {
    const payload = {
      name: "Ranchi Test Nursing Home",
      type: "clinic",
      description: "Admin-created synthetic provider used only in automated tests.",
      addressLine: "1 Test Lane, Lalpur",
      city: "Ranchi",
      state: "Jharkhand",
      pincode: "834001",
      latitude: 23.3441,
      longitude: 85.3096,
      phone: "+91 651 000 0000",
      website: "",
      specialtyIds: [specialtyId("general-medicine")],
      verified: false,
      active: true,
      isDemo: true,
    };
    const created = await app.inject({
      method: "POST",
      url: "/api/v1/admin/providers",
      headers: { cookie: adminCookie },
      payload,
    });
    expect(created.statusCode).toBe(201);
    createdProvider = (created.json() as ApiSuccess<AdminProvider>).data;
    expect(createdProvider.slug).toBe("ranchi-test-nursing-home");
    expect(createdProvider.specialtyNames).toEqual(["General Medicine"]);

    const duplicateName = await app.inject({
      method: "POST",
      url: "/api/v1/admin/providers",
      headers: { cookie: adminCookie },
      payload,
    });
    expect(duplicateName.statusCode).toBe(201);
    expect((duplicateName.json() as ApiSuccess<AdminProvider>).data.slug).toBe(
      "ranchi-test-nursing-home-2",
    );

    const invalidSpecialty = await app.inject({
      method: "POST",
      url: "/api/v1/admin/providers",
      headers: { cookie: adminCookie },
      payload: { ...payload, name: "Bad Specialty Clinic", specialtyIds: ["11111111-1111-4111-8111-111111111111"] },
    });
    expect(invalidSpecialty.statusCode).toBe(400);
    expect((invalidSpecialty.json() as ApiErrorBody).error.code).toBe("VALIDATION_ERROR");

    const badPincode = await app.inject({
      method: "POST",
      url: "/api/v1/admin/providers",
      headers: { cookie: adminCookie },
      payload: { ...payload, name: "Bad Pincode Clinic", pincode: "0123" },
    });
    expect(badPincode.statusCode).toBe(400);

    const patched = await app.inject({
      method: "PATCH",
      url: `/api/v1/admin/providers/${createdProvider.id}`,
      headers: { cookie: adminCookie },
      payload: { verified: true, specialtyIds: [specialtyId("general-medicine"), specialtyId("paediatrics")] },
    });
    expect(patched.statusCode).toBe(200);
    const patchedBody = (patched.json() as ApiSuccess<AdminProvider>).data;
    expect(patchedBody.verified).toBe(true);
    expect(patchedBody.isDemo).toBe(true);
    expect(patchedBody.specialtyIds).toHaveLength(2);

    // Regression: a partial PATCH must not reset unmentioned flags to schema defaults.
    const patchedAgain = await app.inject({
      method: "PATCH",
      url: `/api/v1/admin/providers/${createdProvider.id}`,
      headers: { cookie: adminCookie },
      payload: { description: "Updated synthetic description for the partial update test." },
    });
    expect(patchedAgain.statusCode).toBe(200);
    const patchedAgainBody = (patchedAgain.json() as ApiSuccess<AdminProvider>).data;
    expect(patchedAgainBody).toMatchObject({
      verified: true,
      active: true,
      isDemo: true,
      website: null,
      description: "Updated synthetic description for the partial update test.",
    });

    const publicSearch = await app.inject({ method: "GET", url: "/api/v1/providers?city=Ranchi" });
    expect((publicSearch.json() as ApiSuccess<ProviderSummary[]>).meta?.total).toBe(2);
  });

  it("creates a service and data source with generated slugs", async () => {
    const serviceResponse = await app.inject({
      method: "POST",
      url: "/api/v1/admin/services",
      headers: { cookie: adminCookie },
      payload: {
        name: "Test Health Package",
        category: "procedure",
        description: "Synthetic admin-created service for automated tests.",
        isDemo: true,
      },
    });
    expect(serviceResponse.statusCode).toBe(201);
    createdService = (serviceResponse.json() as ApiSuccess<AdminService>).data;
    expect(createdService.slug).toBe("test-health-package");

    const servicePatch = await app.inject({
      method: "PATCH",
      url: `/api/v1/admin/services/${createdService.id}`,
      headers: { cookie: adminCookie },
      payload: { description: "Updated synthetic service description for the partial update test." },
    });
    expect(servicePatch.statusCode).toBe(200);
    expect((servicePatch.json() as ApiSuccess<AdminService>).data).toMatchObject({
      isDemo: true,
      active: true,
      name: "Test Health Package",
    });

    const sourceResponse = await app.inject({
      method: "POST",
      url: "/api/v1/admin/sources",
      headers: { cookie: adminCookie },
      payload: {
        name: "Test admin source (demo)",
        publisher: "Automated test",
        type: "synthetic_demo",
        description: "Synthetic source created by an automated test. Not real data.",
        isDemo: true,
      },
    });
    expect(sourceResponse.statusCode).toBe(201);
    createdSource = (sourceResponse.json() as ApiSuccess<AdminSource>).data;
    expect(createdSource.isDemo).toBe(true);

    const nonDemoSource = await app.inject({
      method: "POST",
      url: "/api/v1/admin/sources",
      headers: { cookie: adminCookie },
      payload: {
        name: "Test non-demo source",
        publisher: "Automated test",
        type: "public_reference",
        description: "Synthetic source created to check that partial updates preserve isDemo.",
        isDemo: false,
      },
    });
    expect(nonDemoSource.statusCode).toBe(201);
    const nonDemoSourceBody = (nonDemoSource.json() as ApiSuccess<AdminSource>).data;
    const sourcePatch = await app.inject({
      method: "PATCH",
      url: `/api/v1/admin/sources/${nonDemoSourceBody.id}`,
      headers: { cookie: adminCookie },
      payload: { publisher: "Automated test (updated)" },
    });
    expect(sourcePatch.statusCode).toBe(200);
    expect((sourcePatch.json() as ApiSuccess<AdminSource>).data).toMatchObject({
      publisher: "Automated test (updated)",
      isDemo: false,
    });
  });

  it("validates pricing ranges and records create/update audit events", async () => {
    const basePayload = {
      providerId: createdProvider.id,
      serviceId: createdService.id,
      roomCategory: "",
      minPrice: 1000,
      maxPrice: 2000,
      confidence: "high",
      sourceId: createdSource.id,
      effectiveFrom: "2026-01-01",
      effectiveTo: "",
      notes: "Synthetic test price",
      active: true,
      isDemo: true,
    };

    const inverted = await app.inject({
      method: "POST",
      url: "/api/v1/admin/pricing",
      headers: { cookie: adminCookie },
      payload: { ...basePayload, minPrice: 5000, maxPrice: 1000 },
    });
    expect(inverted.statusCode).toBe(400);

    const badDates = await app.inject({
      method: "POST",
      url: "/api/v1/admin/pricing",
      headers: { cookie: adminCookie },
      payload: { ...basePayload, effectiveTo: "2025-12-31" },
    });
    expect(badDates.statusCode).toBe(400);

    const created = await app.inject({
      method: "POST",
      url: "/api/v1/admin/pricing",
      headers: { cookie: adminCookie },
      payload: basePayload,
    });
    expect(created.statusCode).toBe(201);
    createdPricing = (created.json() as ApiSuccess<AdminPricingRecord>).data;
    expect(createdPricing).toMatchObject({
      minPrice: 1000,
      maxPrice: 2000,
      roomCategory: null,
      sourceName: "Test admin source (demo)",
      providerName: "Ranchi Test Nursing Home",
    });

    const invalidPatch = await app.inject({
      method: "PATCH",
      url: `/api/v1/admin/pricing/${createdPricing.id}`,
      headers: { cookie: adminCookie },
      payload: { minPrice: 2500 },
    });
    expect(invalidPatch.statusCode).toBe(400);
    expect((invalidPatch.json() as ApiErrorBody).error.code).toBe("VALIDATION_ERROR");

    const patched = await app.inject({
      method: "PATCH",
      url: `/api/v1/admin/pricing/${createdPricing.id}`,
      headers: { cookie: adminCookie },
      payload: { maxPrice: 3000, notes: "Updated by test", isDemo: true },
    });
    expect(patched.statusCode).toBe(200);
    expect((patched.json() as ApiSuccess<AdminPricingRecord>).data).toMatchObject({
      minPrice: 1000,
      maxPrice: 3000,
      notes: "Updated by test",
    });

    const audit = await app.inject({
      method: "GET",
      url: "/api/v1/admin/audit?entityType=pricing&pageSize=50",
      headers: { cookie: adminCookie },
    });
    const auditBody = audit.json() as ApiSuccess<AuditEventDto[]>;
    const actions = auditBody.data.map((event) => event.action);
    expect(actions).toContain("pricing.create");
    expect(actions).toContain("pricing.update");
    const updateEvent = auditBody.data.find((event) => event.action === "pricing.update");
    expect(updateEvent?.actorName).toBe("Demo Admin");
    expect((updateEvent?.before as { maxPrice?: number })?.maxPrice).toBe(2000);
    expect((updateEvent?.after as { maxPrice?: number })?.maxPrice).toBe(3000);

    const stats = await app.inject({
      method: "GET",
      url: "/api/v1/admin/stats",
      headers: { cookie: adminCookie },
    });
    const statsBody = (stats.json() as ApiSuccess<AdminStats>).data;
    expect(statsBody.providers).toBeGreaterThanOrEqual(19);
    expect(statsBody.pricingRecords).toBeGreaterThan(104);
  });

  it("exposes admin-created prices through the public estimator only when active", async () => {
    const estimate = await app.inject({
      method: "GET",
      url: `/api/v1/estimates?serviceId=${createdService.id}&city=Ranchi`,
    });
    const estimateBody = (estimate.json() as ApiSuccess<EstimateResponse>).data;
    expect(estimateBody.options).toHaveLength(1);
    expect(estimateBody.options[0]).toMatchObject({ totalMin: 1000, totalMax: 3000 });
    expect(estimateBody.options[0]!.isDemo).toBe(true);

    await app.inject({
      method: "PATCH",
      url: `/api/v1/admin/pricing/${createdPricing.id}`,
      headers: { cookie: adminCookie },
      payload: { active: false },
    });
    const afterDeactivate = await app.inject({
      method: "GET",
      url: `/api/v1/estimates?serviceId=${createdService.id}&city=Ranchi`,
    });
    expect((afterDeactivate.json() as ApiSuccess<EstimateResponse>).data.options).toHaveLength(0);

    await app.inject({
      method: "PATCH",
      url: `/api/v1/admin/providers/${createdProvider.id}`,
      headers: { cookie: adminCookie },
      payload: { active: false },
    });
    const hidden = await app.inject({ method: "GET", url: "/api/v1/providers?city=Ranchi" });
    expect((hidden.json() as ApiSuccess<ProviderSummary[]>).meta?.total).toBe(1);
  });
});

describe("care plans are private to their owner", () => {
  let ownerCookie = "";
  let ownerPlan: CarePlanDetail;
  let appointmentId = "";
  let reminderId = "";

  it("requires authentication for all care-plan endpoints", async () => {
    const plans = await app.inject({ method: "GET", url: "/api/v1/care-plans" });
    expect(plans.statusCode).toBe(401);
    const saved = await app.inject({ method: "GET", url: "/api/v1/saved-providers" });
    expect(saved.statusCode).toBe(401);
  });

  it("lets a patient create a plan with appointments, expenses, reminders and saved providers", async () => {
    const owner = await registerUser(app, "plan.owner@example.test", "Plan Owner");
    ownerCookie = owner.cookie;

    const createPlan = await app.inject({
      method: "POST",
      url: "/api/v1/care-plans",
      headers: { cookie: ownerCookie },
      payload: { title: "Knee care plan", notes: "Synthetic test plan" },
    });
    expect(createPlan.statusCode).toBe(201);
    ownerPlan = (createPlan.json() as ApiSuccess<CarePlanDetail>).data;
    expect(ownerPlan.appointments).toEqual([]);

    const providers = await app.inject({ method: "GET", url: "/api/v1/providers?city=Jaipur&pageSize=1" });
    const providerId = (providers.json() as ApiSuccess<ProviderSummary[]>).data[0]!.id;

    const appointment = await app.inject({
      method: "POST",
      url: `/api/v1/care-plans/${ownerPlan.id}/appointments`,
      headers: { cookie: ownerCookie },
      payload: {
        title: "Orthopaedic consultation",
        scheduledAt: "2027-01-15T10:30:00.000Z",
        providerId,
        serviceId: serviceId("specialist-consultation"),
        notes: "Bring previous X-rays",
      },
    });
    expect(appointment.statusCode).toBe(201);
    const appointmentBody = (appointment.json() as ApiSuccess<AppointmentDto>).data;
    appointmentId = appointmentBody.id;
    expect(appointmentBody.providerName).toBe("Arogya Care Hospital");
    expect(appointmentBody.serviceName).toBe("Specialist consultation");

    const invalidDate = await app.inject({
      method: "POST",
      url: `/api/v1/care-plans/${ownerPlan.id}/appointments`,
      headers: { cookie: ownerCookie },
      payload: { title: "Bad date", scheduledAt: "tomorrow" },
    });
    expect(invalidDate.statusCode).toBe(400);

    const expense = await app.inject({
      method: "POST",
      url: `/api/v1/care-plans/${ownerPlan.id}/expenses`,
      headers: { cookie: ownerCookie },
      payload: {
        label: "Consultation fee",
        amount: 1500,
        category: "consultation",
        status: "planned",
        appointmentId,
      },
    });
    expect(expense.statusCode).toBe(201);
    const expenseId = (expense.json() as ApiSuccess<ExpenseDto>).data.id;

    const negativeExpense = await app.inject({
      method: "POST",
      url: `/api/v1/care-plans/${ownerPlan.id}/expenses`,
      headers: { cookie: ownerCookie },
      payload: { label: "Invalid", amount: -5 },
    });
    expect(negativeExpense.statusCode).toBe(400);

    const reminder = await app.inject({
      method: "POST",
      url: `/api/v1/care-plans/${ownerPlan.id}/reminders`,
      headers: { cookie: ownerCookie },
      payload: { title: "Carry X-ray reports", dueAt: "2027-01-14T09:00:00.000Z" },
    });
    expect(reminder.statusCode).toBe(201);
    reminderId = (reminder.json() as ApiSuccess<ReminderDto>).data.id;

    const paid = await app.inject({
      method: "PATCH",
      url: `/api/v1/expenses/${expenseId}`,
      headers: { cookie: ownerCookie },
      payload: { status: "paid" },
    });
    expect(paid.statusCode).toBe(200);

    const completed = await app.inject({
      method: "PATCH",
      url: `/api/v1/reminders/${reminderId}`,
      headers: { cookie: ownerCookie },
      payload: { completed: true },
    });
    expect(completed.statusCode).toBe(200);
    expect((completed.json() as ApiSuccess<ReminderDto>).data.completedAt).not.toBeNull();

    const detail = await app.inject({
      method: "GET",
      url: `/api/v1/care-plans/${ownerPlan.id}`,
      headers: { cookie: ownerCookie },
    });
    const detailBody = (detail.json() as ApiSuccess<CarePlanDetail>).data;
    expect(detailBody.appointments).toHaveLength(1);
    expect(detailBody.expenses).toHaveLength(1);
    expect(detailBody.reminders).toHaveLength(1);
    expect(detailBody.totals).toEqual({ planned: 0, paid: 1500, total: 1500 });

    const saved = await app.inject({
      method: "POST",
      url: "/api/v1/saved-providers",
      headers: { cookie: ownerCookie },
      payload: { providerId },
    });
    expect(saved.statusCode).toBe(201);
    expect((saved.json() as ApiSuccess<SavedProviderDto[]>).data).toHaveLength(1);

    const savedAgain = await app.inject({
      method: "POST",
      url: "/api/v1/saved-providers",
      headers: { cookie: ownerCookie },
      payload: { providerId },
    });
    expect((savedAgain.json() as ApiSuccess<SavedProviderDto[]>).data).toHaveLength(1);
  });

  it("hides every care-plan resource from another signed-in user", async () => {
    const other = await registerUser(app, "plan.other@example.test", "Other Patient");
    const headers = { cookie: other.cookie };

    const checks = await Promise.all([
      app.inject({ method: "GET", url: `/api/v1/care-plans/${ownerPlan.id}`, headers }),
      app.inject({
        method: "POST",
        url: `/api/v1/care-plans/${ownerPlan.id}/appointments`,
        headers,
        payload: { title: "Intrusion", scheduledAt: "2027-02-01T10:00:00.000Z" },
      }),
      app.inject({
        method: "POST",
        url: `/api/v1/care-plans/${ownerPlan.id}/expenses`,
        headers,
        payload: { label: "Intrusion", amount: 10 },
      }),
      app.inject({
        method: "PATCH",
        url: `/api/v1/appointments/${appointmentId}`,
        headers,
        payload: { title: "Hijacked" },
      }),
      app.inject({
        method: "DELETE",
        url: `/api/v1/reminders/${reminderId}`,
        headers,
      }),
      app.inject({ method: "DELETE", url: `/api/v1/care-plans/${ownerPlan.id}`, headers }),
    ]);
    for (const response of checks) {
      expect(response.statusCode).toBe(404);
      expect((response.json() as ApiErrorBody).error.code).toBe("NOT_FOUND");
    }

    const otherPlans = await app.inject({ method: "GET", url: "/api/v1/care-plans", headers });
    expect((otherPlans.json() as ApiSuccess<CarePlanDetail[]>).data).toEqual([]);
    const otherSaved = await app.inject({ method: "GET", url: "/api/v1/saved-providers", headers });
    expect((otherSaved.json() as ApiSuccess<SavedProviderDto[]>).data).toEqual([]);
  });

  it("clears care data and lets a self-registered user delete their account with password confirmation", async () => {
    const cleared = await app.inject({
      method: "DELETE",
      url: "/api/v1/auth/me/data",
      headers: { cookie: ownerCookie },
    });
    expect(cleared.statusCode).toBe(200);

    const plans = await app.inject({
      method: "GET",
      url: "/api/v1/care-plans",
      headers: { cookie: ownerCookie },
    });
    expect((plans.json() as ApiSuccess<CarePlanDetail[]>).data).toEqual([]);
    const saved = await app.inject({
      method: "GET",
      url: "/api/v1/saved-providers",
      headers: { cookie: ownerCookie },
    });
    expect((saved.json() as ApiSuccess<SavedProviderDto[]>).data).toEqual([]);

    const wrongPassword = await app.inject({
      method: "DELETE",
      url: "/api/v1/auth/me",
      headers: { cookie: ownerCookie },
      payload: { password: "WrongPassword!1", confirm: "DELETE" },
    });
    expect(wrongPassword.statusCode).toBe(401);

    const wrongConfirmation = await app.inject({
      method: "DELETE",
      url: "/api/v1/auth/me",
      headers: { cookie: ownerCookie },
      payload: { password: TEST_PASSWORD, confirm: "delete" },
    });
    expect(wrongConfirmation.statusCode).toBe(400);

    const deleted = await app.inject({
      method: "DELETE",
      url: "/api/v1/auth/me",
      headers: { cookie: ownerCookie },
      payload: { password: TEST_PASSWORD, confirm: "DELETE" },
    });
    expect(deleted.statusCode).toBe(200);

    const me = await app.inject({
      method: "GET",
      url: "/api/v1/auth/me",
      headers: { cookie: ownerCookie },
    });
    expect((me.json() as ApiSuccess<{ user: null }>).data.user).toBeNull();

    const relogin = await login(app, "plan.owner@example.test", TEST_PASSWORD);
    expect(relogin.response.statusCode).toBe(401);
  });

  it("protects seeded demo accounts from full deletion but allows clearing data", async () => {
    const demo = await login(app, DEMO_PATIENT_EMAIL, DEMO_PATIENT_PASSWORD);
    expect(demo.response.statusCode).toBe(200);
    const blocked = await app.inject({
      method: "DELETE",
      url: "/api/v1/auth/me",
      headers: { cookie: demo.cookie },
      payload: { password: DEMO_PATIENT_PASSWORD, confirm: "DELETE" },
    });
    expect(blocked.statusCode).toBe(403);
    expect((blocked.json() as ApiErrorBody).error.message).toContain("demo accounts");

    const seededPlans = await app.inject({
      method: "GET",
      url: "/api/v1/care-plans",
      headers: { cookie: demo.cookie },
    });
    const plans = (seededPlans.json() as ApiSuccess<CarePlanDetail[]>).data;
    expect(plans).toHaveLength(1);
    expect(plans[0]!.title).toContain("demo");
    expect(plans[0]!.appointments).toHaveLength(2);
    expect(plans[0]!.expenses).toHaveLength(3);
    expect(plans[0]!.reminders).toHaveLength(2);
  });
});

describe("assistant safety and honest unavailable state", () => {
  it("reports unavailable without credentials and never fakes an AI reply", async () => {
    const status = await app.inject({ method: "GET", url: "/api/v1/assistant/status" });
    expect((status.json() as ApiSuccess<AssistantStatus>).data).toMatchObject({
      available: false,
      mode: "unavailable",
      provider: null,
    });

    const reply = await app.inject({
      method: "POST",
      url: "/api/v1/assistant",
      payload: { messages: [{ role: "user", content: "Which specialist should I see for knee pain?" }], language: "en" },
    });
    expect(reply.statusCode).toBe(503);
    expect((reply.json() as ApiErrorBody).error.code).toBe("ASSISTANT_UNAVAILABLE");
  });

  it("returns deterministic emergency safety guidance even without an AI provider", async () => {
    const reply = await app.inject({
      method: "POST",
      url: "/api/v1/assistant",
      payload: {
        messages: [{ role: "user", content: "I have severe chest pain and breathlessness" }],
        language: "en",
      },
    });
    expect(reply.statusCode).toBe(200);
    const body = (reply.json() as ApiSuccess<AssistantReply>).data;
    expect(body).toMatchObject({ mode: "safety", emergencyNotice: true, provider: null });
    expect(body.answer).toContain("108");
  });

  it("provides a labelled, multilingual rule-based care guide", async () => {
    const english = await app.inject({
      method: "POST",
      url: "/api/v1/guide",
      payload: { query: "Blurred vision and cataract in one eye" },
    });
    const englishBody = (english.json() as ApiSuccess<GuideResponse>).data;
    expect(englishBody.matched[0]?.slug).toBe("ophthalmology");
    expect(englishBody.emergencyNotice).toBe(false);
    expect(englishBody.disclaimer).toContain("does not diagnose");

    const hindi = await app.inject({
      method: "POST",
      url: "/api/v1/guide",
      payload: { query: "मुझे सीने में दर्द और साँस लेने में तकलीफ है" },
    });
    const hindiBody = (hindi.json() as ApiSuccess<GuideResponse>).data;
    expect(hindiBody.matched.map((item) => item.slug)).toContain("cardiology");
    expect(hindiBody.emergencyNotice).toBe(true);
    expect(hindiBody.steps[0]).toContain("108");

    const fallback = await app.inject({
      method: "POST",
      url: "/api/v1/guide",
      payload: { query: "I am not sure what I need" },
    });
    expect((fallback.json() as ApiSuccess<GuideResponse>).data.matched[0]?.slug).toBe("general-medicine");

    const invalid = await app.inject({ method: "POST", url: "/api/v1/guide", payload: { query: "a" } });
    expect(invalid.statusCode).toBe(400);
  });

  it("validates assistant requests and returns 404 for unknown routes", async () => {
    const empty = await app.inject({
      method: "POST",
      url: "/api/v1/assistant",
      payload: { messages: [] },
    });
    expect(empty.statusCode).toBe(400);
    const notFound = await app.inject({ method: "GET", url: "/api/v1/does-not-exist" });
    expect(notFound.statusCode).toBe(404);
    expect((notFound.json() as ApiErrorBody).error.code).toBe("NOT_FOUND");
  });
});
