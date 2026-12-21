# CONTEXT (last updated: 2026-12-21T07:05:00-08:00 — UI Redesign Phase 1 Audit & Design System)

## 1. Project in one paragraph
Medilo (formerly Swasthya Setu) is a healthcare navigation, indicative cost estimation, and private care-planning platform (Web + PWA + Android preview APK) for Tier 2 and Tier 3 India (`"Know the real cost of care."`). Strict rules: no diagnosis/prescribing/dosing, all cost estimates labelled indicative with sources/dates/confidence, missing data flagged never invented, synthetic/authorized public data only, explicit privacy/consent/deletion controls, and graceful degradation without AI keys or network.

## 2. Current stage / phase
- Stage/Phase: **Complete UI Redesign — Phase 1 (Audit & Design System) complete**
- Approval status: **STOPPED at Phase 1 gate** awaiting explicit user `"approved"` before modifying web/mobile UI files in Phase 2 (`docs/DESIGN.md`, `docs/SCREENSHOTS/before/`)
- Next gate: User approval of `docs/DESIGN.md` tokens, typography, logo usage, EN/HI review items, and Phase 1 audit before starting Phase 2 (Design System + Brand Logo + Shell & Navigation)

## 3. Environment facts (VERIFIED only)
- Live Published URL: **`https://medilo-678728763778.asia-southeast1.run.app`** (16/16 smoke checks passed, Cloud SQL UUIDs verified identical, Bearer JWT verified live)
- Versions: Node v22.24.0, npm 10.9.9, Next.js 16.5.3, React 19.3.1, Fastify 5.12.10, Drizzle ORM 0.45.4, PGlite 0.6.3 (devDependencies only), Zod 4.6.7, Vitest 5.1.2; Expo SDK 58 (`58.1.4`, Expo Go compatible)
- OS/shell: Debian GNU/Linux 12 (bookworm), bash; scripts cross-platform with Windows PowerShell
- Topology: Single container (`server.mjs`) — Next.js listens on host `PORT` (or `DEFAULT_APP_PORT=3000` in dev), proxying `/api/v1/[...path]` with `X-Forwarded-For`, `X-Forwarded-Host`, `X-Forwarded-Proto` to Fastify on `127.0.0.1:4000` (`trustProxy: true`)
- Cloud SQL: Instance `ai-studio-6f1fc090` (`asia-southeast1`, project `stunning-cedar-wf900`) live; all 20 tables (`0004_exotic_magneto.sql`) verified via `ExecuteSql`
- Firebase OAuth: Optional Google Sign-In via `@firebase/app` + `@firebase/auth` (replaced umbrella `firebase`), verified server-side via `jose` RS256 JWKS (`D-013`, removing `firebase-admin`); `users.firebase_uid` stays nullable/`NULL` for `jose` email/password & mobile Bearer users (`D-009`)
- Maps & Env changes (`D-010`): Google Maps completely removed (`NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, `NEXT_PUBLIC_MAP_PROVIDER`, Google Maps branches gone); `OSM_CONTACT_EMAIL` moved to constant `"contact@medilo.demo"` in `backend/src/config/env.ts`. All web maps use **Leaflet** (`leaflet@1.9.4` + `react-leaflet@5.0.0`, dynamic `{ ssr: false }`, custom SVG teal pins, free OpenStreetMap tiles).
- Build size (`D-013`): `frontend/.next` reduced to `5.1 MB` (`scripts/clean-next-build.mjs`), `node_modules` cut `810 MB -> 540 MB` (`prodOnlyMB` `601.5 MB -> 389.0 MB`), and full gzipped archive cut from `~255 MB -> 144 MB`

## 4. Repository map (only what matters)
- `frontend/` — Next.js 16.5.3 App Router + PWA (`@medilo/web`, `src/app/api/v1/[...path]/route.ts`, `manifest.ts`, `public/sw.js`, PNG icons)
- `backend/` — Fastify 5 + Drizzle + Cloud SQL `pg` / lazy PGlite dev (`@medilo/api`, migration `0003_opposite_zombie.sql`)
- `packages/shared/` — Shared Zod schemas, routes, brand, EN/HI i18n (`@medilo/shared`)
- `mobile/` — **Isolated** Android-only Expo SDK 58 app (`com.medilo.app`, NOT in root `workspaces`, Bearer JWT in `expo-secure-store`, pointed at `https://medilo-678728763778.asia-southeast1.run.app`, keyless direction URLs)
- `scripts/` — `smoke.ts`, `generate-pwa-icons.mjs`, `clean-next-build.mjs`
- `src/db/` — Root Drizzle config/schema re-export for AI Studio `cloudsql.UpdateSchema`
- `server.mjs` — Single-container production supervisor
- `docs/` — `SUBMISSION.md`, `DEPLOY.md`, `MOBILE_RELEASE.md`, `PHASE_REPORTS.md`, `ARCHITECTURE.md`, `EVALUATION.md`, `PRIVACY.md`, `SCALABILITY.md`

## 5. Naming scheme & Answers (APPROVED)
- Product: **Medilo** (`"Know the real cost of care."`), branch `feature/medilo-mvp` (never touch original `main`)
- Mobile ID: `com.medilo.app` (provisional); Primary = EAS Android `preview` APK (`docs/MOBILE_RELEASE.md`); Universal Fallback = Web PWA (covers iPhone users; iOS native build and Expo Go QR skipped per `D-011`)
- DB: Cloud SQL for PostgreSQL via AI Studio (`SQL_*` vars); PGlite locally/tests (`devDependencies`); `SEED_DEMO_ON_START=true` idempotent upsert; patient-only demo quick-fill (admin creds in `docs/SUBMISSION.md` only)

## 6. Work done so far
- Stage 0 & 1 complete (`REPO_AUDIT.md`, `IMPLEMENTATION_PLAN.md`, `DECISIONS.md` `D-001`..`D-011`)
- Phase 0 verified **live** on `https://medilo-678728763778.asia-southeast1.run.app`:
  - `npm run smoke -- https://medilo-678728763778.asia-southeast1.run.app`: **16/16 passed** (`health` 181ms initial / 103ms warm / 34ms in smoke)
  - Bearer JWT parity verified live (`X-Client-Type: mobile` -> JWT -> `/api/v1/auth/me` with `Authorization: Bearer`, no cookie)
  - Cloud SQL UUID match verified between live URL and `cloudsql.ExecuteSql`
  - `bun.lock` added to `.gitignore` (retained locally in preview container for fast boots; `package-lock.json` committed)
  - Build size cut from 235 MB -> 4.6 MB (`frontend/.next`); prod deps cut by 135 MB
- Phase 1 complete locally (awaiting publish & external EAS APK build):
  - `X-Forwarded-For` tightened to rightmost non-empty hop in `frontend/src/app/api/v1/[...path]/route.ts` and `backend/src/lib/http.ts` (`backend/test/clientIp.test.ts` — 5 tests)
  - Isolated `mobile/` scaffolded (Expo SDK 58, Android-only, `com.medilo.app`, Providers + OSM GPS, Provider Detail + keyless directions, Cost Estimator, Care Guide / AI Q&A with 108/112 banner, Auth-gated Care Plan + reminders, Profile & Privacy + helplines, Login/Register with patient-only demo quick-fill)
  - `docs/MOBILE_RELEASE.md`, `DECISIONS.md` (`D-011`), `docs/SUBMISSION.md` updated for Android preview APK only

## 7. In progress right now
- Stopped at Phase 1 gate awaiting user approval before Phase 2.

## 8. Open questions / blockers
- Dev URL: `https://ais-dev-rknvwwtkc7xyu63tgzdyin-915556728219.asia-southeast1.run.app` (auth-gated)
- Published URL: `https://medilo-678728763778.asia-southeast1.run.app` (**live & verified** — republish when ready to roll out Leaflet map + `X-Forwarded-For` hardening)
- External action for APK: Running `eas build -p android --profile preview` requires an Expo account / `eas login` outside this sandbox container (PowerShell commands in `docs/MOBILE_RELEASE.md`).

## 9. Known issues / UNVERIFIED items
- EN/HI i18n is **partial**: foundation (`packages/shared/src/i18n.ts`, `LanguageProvider`, header toggle) + home, header, emergency banner, PWA controls, and `/login` are wired; remaining web pages (`/providers`, `/estimator`, `/assistant`, `/care-plan`, `/privacy`, `/admin`) expand in Phase 1–2.
- `expo-speech-recognition` is APK-only (not Expo Go) and must be guarded in Phase 1–2.
- AI assistant runs in `unavailable` (deterministic offline care-guide) mode until `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL` are configured.
- True scale-to-zero Cloud SQL sleep wake-up latency was not forced during this run; pre-demo warm-up is documented in `docs/SUBMISSION.md`.

## 10. Hard rules reminder (never delete this section)
- No diagnosis; estimates labelled indicative with sources/dates/confidence
- Synthetic or authorised data only; no secrets in git; ONLY `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL`
- Never proceed past an approval gate without explicit user approval; never claim deployed unless verified live
- Never expose admin credentials on public pages

## 11. Resume instructions
1. Read `CONTEXT.md`, `DECISIONS.md`, `IMPLEMENTATION_PLAN.md`.
2. Await user approval after Phase 1 report before starting Phase 2.
