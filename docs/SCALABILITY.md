# Medilo — Scalability & Operations

## 1. Single-Container & Database Scaling
- **Stateless Web + API:** Next.js and Fastify share a single container (`server.mjs`) with zero in-memory session state (`jose` signed JWTs). Horizontal scaling on Cloud Run only requires shared `JWT_SECRET` and Cloud SQL `SQL_*` credentials.
- **Cloud SQL Connection Pooling:** `pg.Pool` connects lazily on demand and falls back to `PGlite` when `SQL_HOST` is not configured.

## 2. Cost & Quota Controls
- **Hardcoded AI Caps:** `MAX_AI_CALLS_PER_DAY = 250` and `MAX_AI_CALLS_PER_IP_PER_DAY = 15` protect upstream AI budgets while falling back seamlessly to the deterministic care guide and SSE fallback.
- **Zero-Key External Services:** Leaflet + OpenStreetMap tiles and Overpass/Nominatim queries require no paid API keys and include fallback Overpass endpoints.
- **Compact Production Artifact:** `scripts/clean-next-build.mjs` strips source maps and Turbopack caches, while `mobile/` is excluded from root `workspaces` so Cloud Run deployments remain fast and lightweight.
