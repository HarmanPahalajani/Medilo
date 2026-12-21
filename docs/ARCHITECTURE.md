# Medilo — System Architecture

## 1. Topology
Medilo runs as a **single-container** Node application (`server.mjs`):
- **Web + PWA (`@medilo/web`, Next.js 16.5.3 App Router):** Listens on the host-injected `PORT` (default `3000` locally) and proxies `/api/v1/*` via `frontend/src/app/api/v1/[...path]/route.ts`, forwarding `X-Forwarded-For`, `X-Forwarded-Host`, and `X-Forwarded-Proto`.
- **API (`@medilo/api`, Fastify 5.12.10):** Listens strictly on internal loopback `127.0.0.1:4000` (`trustProxy: true`), using rightmost non-empty `X-Forwarded-For` hop for per-IP rate limiting.
- **Shared Contracts (`@medilo/shared`):** Single source of truth for Zod schemas, plain-English `ROUTES`, brand constants, and EN/HI i18n strings.
- **Isolated Mobile (`mobile/`, Expo SDK 58):** Excluded from root `workspaces` so zero React Native/Expo packages enter the web bundle. Authenticates via `Authorization: Bearer` JWT stored in `expo-secure-store`.

## 2. Data & Intelligence Layers
- **Database:** Drizzle ORM (`backend/src/db/schema.ts`, 20 tables) over Cloud SQL PostgreSQL (`SQL_*` env vars) in production and embedded `PGlite` (`devDependencies` only) for local dev and Vitest.
- **Maps:** 100% keyless **Leaflet + OpenStreetMap** (`leaflet@1.9.4` + `react-leaflet@5.0.0`, dynamic `{ ssr: false }`) on web and OSM directions URLs on mobile.
- **Cost & Decision Support:** Pure-TypeScript `providerRanker.ts` (weighted cost/distance/trust + hidden travel/stay/consumables costs), `mlCostPredictor.ts` (`P25/P50/P75` quantile predictor), `schemeService.ts` (PM-JAY, 70+ Vaya Vandana, CGHS, ESIC), and `submissionService.ts` (IQR/MAD outlier flagging + admin audit trail).
- **AI & Document Pipeline:** Driven strictly by `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL` (`aiConfig.ts`) with deterministic non-AI fallbacks for care navigation, SSE streaming, bill line-item auditing, and bilingual EN/HI report summarization.
