# Medilo — Cloud Deployment Runbook

## Architecture (Single-Container)

Medilo runs inside a single Node.js 22 container:
1. `server.mjs` launches Fastify privately on loopback `127.0.0.1:4000` (never exposed publicly).
2. Next.js 16 listens publicly on `0.0.0.0:$PORT` (injected by Cloud Run / AI Studio, defaulting to `3000` locally).
3. Next.js App Router (`frontend/src/app/api/v1/[...path]/route.ts`) proxies `/api/v1/*` to `127.0.0.1:4000` while forwarding `X-Forwarded-For`, `X-Forwarded-Host`, `X-Forwarded-Proto`, `Cookie`, and `Set-Cookie` headers so rate limiting, CSRF origin verification, and first-party `HttpOnly; Secure; SameSite=Lax` cookies work end-to-end.
4. Managed **Cloud SQL for PostgreSQL** (`ai-studio-6f1fc090`, region `asia-southeast1`) is connected via discrete `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, and `SQL_DB_NAME` environment variables injected by AI Studio / Cloud Run. Local dev & tests continue to use embedded `PGlite`.

## Required Hosting Secrets (AI Studio Publish / Cloud Run)

Set these secrets in AI Studio Secrets / Cloud Run environment before clicking **Publish**:

| Variable | Required in Prod | Description |
| --- | --- | --- |
| `JWT_SECRET` | Yes (>= 32 chars) | Generate with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `SEED_DEMO_ON_START` | Recommended `true` | Enables idempotent lazy seeding (`17` providers, `20` services, `105` synthetic price rows) without overwriting edits. |
| `SEED_ADMIN_PASSWORD` | Yes | Strong password synced to the seeded `admin@medilo.demo` account. Record only in your private judge sheet. |
| `APP_URL` | Auto-injected by host | Public HTTPS origin allowed by CORS & CSRF origin guard. |
| `WEB_ORIGIN` | Optional override | Comma-separated additional allowed web origins. |
| `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME` | Auto-injected by Cloud SQL integration | Managed Postgres credentials (never commit or log). |
| `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL` | Optional | Server-side AI assistant credentials (capped at 15/IP/day and 250 global/day). |

## Database Migration & Seeding

1. Apply schema updates to Cloud SQL via AI Studio `cloudsql.UpdateSchema` (runs `npx drizzle-kit push --config=src/db/drizzle.config.ts --force`).
2. Seed synthetic demo dataset idempotently:
   ```bash
   SEED_DEMO_ON_START=true npm run db:seed
   ```
   Re-running `db:seed` never duplicates rows and never overwrites admin edits or patient care plans.

## Build, Verify, Publish & Smoke Check

Before every publish:
```bash
npm ci
npm run check
```
After publishing in AI Studio, verify the live deployment:
```bash
npm run smoke -- https://<your-published-domain>
```

## Git Export Workflow

This project is tracked on branch `feature/medilo-mvp` (preserving upstream `main`). Use AI Studio's **Save / Sync to GitHub** panel to export or push `feature/medilo-mvp` to GitHub without touching `main`.
