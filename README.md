# Medilo

**Know the real cost of care.** A healthcare navigation, indicative cost estimation, and private care planning platform built for families in Tier 2 and Tier 3 India.

> **Demo notice:** All seeded providers, tariffs, sources, and care-plan entries are synthetic. Confirm live availability and written estimates directly with facilities. For medical emergencies in India, call **108** or **112**.

## Quick Start (Local Development)

**Requirements:** Node.js `20.9+` and `npm`. Local development uses embedded **PGlite** (`backend/.data/pgdata`) with zero external database setup.

```bash
npm ci
cp .env.example .env   # optional; sensible local defaults are built in
npm run dev
```

- Web app & API proxy: <http://localhost:3000>
- Internal API (loopback only): `http://127.0.0.1:4000`
- Health check: <http://localhost:3000/api/v1/health>

## Production Topology & Commands

In production (`npm run build && npm run start`), root `server.mjs` runs a **single container** supervising Fastify on `127.0.0.1:4000` and Next.js on `0.0.0.0:$PORT`, with Cloud SQL for PostgreSQL configured via `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, and `SQL_DB_NAME`.

| Command | Purpose |
| --- | --- |
| `npm run check` | Typecheck backend & web, run Vitest suite, and compile production builds |
| `npm run build` | Production build for API & Next.js |
| `npm run start` | Single-container production server (`node server.mjs`) |
| `npm run db:migrate` / `npm run db:seed` | Run Drizzle migrations or idempotent demo seed |
| `npm run smoke -- <base-url>` | Run live end-to-end verification checks against a running URL |

See [`docs/DEPLOY.md`](docs/DEPLOY.md), [`docs/MOBILE_RELEASE.md`](docs/MOBILE_RELEASE.md), [`docs/SUBMISSION.md`](docs/SUBMISSION.md), [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`docs/EVALUATION.md`](docs/EVALUATION.md), [`docs/PRIVACY.md`](docs/PRIVACY.md), and [`docs/SCALABILITY.md`](docs/SCALABILITY.md).
