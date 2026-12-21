# Repository Audit — Medilo (formerly Swasthya Setu)

**Audit Date:** 2026-12-20  
**Scope:** Strictly read-only inspection of the imported codebase, workspace configuration, baseline build/test/typecheck runs, and live runtime behaviour on ports `3000` (Web) and `4000` (API).

---

## 1. Tech Stack, Verified Dependency Versions & Baseline Health

### Workspace & Package Versions (verified in `package.json` manifests)
| Workspace | Package Name | Key Dependencies (from `package.json`) |
| --- | --- | --- |
| Root | `swasthya-setu` (`1.0.0`, private) | `concurrently ^10.1.0`, `typescript ^5.9.3`, `engines.node >=20.9` |
| Backend | `@swasthya/api` (`1.0.0`) | `fastify ^5.12.10`, `drizzle-orm ^0.45.4`, `@electric-sql/pglite ^0.6.3`, `jose ^6.3.1`, `zod ^4.6.7`, `@fastify/cookie ^11.1.6`, `@fastify/cors ^11.4.3`, `@fastify/rate-limit ^11.3.0`, `dotenv ^18.0.10`, `vitest ^5.1.2`, `drizzle-kit ^0.31.11`, `tsx ^4.23.16` |
| Frontend | `@swasthya/web` (`1.0.0`) | `next ^16.5.3`, `react ^19.3.1`, `react-dom ^19.3.1`, `tailwindcss ^4.3.5`, `@tailwindcss/postcss ^4.3.5`, `lucide-react ^1.94.0`, `class-variance-authority ^0.7.1`, `clsx ^2.1.1`, `tailwind-merge ^3.7.3`, `zod ^4.6.7` |
| Shared | `@swasthya/shared` (`1.0.0`) | Zero runtime dependencies (`zod` inferred via `@swasthya/api` / `@swasthya/web` exports) |

### Baseline Command Results (Actually Run on 2026-12-20)
| Check | Command | Outcome | Notes |
| --- | --- | --- | --- |
| Typecheck | `npm run typecheck` | **PASS** | `tsc --noEmit` in `@swasthya/api` and `@swasthya/web` exited `0`. |
| Unit & API Tests | `npm test` | **PASS** | Vitest `5.1.2`: **4 test files, 35/35 tests passed** (`api.test.ts` 21, `costEstimator.test.ts` 8, `openStreetMapService.test.ts` 1, `rateLimit.test.ts` 1; uses in-memory PGlite via `backend/test/helpers.ts`). |
| Production Build | `env -u NODE_ENV npm run build` | **PASS** | `@swasthya/api` `tsc --noEmit` + Next.js `16.5.3` Turbopack build of 13 routes (`/` .. `/saved-providers`) exited `0`. |
| Default Shell Build | `npm run build` | **FAIL** | Container sets `NODE_ENV=development`, causing `next build` to warn/fail on non-standard `NODE_ENV`. Requires `NODE_ENV=production` / unsetting `NODE_ENV`. |
| Vulnerability Audit | `npm audit --omit=dev` | **FAIL (`ENOLOCK`)** | Root has `bun.lock` (`82,274` bytes) and **no `package-lock.json`**, so `npm audit` cannot run until a lockfile is generated. |
| Git Status | `git status` | **FAIL** | Workspace has no `.git` directory (`fatal: not a git repository`). |

### Live Server Probes (`127.0.0.1:3000` & `127.0.0.1:4000`)
- `GET http://127.0.0.1:4000/api/v1/health` → **HTTP 200** (`database: "ok"`, `assistant: "unavailable"`, `version: "1.0.0"`).
- `GET http://127.0.0.1:4000/api/v1/catalog` → **HTTP 200**, returning empty arrays (`cities: []`, `specialties: []`, `services: []`, `sources: []`).
- `GET http://127.0.0.1:4000/api/v1/assistant/status` → **HTTP 200** (`available: false`, `reason: "Set AI_API_KEY in .env on the server to enable optional AI chat."`).
- `POST http://127.0.0.1:4000/api/v1/providers/search` (empty `{}`) → **HTTP 400** (`VALIDATION_ERROR`: `"Enter a city name or share your location to search live healthcare facilities."`).
- `GET http://127.0.0.1:3000/{,providers,estimator,assistant,login,register,privacy,care-plan,saved-providers,admin}` → **All 10 SSR pages return HTTP 200**.

---

## 2. Corrections to Section 2 of the Mission Brief (Verified in Code)

Several assumptions in the initial brief differ from the imported repository state:

