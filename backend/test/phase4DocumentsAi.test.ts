import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parseBillLinesFromText, scrubPii } from "../src/services/documentParserService";
import { createTestContext, registerUser, type TestContext } from "./helpers";

describe("Phase 4 — Bill audit, PII scrubbing, report summary & SSE assistant", () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestContext();
  });

  afterAll(async () => {
    await ctx.close();
  });

  it("scrubs Aadhaar, PAN, phone, and email PII before parsing bill lines", () => {
    const raw =
      "Patient Aadhaar 1234 5678 9012 PAN ABCDE1234F Phone +91 9876543210 Email a@b.com\n" +
      "Specialist Consultation 800\n" +
      "CBC Lab Test 450\n" +
      "Total 1250";

    const scrubbed = scrubPii(raw);
    expect(scrubbed).not.toContain("1234 5678 9012");
    expect(scrubbed).not.toContain("ABCDE1234F");
    expect(scrubbed).not.toContain("9876543210");
    expect(scrubbed).not.toContain("a@b.com");

    const lines = parseBillLinesFromText(raw);
    expect(lines).toHaveLength(2);
    expect(lines[0]?.category).toBe("consultation");
    expect(lines[1]?.billedAmountInr).toBe(450);
  });

  it("audits a hospital bill and persists user-scoped bill audit", async () => {
    const user = await registerUser(ctx.app, "p4-bill@medilo.demo");
    const catRes = await ctx.app.inject({ method: "GET", url: "/api/v1/catalog" });
    const services = catRes.json().data.services as Array<{ id: string; slug: string }>;
    const cataract = services.find((s) => s.slug === "cataract-surgery") ?? services[0]!;

    const res = await ctx.app.inject({
      method: "POST",
      url: "/api/v1/bills/audit",
      headers: { cookie: user.cookie },
      payload: {
        serviceId: cataract.id,
        providerNameRaw: "City Care Hospital 9876543210",
        city: "Jaipur",
        totalBilledInr: 22000,
        rawText: "Surgeon Fee 12000\nIntraocular Lens 8000\nConsumables 2000",
        consentToAnonymizedShare: true,
      },
    });

    expect(res.statusCode).toBe(201);
    const data = res.json().data;
    expect(data.piiScrubbed).toBe(true);
    expect(data.providerNameRaw).toContain("[PHONE_REDACTED]");
    expect(data.extractedItems).toHaveLength(3);
  });

  it("summarizes medical report in EN/HI and flags red-flag clinical terms", async () => {
    const user = await registerUser(ctx.app, "p4-rep@medilo.demo");

    const res = await ctx.app.inject({
      method: "POST",
      url: "/api/v1/reports/summarize",
      headers: { cookie: user.cookie },
      payload: {
        reportType: "lab_report",
        rawText: "Troponin high critical value noted. Patient advised urgent cardiology review.",
        language: "hi",
      },
    });

    expect(res.statusCode).toBe(201);
    const data = res.json().data;
    expect(data.redFlagsDetected).toBe(true);
    expect(data.plainSummaryHi).toContain("112/108");
    expect(data.questionsForDoctor.length).toBeGreaterThanOrEqual(2);
  });

  it("streams SSE response with deterministic fallback when AI key is absent", async () => {
    const res = await ctx.app.inject({
      method: "POST",
      url: "/api/v1/assistant/stream",
      payload: {
        messages: [{ role: "user", content: "What should I ask before cataract surgery?" }],
        language: "en",
      },
    });

    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toContain("text/event-stream");
    expect(res.body).toContain("data: [DONE]");
  });
});
