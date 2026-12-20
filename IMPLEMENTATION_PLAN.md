# Implementation Plan — Medilo ("Know the real cost of care.")

**Status:** Stage 1 Approved + Deployment-First Amendment Active (Executing Phase 0)  
**Target Timeline:** 5 working days (hackathon sprint)  
**Brand & Routes:** **Medilo** — `"Know the real cost of care."`, plain English routes centralised in `packages/shared` (`D-001`)  
**Topology:** Single container/app (`Next.js` serves public `$PORT` / `3000` in dev and proxies `/api/v1/*` to `Fastify` on `127.0.0.1:4000`, never exposed publicly)  
**Database:** Cloud SQL for PostgreSQL via AI Studio integration (`SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`) in hosted environments; embedded `PGlite` locally/tests  
**AI Env Policy:** `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL` only (`D-003`), plus hardcoded global/per-IP daily AI caps  

---

## 1. Executive Summary & P0 / P1 / P2 Scope Tiering

We are evolving the TypeScript monorepo (`Next.js 16.5.3` + `Fastify 5.12.10` + `Drizzle ORM 0.45.4` + `PGlite 0.6.3`) into **Medilo** — a deployed **Web + PWA + Android APK / Expo Go** healthcare cost-transparency and navigation platform for Tier 2 & Tier 3 India. Every phase ends in a **deployed, verified live state** (`npm run check` + `npm run smoke -- <base-url>`).

| Tier | Features Included | Rationale |
| --- | --- | --- |
| **P0 (Hackathon Must-Win Core)** | • **Phase 0 (Deployed):** Full **Medilo** rename (`@medilo/*`, `@medilo.demo`, plain English `ROUTES`), `git` on `feature/medilo-mvp`, `package-lock.json` (`npm ci`, zero `bun` traces), single-container start (`PORT` + loopback `127.0.0.1:4000`), Cloud SQL `pg.Pool` (`SQL_*`) + PGlite local switcher, idempotent `SEED_DEMO_ON_START=true` upsert seeding, patient-only demo autofill (no public admin creds), trustProxy + real-IP rate limits + CORS + CSRF + global/per-IP AI quota caps, **Web PWA** (`manifest.ts`, icons, SW offline emergency/shell cache, install prompt), `scripts/smoke.ts`, `docs/SUBMISSION.md`, `docs/DEPLOY.md`, `docs/MOBILE_RELEASE.md`, EN/HI UI base<br>• **Phase 1 (Mobile + First APK):** `/mobile` (`Expo SDK 58`, `Expo Router`, Bearer JWT in `expo-secure-store`), talking strictly to deployed public URL; Android `preview` APK (`com.medilo.app`) + Expo Go QR fallback<br>• **Phase 2–3 (Core Patient + India + ML):** Preference-weighted ranking, hidden non-bill costs, notification opt-in + alarms, family profiles, pre-visit kit, pure-TS ML quantile predictor (`P25–P75`), dedicated `/emergency` SOS (`108`/`112`), rules-based scheme matcher (`PM-JAY`, `70+ Senior`, `CGHS`, `ESI`) | Delivers live public Web, Health, PWA, Android APK, and Expo Go links with real Cloud SQL persistence and zero-AI-key fallbacks. |
| **P1 (High-Impact Differentiators)** | • **Bill Upload + OCR/PDF + Line-Item Audit** (`tesseract.js` + `pdf-parse` + `sharp`, PII scrubbed, editable items)<br>• **Lab & Discharge Report Bilingual Summariser** (EN/HI + red-flag safety guard)<br>• **Tool-Grounded Streaming Assistant** (`aiConfig`, SSE + non-stream fallback, voice TTS/dictation with Expo Go safe guard) | Adds high-value document upload, voice accessibility, and grounded Q&A while respecting daily AI caps. |
| **P2 (Community & Scale Extensions)** | • **Crowdsourced Anonymised Bill Pricing + IQR/MAD Outlier Queue** + **Admin Package Importer** + **Mobile Offline Mutation Sync** | Strengthens community pricing trust and offline resilience. |

---

## 2. System Architecture Diagram