1. **Runtime database seeding is deliberately disabled (`backend/src/db/seed.ts:892–901`):**
   `seedDatabase()` contains the 17 synthetic providers, 20 services, 3 sources, ~105 prices, demo patient/admin accounts, and cataract demo care plan — **however**, `main()` (invoked by `npm run db:seed`) only calls `runMigrations()` and logs `"no synthetic records are seeded; provider listings sync from OpenStreetMap on search"`. `npm run db:setup` maps to `db:migrate` only (`package.json:15`). Only Vitest (`backend/test/helpers.ts`) executes `seedDatabase()`. Consequently, fresh local/live runs have **zero services, zero cities, zero pricing records, and zero demo accounts**.
2. **Demo login autofill buttons do NOT exist (`frontend/src/app/login/login-client.tsx`):**
   Although `README.md:58` states *"The login form can fill either demo account for you"*, `login-client.tsx` has only standard email/password inputs and a submit button — no demo autofill buttons exist, and no demo accounts exist in the live PGlite DB.
3. **Medicines & follow-up visits ARE already modelled in the estimator (`backend/src/db/schema.ts`, `seed.ts`, `costEstimator.ts`):**
   `service_components` models `consultation`, `procedure-day-care`, `diagnostics-preop`, `medicines-essentials`, `follow-up-visit`, and `physiotherapy-session`. `calculateEstimate()` totals matched components and lists missing components cleanly. It only appears absent at runtime because seeding is disabled.
4. **Browser geolocation IS already implemented (`frontend/src/app/providers/providers-client.tsx`):**
   A *"Use my location"* button already calls `navigator.geolocation.getCurrentPosition`, keeps coordinates out of URL query strings (privacy-preserving), and sends `latitude`/`longitude` in `POST /api/v1/providers/search` body.

---

## 3. Patient & Admin Walkthrough — Broken Flows & UX Friction

### Patient Walkthrough
- **Landing (`/`, `frontend/src/app/page.tsx`):** Clean visual tone (`Swasthya Setu`, Fraunces/Plus Jakarta Sans + Devanagari fallback fonts in `globals.css`), clear honesty callouts, and 3 demo city links (`Jaipur`, `Lucknow`, `Indore`). **Friction:** Heavy legacy branding, hero eyebrow pill, 108 link only in top announcement strip (no dedicated emergency screen).
- **Provider Search (`/providers`):** Live OpenStreetMap/Nominatim+Overpass search works when a city or coordinates are entered, syncing OSM facilities into PGlite (`openStreetMapService.ts`). **Friction:** Entering `/providers` blank shows a validation prompt rather than curated starter results; OSM-synced clinics have zero price records (`pricingCount: 0`) and zero specialties until manually mapped.
- **Provider Detail (`/providers/[slug]`):** Well-structured provenance callout, room-category price breakdown, freshness badges, keyless OSM iframe (`lib/map.ts`), and 4 generic "Questions worth asking". **Friction:** Static checklist is not treatment-specific or downloadable/printable; no scheme acceptance, no community bill comparisons, no hidden non-medical cost guidance.
- **Cost Estimator (`/estimator`):** **Currently broken in live runtime** — `GET /api/v1/catalog` returns `[]` for `services` and `cities`, leaving dropdowns empty because `seedDatabase()` is not run. Even when seeded, it lacks preference weighting (cost vs distance vs confidence), ML quantile fallback prediction for unpriced cities/services, scheme co-pay deduction, and hidden non-bill travel/stay/wage-loss breakdown.
- **Assistant (`/assistant`):** Honest `unavailable` banner works; deterministic keyword-based `navigationGuide.ts` (EN + HI keywords) and deterministic emergency bypass (`108`) work without an AI key. **Friction:** Emergency screen only exists inline as a chat card; no streaming (`SSE`), no voice input/output, no structured tool calls to live provider/cost data, no uploaded report/bill context, and only Hindi keywords in `navigationGuide.ts` rather than full app UI localization.
- **Care Plan & Saved Providers (`/care-plan`, `/saved-providers`):** Requires sign-in. Reminders (`plan-details.tsx`) only show static due/overdue badges inside the page; no browser notification permission/scheduling, no mobile push/local alarms, no caregiver/family member switching, and `login-client.tsx` lacks demo autofill while DB lacks demo users.

### Admin Walkthrough (`/admin/*`)
- Modular 6-tab panel (`Overview`, `Providers`, `Services`, `Sources`, `Pricing`, `Audit`). Transactional audit logging (`adminService.ts` + `auditLogs`) works cleanly in tests.
- **Friction:** Unusable on a fresh instance until an admin user exists in the DB; lacks CSV/JSON bulk tariff import, lacks community bill moderation / outlier queue, and lacks synthetic-vs-live filter toggles.

