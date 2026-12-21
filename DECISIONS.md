# DECISIONS

Permanent append-only architecture and product decision log.

## D-001 — Final product name "Medilo" and plain English route scheme
- Date: 2026-12-20
- Phase: Stage 0
- Status: Approved by user
- Context: Initial brief proposed keeping "Swasthya Setu" and transliterated Hindi routes; the final add-on retired "Swasthya Setu" and finalized the name **Medilo** with plain English routes centralised in `packages/shared`.
- Options considered: (A) Swasthya Setu + Hindi transliterated routes, (B) Medilo + plain English routes.
- Decision: Use **Medilo** everywhere user-facing with tagline `"Know the real cost of care."`, rename `@swasthya/*` → `@medilo/*` and demo emails to `@medilo.demo` in Phase 0, and centralise plain English route constants in `packages/shared`. Leave already-applied Drizzle migration filenames/comments untouched.
- Reason: User directive in Mission Brief add-on (`FINAL PRODUCT NAME = "MEDILO"`).
- Consequences: Phase 0 includes staged commits for UI copy, `@medilo/*` scope rename, `@medilo.demo` accounts, cookie/env/workspace renames, and a shared brand/routes module. Domain/Play Store/App Store/trademark availability remains UNVERIFIED (user to check).
- Evidence/Sources: Mission Brief add-on; repo search in `REPO_AUDIT.md`.
- Verified: Yes (decision recorded; implementation scheduled for Phase 0).

## D-002 — AI Studio runtime port separation (`API_PORT` vs `PORT`)
- Date: 2026-12-20
- Phase: Pre-Stage 0 (GitHub import migration)
- Status: Implemented
- Context: The AI Studio container sets `PORT=8080` in the process environment, causing Fastify (which previously read `process.env.PORT`) to fail with `EADDRINUSE` on `0.0.0.0:8080` while Next.js rewrites expected Fastify on port `4000`.
- Options considered: (A) Unset `PORT` in backend npm script (breaks PowerShell parity), (B) Read `API_PORT` (default `4000`) in `backend/src/config/env.ts`.
- Decision: Use `API_PORT` (default `4000`) in `backend/src/config/env.ts` and `.env.example`, keeping Next.js on port `3000`.
- Reason: Works identically on Windows PowerShell and Linux containers without adding shell-specific env overrides.
- Consequences: Note difference vs `README.md` (which still documents `PORT` = `4000`); update docs during Phase 0.
- Evidence/Sources: `backend/src/config/env.ts`, `.env.example`.
- Verified: Yes (`curl http://127.0.0.1:3000/api/v1/health` returned HTTP 200 after restart).

## D-003 — Minimal AI configuration (`AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL` only)
- Date: 2026-12-20
- Phase: Stage 1 Planning
- Status: Proposed (from add-on directive)
- Context: Add-on specifies keeping only `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL` and avoiding Muse/NVIDIA-specific or fallback provider env vars while ensuring graceful compatibility with OpenAI-compatible reasoning endpoints (e.g., Nemotron / NVIDIA / OpenAI).
- Options considered: (A) Multiple provider/fallback env vars, (B) Single generic OpenAI-compatible client driven by `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL` plus `backend/src/config/aiConfig.ts`.
- Decision: Use ONLY `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL`. Centralize timeouts, max tokens, temperature, and retries in `backend/src/config/aiConfig.ts`. Ensure exactly one `system` message first, omit unsupported reasoning params, ignore reasoning fields, stream SSE with non-streaming fallback, and return friendly localized errors on 400/401/404/429/5xx without exposing secrets or raw responses.
- Reason: Strict adherence to user add-on instructions and clean security hygiene.
- Consequences: Switching models/providers requires editing `.env` only; no code changes needed.
- Evidence/Sources: `Paste_December_20__2026_-_10_10PM_d33fb588`.
- Verified: Pending Phase 4 implementation.

