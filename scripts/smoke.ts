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
    options: Array<{ providerName: string; items: unknown[]; totalMin: number; totalMax: number }>;
  }>;
  const options = estimateJson.data?.options ?? [];
  assert(options.length >= 1, "estimator returned 0 options for cataract-surgery in Jaipur");
  assert((options[0]?.items?.length ?? 0) >= 2, "estimator did not return itemised breakdown");
  console.log(
    `  PASS GET /api/v1/estimates -> ${options.length} providers, top=${options[0]!.providerName} (${estimate.ms}ms)`,
  );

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

  const logoutRes = await fetchCheck(baseUrl, "/api/v1/auth/logout", {
    method: "POST",
    headers: { cookie, origin: baseUrl },
  });
  assert(logoutRes.status === 200, `logout returned HTTP ${logoutRes.status}`);
  console.log(`  PASS POST /api/v1/auth/logout -> ${logoutRes.status} (${logoutRes.ms}ms)`);

  const anonAdmin = await fetchCheck(baseUrl, "/api/v1/admin/stats");
  assert(anonAdmin.status === 401, `expected anonymous /api/v1/admin/stats -> 401, got ${anonAdmin.status}`);
  console.log(`  PASS GET /api/v1/admin/stats (anon) -> 401 (${anonAdmin.ms}ms)`);

  console.log("[smoke] ALL CHECKS PASSED");
}

run().catch((err) => {
  console.error("[smoke]", err instanceof Error ? err.message : err);
  process.exit(1);
});
