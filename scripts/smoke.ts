import { DEMO_PATIENT_ACCOUNT } from "../packages/shared/src/brand";

interface JsonResponse<T> {
  data?: T;
  error?: { code?: string; message?: string };
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(`SMOKE FAILED: ${message}`);
  }
}

async function fetchCheck(
  baseUrl: string,
  path: string,
  init?: RequestInit,
): Promise<{ status: number; headers: Headers; text: string; ms: number }> {
  const start = Date.now();
  const res = await fetch(`${baseUrl}${path}`, {
    redirect: "manual",
    ...init,
  });
  const text = await res.text();
  return { status: res.status, headers: res.headers, text, ms: Date.now() - start };
}

function extractSessionCookie(headers: Headers): string | null {
  const cookies = headers.getSetCookie?.() ?? [];
  for (const raw of cookies) {
    if (raw.startsWith("medilo_session=")) {
      return raw.split(";")[0] ?? null;
    }
  }
  const single = headers.get("set-cookie");
  if (single && single.includes("medilo_session=")) {
    const match = single.match(/medilo_session=[^;]+/);
    return match?.[0] ?? null;
  }
  return null;
}

async function run(): Promise<void> {
  const rawArg = process.argv[2] || "http://127.0.0.1:3000";
  const baseUrl = rawArg.replace(/\/$/, "");
  console.log(`[smoke] testing ${baseUrl}`);

  const pages = [
    "/",
    "/providers",
    "/estimator",
    "/assistant",
    "/emergency",
    "/schemes",
    "/bill-review",
    "/profile",
    "/login",
    "/privacy",
    "/manifest.webmanifest",
    "/sw.js",
    "/offline-emergency.json",
  ];
  for (const page of pages) {
    const res = await fetchCheck(baseUrl, page);
    assert(res.status === 200, `${page} returned HTTP ${res.status}`);
    console.log(`  PASS GET ${page} -> ${res.status} (${res.ms}ms)`);
  }

  const health = await fetchCheck(baseUrl, "/api/v1/health");
  assert(health.status === 200, `/api/v1/health returned HTTP ${health.status}: ${health.text}`);
  const healthJson = JSON.parse(health.text) as JsonResponse<{
    status: string;
    database: string;
    version: string;
    assistant: string;
  }>;
  assert(healthJson.data?.status === "ok", "health status not ok");
  assert(healthJson.data?.database === "ok", "health database not ok");
  console.log(
    `  PASS GET /api/v1/health -> db=${healthJson.data.database}, version=${healthJson.data.version}, assistant=${healthJson.data.assistant} (${health.ms}ms)`,
  );

  const catalog = await fetchCheck(baseUrl, "/api/v1/catalog");
  assert(catalog.status === 200, `/api/v1/catalog returned HTTP ${catalog.status}`);
  const catalogJson = JSON.parse(catalog.text) as JsonResponse<{
    cities: string[];
    services: Array<{ id: string; slug: string; name: string }>;
  }>;
  const services = catalogJson.data?.services ?? [];
  const cities = catalogJson.data?.cities ?? [];
  assert(services.length >= 20, `expected >= 20 services, got ${services.length}`);
  assert(cities.length >= 8, `expected >= 8 cities, got ${cities.length}`);
  console.log(
    `  PASS GET /api/v1/catalog -> ${services.length} services, ${cities.length} cities (${catalog.ms}ms)`,
  );

  const cataract = services.find((s) => s.slug === "cataract-surgery");
  assert(cataract, "cataract-surgery not found in catalog");

  const estimate = await fetchCheck(
    baseUrl,
    `/api/v1/estimates?serviceId=${encodeURIComponent(cataract.id)}&city=Jaipur`,
  );
  assert(estimate.status === 200, `/api/v1/estimates returned HTTP ${estimate.status}`);
  const estimateJson = JSON.parse(estimate.text) as JsonResponse<{
    options: Array<{ providerId: string; providerName: string; items: unknown[]; totalMin: number; totalMax: number }>;
  }>;
  const options = estimateJson.data?.options ?? [];
  assert(options.length >= 1, "estimator returned 0 options for cataract-surgery in Jaipur");
  assert((options[0]?.items?.length ?? 0) >= 2, "estimator did not return itemised breakdown");
  console.log(
    `  PASS GET /api/v1/estimates -> ${options.length} providers, top=${options[0]!.providerName} (${estimate.ms}ms)`,
  );

  // Phase 2: Weighted ranking + hidden non-bill costs
  const rankRes = await fetchCheck(baseUrl, "/api/v1/estimates/rank", {
    method: "POST",
    headers: { "content-type": "application/json", origin: baseUrl },
    body: JSON.stringify({
      serviceId: cataract.id,
      city: "Jaipur",
      preferences: { preset: "balanced" },
      lat: 26.9124,
      lng: 75.7873,
    }),
  });
  assert(rankRes.status === 200, `/api/v1/estimates/rank returned HTTP ${rankRes.status}: ${rankRes.text}`);
  const rankJson = JSON.parse(rankRes.text) as JsonResponse<{ ranked: unknown[] }>;
  assert((rankJson.data?.ranked?.length ?? 0) >= 1, "rank returned 0 items");
  console.log(`  PASS POST /api/v1/estimates/rank -> ${rankJson.data!.ranked.length} ranked (${rankRes.ms}ms)`);

  // Phase 3: ML quantile predictor (P25/P50/P75)
  const predictRes = await fetchCheck(baseUrl, "/api/v1/estimates/predict", {
    method: "POST",
    headers: { "content-type": "application/json", origin: baseUrl },
    body: JSON.stringify({
      serviceId: cataract.id,
      city: "Jaipur",
      roomCategory: "general",
      providerType: "hospital",
    }),
  });
  assert(predictRes.status === 200, `/api/v1/estimates/predict returned HTTP ${predictRes.status}: ${predictRes.text}`);
  const predictJson = JSON.parse(predictRes.text) as JsonResponse<{ p25Inr: number; p50Inr: number; p75Inr: number }>;
  assert(predictJson.data && predictJson.data.p25Inr <= predictJson.data.p50Inr, "invalid ML quantiles");
  console.log(`  PASS POST /api/v1/estimates/predict -> P50=INR ${predictJson.data.p50Inr} (${predictRes.ms}ms)`);

  // Phase 3: Emergency SOS API
  const emergencyRes = await fetchCheck(baseUrl, "/api/v1/emergency?city=Jaipur");
  assert(emergencyRes.status === 200, `/api/v1/emergency returned HTTP ${emergencyRes.status}`);
  const emergencyJson = JSON.parse(emergencyRes.text) as JsonResponse<{ helplines: unknown[]; facilities: unknown[] }>;
  assert((emergencyJson.data?.helplines?.length ?? 0) >= 3, "missing emergency helplines");
  console.log(`  PASS GET /api/v1/emergency -> ${emergencyJson.data!.helplines.length} helplines, ${emergencyJson.data!.facilities.length} hospitals (${emergencyRes.ms}ms)`);

  // Phase 3: Govt Scheme Matcher API
  const schemesRes = await fetchCheck(baseUrl, "/api/v1/schemes/match", {
    method: "POST",
    headers: { "content-type": "application/json", origin: baseUrl },
    body: JSON.stringify({ ageYears: 72, isBplOrRationCardHolder: true }),
  });
  assert(schemesRes.status === 200, `/api/v1/schemes/match returned HTTP ${schemesRes.status}: ${schemesRes.text}`);
  const schemesJson = JSON.parse(schemesRes.text) as JsonResponse<{ matches: unknown[] }>;
  assert((schemesJson.data?.matches?.length ?? 0) >= 4, "expected >= 4 matched schemes");
  console.log(`  PASS POST /api/v1/schemes/match -> ${schemesJson.data!.matches.length} schemes (${schemesRes.ms}ms)`);

  const assistantStatus = await fetchCheck(baseUrl, "/api/v1/assistant/status");
  assert(assistantStatus.status === 200, `/api/v1/assistant/status returned ${assistantStatus.status}`);
  const assistantJson = JSON.parse(assistantStatus.text) as JsonResponse<{ mode: string }>;
  console.log(`  PASS GET /api/v1/assistant/status -> mode=${assistantJson.data?.mode} (${assistantStatus.ms}ms)`);

  const loginRes = await fetchCheck(baseUrl, "/api/v1/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json", origin: baseUrl },
    body: JSON.stringify({
      email: DEMO_PATIENT_ACCOUNT.email,
      password: DEMO_PATIENT_ACCOUNT.password,
    }),
  });
  assert(loginRes.status === 200, `patient login returned HTTP ${loginRes.status}: ${loginRes.text}`);
  const cookie = extractSessionCookie(loginRes.headers);
  assert(cookie, "patient login did not set medilo_session cookie");

  const meRes = await fetchCheck(baseUrl, "/api/v1/auth/me", {
    headers: { cookie },
  });
  assert(meRes.status === 200, `/api/v1/auth/me returned HTTP ${meRes.status}`);
  const meJson = JSON.parse(meRes.text) as JsonResponse<{ user: { email: string } | null }>;
  assert(meJson.data?.user?.email === DEMO_PATIENT_ACCOUNT.email, "session user email mismatch");
  console.log(`  PASS POST /api/v1/auth/login + GET /api/v1/auth/me -> ${meJson.data.user.email} (${loginRes.ms}ms)`);

  // Phase 4: Synthetic Bill Audit (authenticated)
  const billRes = await fetchCheck(baseUrl, "/api/v1/bills/audit", {
    method: "POST",
    headers: { "content-type": "application/json", cookie, origin: baseUrl },
    body: JSON.stringify({
      serviceId: cataract.id,
      providerNameRaw: "Synthetic Smoke Clinic",
      city: "Jaipur",
      totalBilledInr: 18500,
      rawText: "Consultation 800\nBiometry 1200\nCataract Package 16500",
      consentToAnonymizedShare: false,
    }),
  });
  assert(billRes.status === 201, `/api/v1/bills/audit returned HTTP ${billRes.status}: ${billRes.text}`);
  const billJson = JSON.parse(billRes.text) as JsonResponse<{ id: string; extractedItems: unknown[] }>;
  assert((billJson.data?.extractedItems?.length ?? 0) === 3, "expected 3 parsed bill line items");
  console.log(`  PASS POST /api/v1/bills/audit -> ${billJson.data!.extractedItems.length} items (${billRes.ms}ms)`);

  // Phase 5: Crowdsourced submission (patient) + Admin moderation
  const subRes = await fetchCheck(baseUrl, "/api/v1/submissions", {
    method: "POST",
    headers: { "content-type": "application/json", cookie, origin: baseUrl },
    body: JSON.stringify({
      providerId: options[0]!.providerId,
      serviceId: cataract.id,
      city: "Jaipur",
      reportedTotalInr: 19000,
      consentAnonymized: true,
    }),
  });
  assert(subRes.status === 201, `/api/v1/submissions returned HTTP ${subRes.status}: ${subRes.text}`);
  const subJson = JSON.parse(subRes.text) as JsonResponse<{ id: string; status: string }>;
  console.log(`  PASS POST /api/v1/submissions -> status=${subJson.data!.status} (${subRes.ms}ms)`);

  const logoutRes = await fetchCheck(baseUrl, "/api/v1/auth/logout", {
    method: "POST",
    headers: { cookie, origin: baseUrl },
  });
  assert(logoutRes.status === 200, `logout returned HTTP ${logoutRes.status}`);
  console.log(`  PASS POST /api/v1/auth/logout -> ${logoutRes.status} (${logoutRes.ms}ms)`);

  const anonAdmin = await fetchCheck(baseUrl, "/api/v1/admin/stats");
  assert(anonAdmin.status === 401, `expected anonymous /api/v1/admin/stats -> 401, got ${anonAdmin.status}`);
  console.log(`  PASS GET /api/v1/admin/stats (anon) -> 401 (${anonAdmin.ms}ms)`);

  // Optional admin moderation check when SEED_ADMIN_PASSWORD or local default is available
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || "AdminDemo!2026";
  const adminLogin = await fetchCheck(baseUrl, "/api/v1/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json", origin: baseUrl },
    body: JSON.stringify({ email: "admin@medilo.demo", password: adminPassword }),
  });
  if (adminLogin.status === 200) {
    const adminCookie = extractSessionCookie(adminLogin.headers);
    assert(adminCookie, "admin login did not set cookie");
    const modRes = await fetchCheck(baseUrl, `/api/v1/admin/submissions/${subJson.data!.id}/moderate`, {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie: adminCookie, origin: baseUrl },
      body: JSON.stringify({ status: "approved", moderationNote: "Verified by smoke test" }),
    });
    assert(modRes.status === 200, `admin moderate returned HTTP ${modRes.status}: ${modRes.text}`);
    console.log(`  PASS PATCH /api/v1/admin/submissions/:id/moderate -> approved (${modRes.ms}ms)`);
  }

  console.log("[smoke] ALL CHECKS PASSED");
}

run().catch((err) => {
  console.error("[smoke]", err instanceof Error ? err.message : err);
  process.exit(1);
});