```text
+-----------------------------------+     +----------------------------------------+
|  Web App + PWA (@medilo/web)      |     |  Mobile App (@medilo/mobile)           |
|  Next.js 16.5.3 + Tailwind v4     |     |  Expo SDK 58 (APK + Expo Go fallback)  |
|  Cookie + Firebase Auth + SW/PWA  |     |  Bearer JWT (expo-secure-store)        |
+-----------------+-----------------+     +-------------------+--------------------+
                  | Same-origin /api/v1/* (forwards X-Forwarded-For)
                  +---------------------+---------------------+
                                        v
+----------------------------------------------------------------------------------+
|          Single Container: Next.js ($PORT) -> Fastify (127.0.0.1:4000)           |
|  trustProxy: true | Real-IP rate limits + AI quota cap | CORS = public origin    |
|  Routes: auth, providers, estimates, assistant(SSE), care, profiles,             |
|          schemes, bills(multipart), reports, emergency, community, admin         |
+---+--------------------+--------------------+-------------------+----------------+
    |                    |                    |                   |
    v                    v                    v                   v
+----------------+ +---------------+ +------------------+ +------------------------+
| Drizzle ORM    | | Pure-TS Logic | | OCR / PDF Pipe   | | AI Client (aiConfig)   |
| • Cloud SQL pg | | • Cost Engine | | • @fastify/multi | | • ONLY AI_API_KEY,     |
|   (SQL_* vars) | | • ML Quantile | | • sharp preproc  | |   AI_BASE_URL,AI_MODEL |
| • PGlite (dev/ | | • Ranker/MAD  | | • tesseract.js   | | • Hardcoded daily caps |
|   vitest only) | | • SchemeRules | | • pdf-parse      | | • SSE + rule fallback  |
+-------+--------+ +---------------+ +------------------+ +-----------+------------+
        |                                                             |
        v                                                             v
+------------------------+                                  +----------------------+
| Cloud SQL Postgres     |                                  | OpenStreetMap        |
| (scale-to-zero)        |                                  | Nominatim / Overpass |
+------------------------+                                  +----------------------+
```

---

## 3. Exact Database Schema Additions (`backend/src/db/schema.ts` + migrations)

All existing tables remain intact (add `firebaseUid` nullable unique text column to `users` for Cloud SQL Firebase Auth integration alongside existing scrypt/JWT auth for demo/mobile Bearer flows). New Phase 2–5 tables:

1. **`family_profiles`** (P1): `id`, `ownerUserId` (FK → `users.id` CASCADE), `displayName`, `relationship`, `ageYears`, `sex`, `city`, `state`, `bloodGroup`, `allergies` (`jsonb`), `chronicConditions` (`jsonb`), `emergencyContactName`, `emergencyContactPhone`, `isPrimary`, timestamps.
2. **Alter `care_plans` & `reminders`** (P0/P1): `care_plans.profileId`, `care_plans.outOfPocketAssumptions`; `reminders.notifyEnabled`, `reminders.notifyOffsetMinutes`, `reminders.lastNotifiedAt`, `reminders.channel`.
3. **`scheme_catalog`** (P0): `id`, `code`, `name`, `nameHi`, `authority`, `officialUrl`, `maxAnnualCoverInr`, `rulesJson`, `verificationStatus`, `lastVerifiedAt`.
4. **`bill_audits`** (P1): `id`, `userId`, `serviceId`, `providerNameRaw`, `city`, `totalBilledInr`, `estimatedFairMinInr`, `estimatedFairMaxInr`, `extractedItems` (`jsonb`), `ocrConfidence`, `extractionMethod`, `consentToAnonymizedShare`, `createdAt`. Raw uploaded buffers stay in-memory only and are never saved; PII is regex-scrubbed.
5. **`report_summaries`** (P1): `id`, `userId`, `profileId`, `reportType`, `plainSummaryEn`, `plainSummaryHi`, `keyFindings`, `questionsForDoctor`, `redFlagsDetected`, `generationMode`, `createdAt`.
6. **`community_price_submissions`** (P2): `id`, `submittedByUserId` (SET NULL on delete), `billAuditId`, `providerId`, `serviceId`, `city`, `roomCategory`, `reportedTotalInr`, `outlierScoreMad`, `status`, `moderationNote`, `reviewedByUserId`, `reviewedAt`, `createdAt`.

---

## 4. API Endpoints (`/api/v1/...`) & `packages/shared` Zod Contracts