## D-004 — Hybrid PostgreSQL client (PGlite + `pg`) & Hybrid Auth (Cookie + Bearer)
- Date: 2026-12-20
- Phase: Stage 1 Planning
- Status: Proposed
- Context: Local dev needs zero-setup embedded PGlite, production needs hosted PostgreSQL via `DATABASE_URL`, and Expo React Native mobile clients cannot rely on browser `HttpOnly` cookies like the Next.js web app.
- Options considered: (A) Separate SQLite for mobile/local, (B) Shared PostgreSQL dialect via PGlite locally + `node-postgres` (`pg`) when `DATABASE_URL` is set, plus hybrid Cookie (Web) + `Authorization: Bearer` (Mobile via `expo-secure-store`) auth.
- Decision: Select Option B. `auth-guards.ts` already parses both cookies and Bearer tokens; `/api/v1/auth/{login,register}` will return `{ user, token }` for mobile clients (or when `X-Client-Type: mobile` / `includeToken=true`) while continuing to set the `HttpOnly` cookie `medilo_session` for web.
- Reason: Reuses a single Drizzle PostgreSQL schema/migration history and preserves strict web XSS cookie isolation.
- Consequences: Needs `pg` + `@types/pg` in backend and explicit CSRF Origin checks on cookie-authenticated mutations.
- Evidence/Sources: `backend/src/db/client.ts`, `backend/src/lib/auth-guards.ts`, `npm view pg`.
- Verified: Pending Phase 0 implementation.

## D-005 — Pure-TypeScript ML Cost Predictor & Node Bill/Report OCR Pipeline
- Date: 2026-12-20
- Phase: Stage 1 Planning
- Status: Proposed
- Context: Need an explainable ML cost prediction model (P25/P50/P75) and hospital bill / lab report upload + OCR/PDF parsing in a Node.js/TypeScript backend without fragile Python sidecars or native binary system dependencies on Windows/Linux.
- Options considered: (A) Python FastAPI microservice with scikit-learn/PaddleOCR, (B) Pure-TypeScript Ridge + Empirical Quantile regression trained over seeded/crowdsourced price records + Node `tesseract.js` (`v7.0.0`), `pdf-parse` (`v2.4.5`), `sharp` (`v0.35.6`), and optional AI post-extraction structuring.
- Decision: Select Option B.
- Reason: Keeps `npm run dev` single-command cross-platform (Windows PowerShell + Linux), deterministic in Vitest, zero external binaries required, and cleanly separated from optional AI keys.
- Consequences: `tesseract.js` WASM OCR accuracy on blurry handwritten Indian bills is lower than cloud vision; mitigate with `sharp` preprocessing, editable extracted line items in UI, manual entry fallback, and clear confidence notices.
- Evidence/Sources: `npm view tesseract.js pdf-parse sharp`.
- Verified: Pending Phase 3–4 implementation.

## D-006 — Single-Container Deployment, Internal Loopback Port Constant & Cloud SQL `SQL_*` Parameters
- Date: 2026-12-20
- Phase: Phase 0
- Status: Approved by user
- Context: Deployment-First Amendment requires single-container deployment (one Starter Tier app), binding Next.js to the host-injected public port while keeping Fastify strictly internal on loopback, minimizing env vars, and provisioning Cloud SQL via AI Studio.
- Options considered: (A) Separate API + Web Cloud Run services (spends 2 Starter Tier slots), (B) Single container running Next.js on public port + Fastify on internal constant `127.0.0.1:4000`, using AI Studio's injected `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME` (and `SQL_ADMIN_*` for Drizzle Kit) with PGlite for local dev/tests.
- Decision: Select Option B. Remove `API_PORT` and `DATABASE_URL` in favor of internal loopback constant `4000` (`127.0.0.1:4000`) and Cloud SQL's structured `SQL_*` env parameters (falling back to `PGlite` when `SQL_HOST` is absent). Set `trustProxy: true`, forward real client IP via Next.js proxy, set strict CORS to public origin, and hardcode AI daily/per-IP caps as code constants.
- Reason: Meets Cloud SQL skill rules (`SQL_*` parameters required, `DATABASE_URL` forbidden), user's minimal-env preference, and single-container topology.
- Consequences: Root `package.json` uses a single Node supervisor (`start-prod.mjs`) for `"start"`; `cloudsql-setup` skill also links Firebase Auth alongside Cloud SQL while preserving Medilo password/Bearer auth for demo patient & mobile.
- Evidence/Sources: `cloudsql-setup/SKILL.md`, container `env` (`PORT=8080`, `DEFAULT_APP_PORT=3000`).
- Verified: Cloud SQL eligibility verified via `cloudsql.CheckFeatureEligibility` (`eligible: true`); deployment pending Phase 0 completion.