### Accessibility & Responsive Notes
- Good baseline: visible focus rings, `aria-live` status feedback, `prefers-reduced-motion` respected in `globals.css`, semantic `<dl>`/`<main>`/`<nav>` landmarks.
- Gaps: several `<Button size="sm">` and inline text links are `< 44px` height on touch screens; no skip-to-content verified in `layout.tsx` across new tabs; language is English-only outside `/assistant`; no offline read cache or mobile app exists.

---

## 4. Requirement Coverage Matrix

| Area | Requirement | Current Status | Existing Files | Key Gaps |
| --- | --- | --- | --- | --- |
| **A. Foundation & Mobile** | Rebrand to **Medilo** + plain English routes in `packages/shared` | **Not started** | 72 files match `swasthya\|setu` (see Section 6) | Full 5-step rename + central route/brand constants needed in Phase 0 |
| **A. Foundation & Mobile** | Dual DB driver (PGlite local + hosted `pg` PostgreSQL) | **Partial** | `backend/src/db/client.ts`, `backend/drizzle.config.ts` | Hardcoded to `@electric-sql/pglite` only; `pg` not installed |
| **A. Foundation & Mobile** | Hybrid Auth (HttpOnly cookie web + Bearer token mobile) | **Partial** | `backend/src/lib/auth-guards.ts`, `routes/auth.ts`, `lib/http.ts` | `auth-guards` already reads `Authorization: Bearer`, but `/login` & `/register` don't return `token`; `clearSessionCookie` omits matching `httpOnly`/`sameSite`/`secure` |
| **A. Foundation & Mobile** | Expo Mobile App parity (iOS/Android) | **Missing** | None | Needs `/mobile` workspace (`expo`, `expo-router`, `expo-secure-store`, etc.) |
| **A. Foundation & Mobile** | Bilingual English + Hindi UI (`EN` / `HI`) | **Partial** | `navigationGuide.ts`, `globals.css` Devanagari fonts | App chrome, forms, screens, and mobile are English-only |
| **A. Foundation & Mobile** | Working local demo seed toggle / autofill | **Broken in runtime** | `backend/src/db/seed.ts`, `login-client.tsx` | `main()` skips `seedDatabase()`; `login-client` lacks optional demo buttons |
| **B. Core Patient** | Multi-factor preference ranking + score breakdown | **Missing** | `backend/src/services/costEstimator.ts` | Sorts strictly by ascending `totalMidpoint`, confidence, name |
| **B. Core Patient** | Hidden non-bill cost estimator (travel, stay, companion, wage loss) | **Missing** | — | No `OutOfPocket` / hidden non-medical cost model or UI |
| **B. Core Patient** | Notification opt-in + Web/Mobile reminder delivery | **Partial** | `plan-details.tsx`, `carePlanService.ts` | Persists due dates only; no permission prompt, no Web Notifications / `expo-notifications`, no notification bell |
| **B. Core Patient** | Multi-member Family & Caregiver Health Profiles | **Missing** | — | Single-user plans only; no dependent profiles or allergies/conditions/blood group |
| **B. Core Patient** | Pre-visit Preparation Kit (service-specific checklist + docs + print/PDF) | **Partial** | `provider-detail-client.tsx:535–558` | 4 static generic bullets only |
| **C. AI / ML** | Pure-TS Ridge/Quantile ML Cost Predictor (P25/P50/P75 + drivers) | **Missing** | `costEstimator.ts` | Deterministic sum of DB rows only; returns empty when provider has no rows |
| **C. AI / ML** | Hospital Bill Upload + OCR + Line-item Audit (flag anomalies/duplicates/overcharges) | **Missing** | — | No upload endpoint, OCR/PDF pipeline, or bill audit engine |
| **C. AI / ML** | Lab & Discharge Report Plain-Language Summariser (EN/HI + Red-Flag Guard) | **Missing** | — | No report upload, OCR, summarizer, or clinical safety output filter |
| **C. AI / ML** | Tool-grounded streaming Assistant (`aiConfig`, voice input/TTS, 1-system-message rule) | **Partial** | `backend/src/services/assistantService.ts` | Non-streaming fetch only; no tool-calling against DB, no `aiConfig`, no voice input, no streaming SSE |
| **D. India Differentiators** | Dedicated `/emergency` SOS Mode + Offline Cache + Nearest Emergency Facilities | **Partial** | `layout.tsx` (`tel:108`), `navigationGuide.ts` | No `/emergency` route, no `112`+`108` SOS card, no blood/allergy card, no cached offline emergency list |
| **D. India Differentiators** | Govt Scheme & Insurance Eligibility Matcher (PM-JAY, CGHS, state, 70+ senior rule) | **Missing** | — | No scheme dataset, rule engine, or co-pay reduction integration |
| **E. Community Trust** | Crowdsourced Anonymised Bill-Derived Pricing + IQR/MAD Outlier Detection + Admin Moderation | **Missing** | `adminService.ts`, `pricingRecords` | Only admin-entered prices exist; no patient bill submission or statistical outlier review queue |
| **F. Hygiene** | CI (`npm run check`), Postgres migration docs, lockfile, git init | **Missing** | `.github` absent; `bun.lock` present | Missing `package-lock.json`, `.git`, unified `check` script |

