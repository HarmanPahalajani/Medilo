import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { evaluateOutlierScore } from "../src/services/submissionService";
import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  createTestContext,
  login,
  registerUser,
  type TestContext,
} from "./helpers";

describe("Phase 5 — IQR/MAD outlier moderation, audit trail, auth isolation & privacy", () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestContext();
  });

  afterAll(async () => {
    await ctx.close();
  });

  it("flags extreme prices via MAD/IQR and leaves normal prices pending", () => {
    const baseline = [15000, 16500, 17000, 18000, 19500];
    const normal = evaluateOutlierScore(baseline, 17500);
    expect(normal.isOutlier).toBe(false);

    const extreme = evaluateOutlierScore(baseline, 125000);
    expect(extreme.isOutlier).toBe(true);
    expect((extreme.madScore ?? 0) > 3.5).toBe(true);
  });

  it("routes crowdsourced outlier to admin queue, logs audit_events on moderation, and supports bulk tariff import", async () => {
    const patient = await registerUser(ctx.app, "p5-crowd@medilo.demo");
    const admin = await login(ctx.app, ADMIN_EMAIL, ADMIN_PASSWORD);

    const catRes = await ctx.app.inject({ method: "GET", url: "/api/v1/catalog" });
    const services = catRes.json().data.services as Array<{ id: string; slug: string }>;
    const provRes = await ctx.app.inject({ method: "GET", url: "/api/v1/providers" });
    const providers = provRes.json().data as Array<{ id: string; slug: string; city: string }>;

    const svc = services.find((s) => s.slug === "cataract-surgery") ?? services[0]!;
    const prov = providers[0]!;

    // Submit extreme outlier price
    const subRes = await ctx.app.inject({
      method: "POST",
      url: "/api/v1/submissions",
      headers: { cookie: patient.cookie },
      payload: {
        providerId: prov.id,
        serviceId: svc.id,
        city: prov.city,
        reportedTotalInr: 450000,
        consentAnonymized: true,
      },
    });
    expect(subRes.statusCode).toBe(201);
    const subId = subRes.json().data.id as string;
    expect(subRes.json().data.status).toBe("flagged_outlier");

    // Patient cannot access admin moderation or bulk import
    const patQueue = await ctx.app.inject({
      method: "GET",
      url: "/api/v1/admin/submissions",
      headers: { cookie: patient.cookie },
    });
    expect(patQueue.statusCode).toBe(403);

    // Anonymous gets 401
    const anonQueue = await ctx.app.inject({
      method: "GET",
      url: "/api/v1/admin/submissions",
    });
    expect(anonQueue.statusCode).toBe(401);

    // Admin moderates submission
    const modRes = await ctx.app.inject({
      method: "PATCH",
      url: `/api/v1/admin/submissions/${subId}/moderate`,
      headers: { cookie: admin.cookie },
      payload: { status: "rejected", moderationNote: "Confirmed extreme outlier" },
    });
    expect(modRes.statusCode).toBe(200);
    expect(modRes.json().data.status).toBe("rejected");

    // Admin bulk tariff import
    const importRes = await ctx.app.inject({
      method: "POST",
      url: "/api/v1/admin/tariffs/import",
      headers: { cookie: admin.cookie },
      payload: {
        rows: [
          {
            providerSlug: prov.slug,
            serviceSlug: svc.slug,
            minPrice: 14000,
            maxPrice: 19000,
            confidence: "high",
          },
        ],
      },
    });
    expect(importRes.statusCode).toBe(200);
    expect(importRes.json().data.imported).toBe(1);

    // Audit trail contains both events
    const auditRes = await ctx.app.inject({
      method: "GET",
      url: "/api/v1/admin/audit",
      headers: { cookie: admin.cookie },
    });
    expect(auditRes.statusCode).toBe(200);
    const actions = (auditRes.json().data as Array<{ action: string }>).map((e) => e.action);
    expect(actions).toContain("moderate_submission");
    expect(actions).toContain("bulk_import_tariffs");
  });

  it("enforces strict cross-user isolation on bills and reports and leaks no secrets in health", async () => {
    const userA = await registerUser(ctx.app, "p5-iso-a@medilo.demo");
    const userB = await registerUser(ctx.app, "p5-iso-b@medilo.demo");

    await ctx.app.inject({
      method: "POST",
      url: "/api/v1/bills/audit",
      headers: { cookie: userA.cookie },
      payload: { totalBilledInr: 5000, rawText: "CBC 500", consentToAnonymizedShare: false },
    });

    await ctx.app.inject({
      method: "POST",
      url: "/api/v1/reports/summarize",
      headers: { cookie: userA.cookie },
      payload: { reportType: "lab_report", rawText: "Hemoglobin 13.2 g/dL normal range." },
    });

    const bBills = await ctx.app.inject({
      method: "GET",
      url: "/api/v1/bills",
      headers: { cookie: userB.cookie },
    });
    expect(bBills.json().data).toHaveLength(0);

    const bReports = await ctx.app.inject({
      method: "GET",
      url: "/api/v1/reports",
      headers: { cookie: userB.cookie },
    });
    expect(bReports.json().data).toHaveLength(0);

    const health = await ctx.app.inject({ method: "GET", url: "/api/v1/health" });
    const rawHealth = health.body.toLowerCase();
    expect(rawHealth).not.toContain("password");
    expect(rawHealth).not.toContain("secret");
    expect(rawHealth).not.toContain("api_key");
  });
});