## D-007 — Verified Expo SDK 58 & Expo Go Compatibility Strategy
- Date: 2026-12-20
- Phase: Phase 0
- Status: Approved by user
- Context: User asked to verify the current Expo SDK version from official docs and identify which planned libraries work in both EAS Android `preview` APK and Expo Go.
- Options considered: (A) Pin older Expo SDK, (B) Target Expo SDK 58 (`58.1.4`), current stable release supported by Expo Go and aligned with workspace React `19.3.1`.
- Decision: Target Expo SDK 58 (`58.1.4`) with `com.medilo.app` (provisional). Core modules (`expo-router`, `expo-secure-store`, `expo-location`, `expo-notifications`, `expo-image-picker`, `expo-document-picker`, `expo-speech`, `async-storage`) work in both APK & Expo Go. `expo-speech-recognition` (`58.2.0`) requires a custom dev build / EAS APK and is NOT supported in Expo Go; guard it dynamically with text fallback in Expo Go.
- Reason: Guarantees zero crashes when judges scan the secondary Expo Go QR while delivering full features in the primary EAS APK.
- Consequences: Documented in `IMPLEMENTATION_PLAN.md` Section 6 and `docs/MOBILE_RELEASE.md`.
- Evidence/Sources: `docs.expo.dev` search & `npm view expo` (`58.1.4`, `sdk-57: 57.0.34`, `next: 59.0.5`).
- Verified: Yes (`npm view` and `docs.expo.dev` verified 2026-12-20).

## D-008 — Node 22 Firebase compatibility, isolated `package-lock.json` generation, and Cloud SQL RPC resolution
- Date: 2026-12-20
- Phase: Phase 0
- Status: Implemented
- Context: The container runs Node `v22.24.0` with a Bun-populated `node_modules/.bun` tree. `firebase@13.5.1` requires `node >=24.12.0`, `npm install --package-lock-only` crashed reading `webchannel-wrapper`'s `closure-net` devDependency inside `.bun`, and `cloudsql.UpdateSchema` invokes `npx drizzle-kit` from repo root where Bun workspace isolation left `drizzle-kit` only in `backend/node_modules/.bin/`.
- Decision: Pin `firebase@^12.10.0` (`frontend/package.json`) and `firebase-admin@^13.7.0` (`backend/package.json`), generate `package-lock.json` in an isolated temp directory containing only workspace `package.json` manifests (removing `bun.lock`), and symlink `drizzle-kit`, `drizzle-orm`, `dotenv`, `pg` into root `node_modules` for `cloudsql.UpdateSchema`. Keep `node_modules/.bun` untouched in the live container to avoid timeout-prone full reinstalls; clean `npm ci` works from the committed `package-lock.json`.
- Reason: Preserves fast deterministic builds on Node 22 while ensuring clean npm lockfile hygiene and functioning Cloud SQL schema RPCs.
- Consequences: `bun.lock` removed; `package-lock.json` (285KB) committed with zero `closure-net` references; all 15 Cloud SQL tables pushed & verified.
- Verified: Yes (`npm run typecheck`, `npm test` 35/35, `npm run build`, `cloudsql.UpdateSchema`, `cloudsql.ExecuteSql`, `npm run smoke` 16/16).