All routes keep `{ data, meta? }` and `{ error: { code, message, details?, requestId } }`.
- **Brand, Routes & i18n (`packages/shared`):** `brand.ts`, `i18n.ts` (`en`/`hi`).
- **Health (`GET /api/v1/health`):** Reports `status`, `database` (live query check, sanitized), `assistant`, `version` (no secrets).
- **Auth (`POST /api/v1/auth/login`, `/register`, `/firebase-exchange`, `PATCH /me/preferences`):** Sets `HttpOnly; Secure (prod); SameSite=Lax` cookie `medilo_session` for web AND returns Bearer `token` when requested by mobile (`X-Client-Type: mobile` / `includeToken: true`). `trustProxy: true` + `X-Forwarded-For` propagation in Next.js proxy ensures accurate per-IP rate limiting.
- **Estimators, Schemes, Emergency, Profiles, Bills, Reports, Assistant (SSE), Community:** As detailed in Phase 1–5 contracts (`estimates.ts`, `schemes.ts`, `emergency.ts`, `profiles.ts`, `bills.ts`, `reports.ts`, `assistant.ts`, `community.ts`).

---

## 5. Screen-by-Screen Web + Mobile + PWA Plan

Every route implements Loading, Empty, Error, Offline, and No-Permission states, `>= 44px` tap targets, and EN/HI switching:
- **Web + Installable PWA:** `frontend/src/app/manifest.ts`, `apple-touch-icon.png` + `192x192` + `512x512` + maskable PNGs generated from Medilo SVG logo, Service Worker (`public/sw.js`) precaching static shell & `/emergency` offline data, plus `PWAInstallButton` + `OfflineIndicator`.
- **Mobile (`@medilo/mobile`, Expo SDK 58):** Talks exclusively to deployed public `EXPO_PUBLIC_API_URL` (no localhost/LAN IP).
- **Screens:** `/`, `/providers`, `/providers/[slug]`, `/estimator`, `/emergency`, `/bill-audit`, `/reports`, `/schemes`, `/assistant`, `/care-plan`, `/saved-providers`, `/profile`, `/login` (patient-only demo autofill; **no admin creds in UI**), `/register`, `/privacy`, `/admin` (Web only).

---

## 6. Verified Dependency List & Expo Go vs APK Compatibility

Verified via `npm view` and official `docs.expo.dev` on **2026-12-20** (**Expo SDK 58** is current stable, supported by **Expo Go**):

| Package | Version | License | Works in APK & Expo Go? | Justification |
| --- | --- | --- | --- | --- |
| `pg` & `@types/pg` | `8.23.1` | MIT | Server-only | Cloud SQL (`pg.Pool` Object Method with `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`) |
| `firebase` & `firebase-admin` | latest (check on install) | Apache-2.0 | Web/Server (optional mobile) | Required by AI Studio `cloudsql-setup` skill alongside Cloud SQL |
| `cross-env` | `10.1.0` | MIT | Dev/Build script | Fixes `NODE_ENV=development` build issue cross-platform (Windows + Linux) |
| `@fastify/multipart` | `10.1.10` | MIT | Server-only | Streaming upload with size caps |
| `tesseract.js`, `pdf-parse`, `sharp` | `7.0.0`, `2.4.5`, `0.35.6` | Apache-2.0 | Server-only | Pure-Node OCR/PDF bill & report pipeline |
| `expo`, `expo-router`, `react-native` | `58.1.4`, `58.1.1`, `0.89.1` | MIT | **Both (APK + Expo Go)** | Official SDK 58 aligned with React `19.3.1` |
| `expo-secure-store`, `expo-location`, `expo-notifications`, `expo-image-picker`, `expo-document-picker`, `expo-speech`, `react-native-safe-area-context`, `react-native-screens`, `@react-native-async-storage/async-storage`, `lucide-react-native` | `58.x` / `5.11.1` / `4.31.0` / `3.2.1` / `1.94.0` | MIT / ISC | **Both (APK + Expo Go)** | Native storage, GPS, reminders, camera/PDF, TTS, offline cache, icons |
| `expo-speech-recognition` | `58.2.0` | MIT | **APK / Dev Build ONLY (NOT Expo Go)** | Native speech recognizer plugin; lazily guarded in Expo Go with clean text fallback |

---

## 7. Testing Strategy & Deployment Verification

