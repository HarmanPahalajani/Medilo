# Medilo — Evaluation & Verification

## 1. Automated Verification
- **Typecheck & Lint (`npm run typecheck`):** Strict TypeScript checking across `@medilo/api` and `@medilo/web`.
- **Unit & Integration Tests (`npm test`):** Vitest suite running against in-memory `PGlite` with full Drizzle migrations (`0000`–`0004`) and deterministic seeding:
  - `test/api.test.ts` — Core auth, catalog, providers, estimates, care plans, and admin RBAC.
  - `test/costEstimator.test.ts` — Itemized cost breakdown and missing-component flagging.
  - `test/clientIp.test.ts` — Rightmost-hop `X-Forwarded-For` parsing.
  - `test/rateLimit.test.ts` — Per-IP login rate limiting and standard error envelope.
  - `test/openStreetMapService.test.ts` — Overpass fallback resilience.
  - `test/phase2DecisionSupport.test.ts` — Haversine distance, hidden non-bill costs, weighted ranking, pre-visit kit, and family profile cross-user isolation.
  - `test/phase3Features.test.ts` — `P25/P50/P75` ML quantile predictor, Emergency SOS helplines/hospitals, and PM-JAY/70+/ESIC scheme matching.
  - `test/phase4DocumentsAi.test.ts` — Aadhaar/PAN/phone/email PII scrubbing, bill line-item auditing, bilingual red-flag report summarization, and SSE streaming fallback.
  - `test/phase5ModerationSecurity.test.ts` — IQR/MAD outlier flagging, admin moderation + `audit_events`, bulk tariff import, cross-user isolation, and secret-free health checks.

## 2. Production Build & Smoke Test
- `npm run build`: Compiles `@medilo/api`, builds `@medilo/web`, and runs `scripts/clean-next-build.mjs` to keep `frontend/.next` compact.
- `npm run smoke -- http://127.0.0.1:3000`: Verifies live SSR routes, `/api/v1/health`, `/api/v1/catalog`, patient login + itemized estimate + logout, assistant status, and `401` anonymous protection on admin endpoints.