## D-009 — Retention of nullable `users.firebase_uid`, live URL verification, and build size reduction
- Date: 2026-12-20
- Phase: Phase 0 Close-out
- Status: Implemented & Verified Live
- Context: User asked why `users.firebase_uid` was added in `0003_opposite_zombie.sql` when the app uses `jose` cookie + Bearer auth, and publishing previously failed the 250 MB build limit.
- Decision:
  1. Keep `users.firebase_uid` as a nullable, unique column (`NULL` and unused for all email/password, demo, and mobile `jose` Bearer users). It exists solely because AI Studio's `cloudsql-setup` integration provisions Firebase Auth OAuth (`firebase-applet-config.json` + `/api/v1/auth/firebase` Google Sign-In button on `/login`). Primary auth remains `jose` HttpOnly cookie (web) + Bearer JWT (mobile).
  2. Keep `bun.lock` in `.gitignore` so the preview container retains fast restarts without committing Bun's lockfile; `package-lock.json` remains the committed lockfile for `npm ci`.
  3. Keep Next.js source maps and Turbopack disk caches disabled (`scripts/clean-next-build.mjs`), replace `firebase` umbrella with `@firebase/app` + `@firebase/auth`, drop unused `zod` from frontend, and move `@electric-sql/pglite` to `devDependencies` with lazy `createRequire` loading (`frontend/.next` dropped from 235 MB to 4.4 MB).
- Verified: Yes — live published URL `https://medilo-678728763778.asia-southeast1.run.app` passed `npm run smoke` (16/16), Bearer JWT parity check, and Cloud SQL UUID parity check.

## D-010 — Remove Google Maps completely; standardize on Leaflet + OpenStreetMap tiles
- Date: 2026-12-20
- Phase: Pre-Phase 1 (Env & Map Cleanup)
- Status: Implemented
- Context: We will not pay for or configure a Google Maps API key, and AI Studio prompts for `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` when present in `.env.example`. `OSM_CONTACT_EMAIL` also does not need to be an environment variable under the minimal-env rule.
- Decision:
  1. Remove `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, `NEXT_PUBLIC_MAP_PROVIDER`, and every Google Maps branch/URL helper from `.env.example`, `frontend/src/lib/map.ts`, and `frontend/src/app/providers/[slug]/provider-detail-client.tsx`.
  2. Standardize all web maps on **Leaflet** (`leaflet@1.9.4` + `react-leaflet@5.0.0`, React 19 compatible) with free OpenStreetMap tiles (`https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`) and full OSM attribution. Load via `next/dynamic` (`{ ssr: false }`) and render custom inline teal SVG `L.divIcon` markers so default PNG pins never 404.
  3. Move `OSM_CONTACT_EMAIL` out of `.env.example` / `envSchema` into the non-secret constant `OSM_CONTACT_EMAIL = "contact@medilo.demo"` in `backend/src/config/env.ts`.
- Consequences: Zero map API keys or secrets required; interactive Leaflet map runs on both `/providers` and `/providers/[slug]`.
- Verified: Yes for code/typecheck/tests/build/SSR (`npm run typecheck`, `npm test` 35/35, `npm run build` `frontend/.next` = 4.6 MB, `npm run smoke` 16/16, SSR check clean on `/providers` and `/providers/pink-city-eye-hospital`). Note: headless Chromium is unavailable in this sandbox container, so visual browser console/network tile check should be confirmed in the preview tab.

## D-011 — Phase 1 Android-only APK scope, isolated `mobile/`, and `X-Forwarded-For` rightmost-hop tightening
- Date: 2026-12-20
- Phase: Phase 1
- Status: Implemented (pending external `eas build` for downloadable `.apk`)
- Context: To ship reliably under the hackathon timeline and keep the Cloud Run publish artifact well under 250 MB, the user narrowed Phase 1 mobile distribution to Android preview APK only (skipping iOS config and Expo Go QR / EAS Update). Separately, Phase 0 review noted that forwarding the first `x-forwarded-for` IP allowed clients behind Cloud Run's load balancer to spoof leading values for rate-limiting.
- Decision:
  1. Tighten client IP parsing to the **rightmost non-empty hop** of `x-forwarded-for` in both `/frontend/src/app/api/v1/[...path]/route.ts` and `/backend/src/lib/http.ts` (`getClientIp()`), covered by unit tests in `/backend/test/clientIp.test.ts`.
  2. Scaffold `/mobile` as a **strictly isolated** Expo SDK 58 (`58.1.4`) + Expo Router app targeting **Android only** (`platforms: ["android"]`, `android.package: "com.medilo.app"`, no `ios` config, not listed in root `package.json` `workspaces`), pointed directly at `https://medilo-678728763778.asia-southeast1.run.app`.
  3. Distribute **Android preview APK only** (`eas build -p android --profile preview`). iPhone users use the live installable Web PWA.
  4. Use zero paid Google Maps SDKs or keys on mobile: facility directions open free OpenStreetMap directions URLs (`https://www.openstreetmap.org/directions?...`).
  5. Keep admin credentials strictly out of `/mobile`; expose only the synthetic patient quick-fill (`patient@medilo.demo` / `PatientDemo!2026`) on `/login`.
