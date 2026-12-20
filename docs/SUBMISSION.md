# Medilo — Hackathon Submission & Judge Sheet

> **Tagline:** Know the real cost of care.  
> **Phase Status:** Phase 1 (Android-Only Mobile App Scaffolded + `X-Forwarded-For` Hardening)

## Public Links

| Deliverable | Status / URL |
| --- | --- |
| **Public Web App** | `https://medilo-678728763778.asia-southeast1.run.app` (verified live — 16/16 smoke checks passed) |
| **API Health Check** | `https://medilo-678728763778.asia-southeast1.run.app/api/v1/health` (`status: "ok"`, `database: "ok"`, `version: "1.0.0"`) |
| **Dev Preview URL** | `https://ais-dev-rknvwwtkc7xyu63tgzdyin-915556728219.asia-southeast1.run.app` (auth-gated) |
| **Android APK (EAS Preview)** | Scaffolded in `/mobile` (`com.medilo.app`, Expo SDK 58, Android-only) — build `.apk` via `eas build -p android --profile preview` (`docs/MOBILE_RELEASE.md`) |
| **Installable Web PWA** | Live via `https://medilo-678728763778.asia-southeast1.run.app/manifest.webmanifest` (Chrome **Install App** / Safari **Add to Home Screen** — covers iPhone users) |

## Demo Credentials (Judge Access Only)

> Keep this sheet private to judges; admin credentials do **not** appear anywhere in the web UI.

| Role | Email | Password | Notes |
| --- | --- | --- | --- |
| **Patient (synthetic)** | `patient@medilo.demo` | `PatientDemo!2026` | Also available via the one-click **Fill demo patient** button on `/login`. |
| **Admin** | `admin@medilo.demo` | Configured via `SEED_ADMIN_PASSWORD` hosting secret | Use `AdminDemo!2026` only in local PGlite dev; set strong `SEED_ADMIN_PASSWORD` before publishing. |

## Cold-Start Behavior & Pre-Demo Warm-Up Checklist

- Cloud SQL Developer Edition scales to zero after idle periods. Measured in `asia-southeast1` against the live published URL (`https://medilo-678728763778.asia-southeast1.run.app`):
  - Initial `/api/v1/health` hit (first request after publish): **181ms** (`TTFB=0.181s`, `environment: "production"`, `database: "ok"`).
  - Second warm `/api/v1/health` hit: **103ms** (`TTFB=0.103s`); smoke `/api/v1/health`: **34ms**.
  - Live API latency: `/api/v1/catalog` **92ms** (`20 services, 8 cities`), `/api/v1/estimates` **68ms**, login+me **88ms**.
  - Raw Cloud SQL SQL execution (`ExecuteSql`): **1.4ms–8.0ms**; idempotent seed (`npm run db:seed`, incl. `npm`/`tsx` startup): **2.63s / 2.73s** (`seeded=false`).
  - Live smoke (`npm run smoke -- https://medilo-678728763778.asia-southeast1.run.app`): **16/16 checks passed**.
  - _Note:_ A true scale-to-zero DB wake-up from idle sleep was not forced during this run; allow 3–10 seconds on the very first request after long inactivity.
- **5 minutes before judging:**
  1. Open `https://medilo-678728763778.asia-southeast1.run.app/api/v1/health` and confirm `{ "status": "ok", "database": "ok" }`.
  2. Open `/estimator` and run **Cataract surgery** in **Jaipur** to warm both Cloud SQL connection pool and Next.js SSR routes.
  3. Open `/providers` once and verify facility cards + OpenStreetMap embed load cleanly.
  4. Keep the tab open or refresh once ~2 minutes before presenting.

## 5-Minute Judge Walkthrough

1. **Discover Care (`/providers`):** Filter by **Jaipur** or **Lucknow**, switch between English and **हिंदी** in the top bar, and open **Pink City Eye Hospital** to inspect synthetic source provenance, freshness dates, and keyless OpenStreetMap embed.
2. **Itemised Cost Estimator (`/estimator`):** Select **Cataract surgery** in **Jaipur**. Compare Pink City Eye Hospital vs Arogya Care Hospital line-by-line (consultation, biometry, procedure, medicines, follow-up), then check **Normal delivery** in **Coimbatore** to see how missing follow-up pricing is flagged honestly rather than guessed.
3. **Safe Care Guide & Emergency Guardrail (`/assistant`):** Ask a question in Hindi or English (`"Chest pain"` immediately returns deterministic **108 / 112** guidance without waiting for AI). Try the offline rule-based Care Guide.
4. **Private Family Care Plan (`/login` -> `/care-plan`):** Click **Fill demo patient** and sign in to view Ananya's cataract care journey, planned vs paid expenses, reminders, and saved providers.
5. **Admin Governance & Audit Trail (`/admin`):** Sign in as `admin@medilo.demo`, inspect stats and pricing provenance, edit a record, and verify the transactional before/after audit log entry.
6. **PWA & Offline Readiness:** Trigger **Install App** (or Add to Home Screen on iOS/Android) and verify `/offline-emergency.json` emergency numbers remain reachable offline.

## Presentation Outline (5 Slides)

1. **Problem:** Unexpected out-of-pocket hospital bills across Tier 2 & Tier 3 India (`60%+` paid directly by families with zero upfront price clarity).
2. **Solution — Medilo:** Transparent, source-attributed episode cost estimator + local facility discovery + safe navigation + private care plan.
3. **What Makes Medilo Honest:** No invented ranges when data is incomplete; emergency **108/112** guardrail before AI; offline rule-based care guide.
4. **Architecture:** Single-container Next.js 16 + Fastify 5 loopback API + managed Cloud SQL PostgreSQL + Leaflet/OSM maps + installable Web PWA + isolated Android-only Expo SDK 58 app (`com.medilo.app`).
5. **Live Demo & Impact:** End-to-end cataract cost comparison -> care plan -> admin tariff audit.