---

## 5. Security, Data, Performance, Test & Accessibility Debt

1. **Security & Auth Debt:**
   - `clearSessionCookie` (`backend/src/lib/http.ts:35-37`) clears only `{ path: "/" }` without matching `httpOnly`, `sameSite`, and `secure` attributes from `setSessionCookie` (`http.ts:25-33`).
   - `DEV_ONLY_SECRET` contains `"dev-only-swasthya-setu-secret-change-before-production"` (`env.ts:38`) and should be updated for Medilo in Phase 0.
   - Mutating cookie-authenticated requests rely solely on `SameSite=Lax` + CORS `WEB_ORIGIN`; adding an explicit CSRF origin/header verification (e.g., strict `Origin`/`Referer` check for cookie auth while allowing Bearer auth from mobile) hardens cross-origin safety.
   - Missing upload security controls (since uploads don't exist yet): will require magic-byte MIME validation, max file size caps (e.g. `10 MB`), sanitized filenames, and PII scrubbing before optional AI summarization.
   - OpenStreetMap `Overpass`/`Nominatim` URLs are checked in `env.ts`, and `providerRepository` uses parameterized Drizzle queries (safe against SQLi, verified by `api.test.ts:131`).
2. **Data & Migration Debt:**
   - `backend/src/db/client.ts` and `backend/drizzle.config.ts` assume PGlite local directory; need `DATABASE_URL` detection to switch cleanly between `PGlite` and `pg.Pool` (`drizzle-orm/node-postgres`) while sharing the identical Drizzle `schema.ts` and `backend/drizzle/` SQL migrations.
   - Existing `.data/pgdata` vs fresh `db:setup` discrepancy: `seed.ts` `main()` currently refuses to run `seedDatabase()`.
3. **Performance & Reliability Debt:**
   - Overpass queries fetch and upsert synchronously on search; already mitigates failure via fallback Overpass endpoint (`openStreetMapService.ts`, tested in `openStreetMapService.test.ts`) and stale cache window, though adding offline/stale-read caching will strengthen mobile & Tier 2/3 reliability.
   - `costEstimator` runs per-provider queries synchronously; fast at 17 providers, needs indexed lookup if crowdsourced/package datasets scale.
4. **Test Coverage Debt:**
   - `backend/test/` has 35 solid Vitest specs, **0 frontend unit/component tests**, **0 E2E Playwright tests**, and **0 mobile tests**.
   - Lockfile (`package-lock.json`) missing (`bun.lock` leftover).

---

## 6. Phase 0 Brand & Scope Rename Audit (`swasthya|setu`)

Case-insensitive `grep -ricE 'swasthya|setu'` (excluding `node_modules`, `.next`, `.data`, `dist`, `.git`, `bun.lock`, `public`) found matches across **70 codebase files** (plus `.aistudio` artifact logs):
- **Package manifests & workspaces (7 files):** `/package.json` (`11` hits), `/frontend/package.json` (`2`), `/backend/package.json` (`2`), `/packages/shared/package.json` (`1`), `/swasthya-setu.code-workspace` (`1`), `.vscode/launch.json` (`6`), `.vscode/tasks.json` (`14`).
- **Backend source & tests (22 files):** `env.ts`, `seed.ts` (`@swasthya.demo` emails & demo labels), `auth-guards.ts`, `http.ts`, `session.ts` (`swasthya_session` cookie), `drizzle.config.ts`, `server.ts`, plus `@swasthya/shared` imports in `routes/*`, `repositories/*`, `services/*`, and `test/{api,helpers,rateLimit}.test.ts`. *(Historical SQL migration files in `backend/drizzle/` do NOT contain user-facing branding to alter and remain untouched.)*
- **Shared package (1 file):** `packages/shared/src/assistant.ts` (`1`).
- **Frontend source & assets (38 files):** `next.config.ts`, `layout.tsx`, `page.tsx`, `icon.svg`, `site-header.tsx`, `site-footer.tsx`, `callout.tsx`, `api.ts`, `auth-context.tsx`, `care.ts`, `use-catalog.ts`, plus `@swasthya/shared` imports and copy across `app/admin/*`, `app/assistant/*`, `app/care-plan/*`, `app/estimator/*`, `app/login/*`, `app/register/*`, `app/privacy/*`, `app/providers/*`, `app/saved-providers/*`, `components/*`.
- **Docs (2 files):** `README.md` (`8`), plus planning docs (`CONTEXT.md`, `DECISIONS.md`).