- Consequences: Root `npm run build` and Cloud Run publish size remain unaffected by mobile dependencies. Building the signed/installable `.apk` requires running `eas build -p android --profile preview` with an Expo account outside this sandbox (commands in `docs/MOBILE_RELEASE.md`).
- Verified: Verified locally via root checks (`typecheck`, `test`, `build`, `smoke`) and clean static import audit on `/mobile`. Note: `mobile/node_modules` is intentionally not kept in the container to protect the 250 MB publish budget.

## D-012 — Recovery from AI Studio Phase 5 sync loss & Phase 2–6 completion
- Date: 2026-12-21
- Phase: Phases 2–6
- Status: Implemented & Verified
- Context: AI Studio exhausted quota mid-Phase 5 before syncing Phase 2–5 files (exported as 0-byte stubs in `medilo.zip`).
- Decision: Rebuilt Phases 2–5 cleanly from the intact Phase 1 codebase and `IMPLEMENTATION_PLAN.md` in `c:\Users\Win11 Pro\Desktop\Paypal Hackathon` on `feature/medilo-mvp` (Drizzle migration `0004_exotic_magneto.sql`, 20 tables), keeping `mobile/` isolated, zero new AI env vars (`AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL` only), and Leaflet/OSM maps only.
- Verified: Yes (`npm run typecheck`, `npm test` 54/54 across 9 files, `npm run build`, and `npm run smoke -- http://127.0.0.1:3000`).