- **`npm run check`:** `typecheck` + `lint` + `vitest` + production `build`.
- **`npm run smoke -- <base-url>` (`scripts/smoke.ts`):** Verifies `/`, `/providers`, `/estimator`, `/assistant`, `/emergency`, `/api/v1/health` (DB ok), non-empty `/api/v1/catalog`, patient login + itemized estimate + logout, assistant status, and anonymous rejection (`401`) on `/api/v1/admin/overview`.
- **Cold-start benchmark & Warm-up checklist:** Measure scale-to-zero Cloud SQL reconnect latency and document pre-demo warm-up steps in `docs/SUBMISSION.md`.

---

## 8. Risk Register (Updated)

- **Cloud SQL cold-start latency:** Scale-to-zero DB may take a few seconds on first query; handled via `pg.Pool` lazy connect + `15s` timeout + pre-demo warm-up in `docs/SUBMISSION.md`.
- **Single-container Next.js + Fastify port binding:** AI Studio/Cloud Run sets `PORT` (e.g. `8080`) for deployment while dev preview routes to `DEFAULT_APP_PORT=3000`. Root `server.mjs` binds Next.js to the injected public port (`DEFAULT_APP_PORT` in dev, `PORT` in prod) and keeps Fastify on `127.0.0.1:4000` (internal constant).
- **Proxy client-IP flattening:** Next.js `rewrites()` must preserve/forward `X-Forwarded-For` (or custom Next route proxy if rewrites strip/overwrite) — verify in Phase 0 so rate limits apply per user IP, not shared proxy IP!

---

## 9. Phased Execution Plan (Deployed at Every Boundary)

- **Phase 0:** Cloud SQL setup, git `feature/medilo-mvp` + `package-lock.json` (`npm ci`, zero `bun`), Medilo rename (`@medilo/*`, plain English `ROUTES`), idempotent `SEED_DEMO_ON_START=true` upsert, hybrid cookie/Bearer + Firebase auth, trustProxy + real-IP rate limits + AI quota cap constants, Web PWA + icons + offline `/emergency` shell, `cross-env` build/start single-container script, `scripts/smoke.ts`, `docs/{SUBMISSION,DEPLOY,MOBILE_RELEASE}.md`, EN/HI toggle, **deploy & run smoke on live URL**.
- **Phase 1:** `/mobile` (`Expo SDK 58`) talking to deployed URL + Bearer JWT + first Android `preview` APK + Expo Go QR + `MOBILE_RELEASE.md` instructions.
- **Phase 2:** Multi-factor ranking, hidden non-bill costs, notification consent/alarms, family profiles, pre-visit kit (Web + Mobile + Smoke + Deploy).
- **Phase 3:** Pure-TS ML quantile predictor (`P25–P75`), `/emergency` SOS + offline ER cache, govt scheme matcher (Web + Mobile + Smoke + Deploy).
- **Phase 4:** `aiConfig` SSE streaming voice assistant, bill OCR/PDF audit, bilingual report summariser with red-flag safety (Web + Mobile + Smoke + Deploy).
- **Phase 5:** Crowdsourced MAD outlier moderation queue, mobile offline mutation sync, admin bulk tariff importer (Web + Mobile + Smoke + Deploy).
- **Phase 6:** Playwright E2E + axe a11y + `npm audit --omit=dev` + cold-start check + final `docs/SUBMISSION.md` & presentation outline.

---

## 10. Answered Questions Log
1. **Git/lockfile:** `git init`, commit `package-lock.json` on `feature/medilo-mvp`, remove all `bun` traces, verify `npm ci`. (Original `main` untouched.)
2. **Deadline & Demo:** 5 working days; judges test public Web, Health, APK/QR, Expo Go QR, and PWA links (`docs/SUBMISSION.md`).
3. **Mobile:** `com.medilo.app` provisional; primary = EAS `preview` Android APK + QR; secondary = Expo Go QR; iOS/universal fallback = installable Web PWA.
4. **Database:** Hosted Cloud SQL for PostgreSQL via AI Studio integration; PGlite for local dev & tests only.
5. **Seed:** Keep `SEED_DEMO_ON_START`, `true` on hosted demo, idempotent upsert preserving admin/user edits, fix runtime skip; patient-only quick-fill; admin credentials in judge sheet only.