## D-013 — Production build size reduction below 250 MB (replace `firebase-admin` with `jose`, strip cross-libc/unused optional binaries & oversized favicons)
- Date: 2026-12-21
- Phase: Post-Phase 6 Publish Prep
- Status: Implemented & Verified
- Context: Publishing failed because the production bundle exceeded AI Studio's 250 MB limit (`node_modules` had expanded to 810 MB / ~255+ MB compressed with `.next/dev` after `npm install` pulled cross-libc `musl`/`wasm32` optional binaries, `sharp`, `firebase-admin` + 207 transitive packages, and two 548 KB 2048×2048 `favicon.ico` files).
- Decision:
  1. Replace `firebase-admin` in `backend/src/lib/firebase-admin.ts` with direct RS256 JWKS verification using `jose` (`createRemoteJWKSet` + `jwtVerify` against Google's Firebase SecureToken JWKS URL, validating `alg: RS256`, `iss`, `aud`, and `sub`), removing `firebase-admin` from `backend/package.json` and pruning 207 transitive packages (`@google-cloud/*`, `@grpc/*`, `@firebase/database*`, `protobufjs`, `rxjs`, `web-streams-polyfill`, etc.). Covered by `backend/test/firebaseToken.test.ts`.
  2. Extend `scripts/clean-next-build.mjs` (runs at the end of `npm run build`) to strip Linux cross-libc `musl`/`wasm32` optional packages when their `-gnu` siblings are installed, plus unused `sharp`/`@img`/`@next/safe-image-optimization*` packages (`frontend/next.config.ts` already disables image optimization via `images: { unoptimized: true }`).
  3. Replace the oversized 548 KB `favicon.ico` and `public/favicon.ico` with a compact 246-byte 32×32 PNG-in-ICO Medilo icon and delete the stale `bun.lock` (`125 KB`).
- Consequences: `node_modules` dropped `810 MB -> 540 MB` (prod-only deps `601.5 MB -> 389.0 MB`), `frontend/.next` stays `5.1 MB`, and full workspace `.tar.gz` dropped from `~255 MB -> 144 MB` with zero feature changes.
- Verified: Yes (`npm run typecheck`, `npm test` 56/56 across 10 files, `npm run build`, `npm run smoke -- http://127.0.0.1:3000`).

## D-014 — Cost Estimator dropdown fix, verified AB PM-JAY HBP 2022 / CGHS Oct 2025 reference table, and separation of assumed private multipliers
- Date: 2026-12-21
- Phase: Post-Phase 6 Cost Estimator Overhaul
- Status: Implemented & Verified
- Context: The Cost Estimator dropdown suffered from blank initial selection / partial query links (`?city=` without `serviceId`), a mobile enum mismatch (`roomCategory: "general_ward"` vs `"general"`) and 12-item slice cap, case-sensitive provider city matching, and sparse synthetic pricing (`105` rows leaving >120 of `160` `(city, service)` pairs empty with no public tariff fallback).
- Diagnosis (exact file paths):
  1. `frontend/src/app/estimator/estimator-client.tsx` initialized `serviceId: ""` and `city: ""` and only auto-fetched when BOTH URL parameters existed; links in `frontend/src/app/providers/[slug]/provider-detail-client.tsx` and `frontend/src/app/saved-providers/saved-providers-client.tsx` passed `?city=<City>` without `serviceId`.
  2. `mobile/app/(tabs)/estimator.tsx` + `mobile/src/lib/types.ts` sent invalid `roomCategory: "general_ward"` (backend `packages/shared/src/enums.ts` requires `"general"`) and truncated the service selector via `.slice(0, 12)`.
  3. `backend/src/repositories/pricingRepository.ts` matched `eq(providers.city, params.city)` case-sensitively, and `packages/shared/src/estimates.ts` only accepted `serviceId` (UUID), not `serviceSlug`.
  4. `backend/src/db/seed.ts` only seeded `105` synthetic pricing records with zero official government tariff baseline, causing empty `(city, service)` combinations to dead-end.
- Decision:
  1. **Official Reference Schedule (`packages/shared/src/officialReferenceRates.ts`)** extracted directly from PDFs downloaded and parsed on `2026-12-21`:
     - **CGHS Revised Rate List (OM F.No. 5-16/CGHS(HQ)/HEC/2024(PartI), eff. 13 Oct 2025)**: `https://www.csir.res.in/sites/default/files/2025-10/cghs_rates.pdf` (332 pp., all 25 core services verified with exact CGHS codes and Tier I/II/III Non-NABH & NABH rates; OM p. 5 ward adjustment `-5%` General / `+5%` Private applied only where `wardRule === "semi_private_base"`).
     - **AB PM-JAY HBP 2022 Master**: `https://cdnbbsr.s3waas.gov.in/s3169779d3852b32ce8b1a1724dbf5217d/uploads/2024/06/20240619792610196.pdf` (and state mirror `https://www.sachis.in/assets/HBP-2022.pdf`; all 11 inpatient surgical/obstetric/dialysis/cardiology procedures verified with exact HBP codes and Tier 1/2/3 rates).
     - **Explicit `UNVERIFIED` markers**: Direct `.gov.in` domains timed out so official S3WaaS / CSIR / SACHIS mirrors were used; 14 outpatient OPD/diagnostic/follow-up services mark PM-JAY HBP 2022 `UNVERIFIED`; `medicines-essentials` (no standalone flat tariff in either schedule) and non-listed cities (e.g. `Ranchi`) mark missing values `UNVERIFIED`.
  2. **Verified City-to-Tier Mapping (`OFFICIAL_CITY_TIERS`)**: Confirmed from CGHS Oct 2025 Part A (p. 5) and Part B (p. 110, citing MoF `O.M. No. 2/5/2017-E.II(B) dated 07.07.2017`): all 8 supported catalog cities (`Bhopal`, `Coimbatore`, `Indore`, `Jaipur`, `Lucknow`, `Nagpur`, `Patna`, `Surat`) map to **Tier II (`Y City`)**; 8 metro `X` cities map to Tier I; any unconfirmed city resolves to `UNVERIFIED`.
  3. **Three Separated Output Tiers**:
     - `"Public reference (PM-JAY HBP 2022 / CGHS 2025)"` — itemized procedure + care components for every supported `(city, service)` pair.
     - `"Indicative private estimate (assumed multiplier 2.2x, synthetic)"` — derived strictly from named constant `ASSUMED_PRIVATE_MARKET_MULTIPLIER = 2.2` (band `1.75x–2.65x`), never presented as a real hospital quote.
     - `"Synthetic sample quote"` — existing seeded provider records preserved in `backend/src/db/seed.ts` (expanded service catalog to 26 services by adding 6 surgical procedures `appendectomy`, `laparoscopic-cholecystectomy`, `inguinal-hernia-repair`, `abdominal-hysterectomy`, `tonsillectomy`, `kidney-stone-pcnl`, with zero invented hospitals or quotes).
     - ML predictor (`/api/v1/estimates/predict`) remains additive/statistical and never replaces `publicReference`.
- Verified: Yes (`npm run db:seed`, `npm run typecheck`, `npm test`, `npm run build`, `npm run smoke -- http://127.0.0.1:3000`, and live HTTP checks across diverse `(city, service)` pairs).

## D-015 — Complete UI Redesign & Motion Design System (Phase 1 Spec)
- Date: 2026-12-21
- Phase: UI Redesign Phase 1 (Audit & Design System)
- Status: Documented in `docs/DESIGN.md` — awaiting user `"approved"` before Phase 2 edits
- Context: Full-site multi-viewport audit (`360px`, `768px`, `1280px`) captured 42 hydrated screenshots in `docs/SCREENSHOTS/before/` and identified wrapping 9-item desktop header nav (`wrap=9`), 14–50 interactive targets under `44px`, nested cards-within-cards (`SOURCE-BACKED PRICING`, `SpotlightCard`), uppercase tracked eyebrows across all routes, truncated dropdown labels, old logo assets, missing persistent mobile SOS/tab bar on web, and an orphan `/mobile/app/%28tabs%29` directory.
- Decision:
  1. **Logo-derived WCAG-verified palette (`docs/DESIGN.md` §2):** Deep Teal primary `#0E4D4B` (`9.62:1` white-on-teal), neutral canvas `#F6F8F6`, white cards `#FFFFFF` with `1px rgba(16,42,40,0.10)` hairline border, zero yellow-on-light warnings (`#6B3F04` on `#FDF4E2`, `8.22:1`), emergency surface `#FDF0EE` (`#6E160F` ink `10.58:1` + `#B3261E` call CTA `6.54:1`), and split coral usage — raw `#FF7858` (`2.60:1` white contrast) restricted strictly to graphic strokes/logo mark while interactive coral uses `#C13B22` (`5.36:1`) or `#7A2312` on `#FDF1EE` (`9.15:1`).
  2. **Self-hosted typography & strict 4px scale:** Use `@fontsource/plus-jakarta-sans` + `@fontsource/noto-sans-devanagari` bundled locally (`17px` web body, `16px` mobile body, `tabular-nums`, `en-IN` grouping) instead of external Google Fonts runtime calls or `Inter`.
  3. **Shell & Navigation consolidation:** Single-row `64px` web header with 5 single-line items + `More` dropdown + `EN/हिन्दी` toggle + 1 auth CTA; mobile web & Android APK share 4 bottom tabs (`Find care`, `Costs`, `Plan`, `More`) plus persistent `>= 44px` SOS trigger.
  4. **Retire React Bits components & scope Three.js (`three@0.188.0`) to 3 calm slots:** Retire `SpotlightCard` (glow/noise/DOM-only) and `ShinyText` (gradient text/DOM-only). Use vanilla `three` dynamically loaded (`ssr: false`, `dpr <= 1.5`, IntersectionObserver + software-GL pacing, static SVG fallback) ONLY on `/` hero, `/estimator` range bar, and `/providers` map pin in Phase 5; zero WebGL on Android or emergency/auth/forms.
- Consequences: All visual changes await explicit Phase 1 user approval; live published site (`https://medilo-678728763778.asia-southeast1.run.app`) remains untouched during preview phases.
- Verified: WCAG contrast ratios computed mathematically; 42 before screenshots captured in `docs/SCREENSHOTS/before/`; npm versions verified (`three@0.188.0`, `@fontsource/plus-jakarta-sans@5.3.1`, `@fontsource/noto-sans-devanagari@5.3.2`). Lighthouse/axe CLI and live `/admin` screenshots remain `UNVERIFIED`.
