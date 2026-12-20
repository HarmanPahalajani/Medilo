# Swasthya Setu

**A healthcare navigator for Tier 2 and Tier 3 India.** Find care, compare indicative costs, get
safe navigation guidance, and organise next steps in a private care plan.

> **Demo build.** All providers, prices, sources and seeded care-plan entries are synthetic. They
> are not real hospitals, tariffs or medical advice. Do not enter real patient information. For an
> emergency in India, call **108** or go to the nearest emergency department.

## Run it locally

**Requirements:** Node.js 20.9+ and npm. No PostgreSQL server, Docker or AI key is required.

```powershell
npm install
Copy-Item .env.example .env  # optional; local defaults also work
npm run dev
```

`npm run dev` applies database migrations, seeds the demo data if the directory is empty, then
starts both servers:

- Web app: <http://localhost:3000>
- API: <http://localhost:4000>
- Health check: <http://localhost:4000/api/v1/health>

The database is embedded PGlite and is stored in `backend/.data/pgdata` by default. The API is
single-process for this directory; do not start a second API or run migrations while it is in use.

## Judge walkthrough (about 5 minutes)

Swasthya Setu is built around the decisions a family makes before a care visit: where to go, what a
care episode may cost, and how to keep track of next steps. Its differentiator is **transparent
uncertainty**: synthetic data is labelled, price sources and dates are shown, missing costs are
never invented, and guidance remains useful when AI is not configured.

1. **Find care:** Open provider search and filter by city, specialty or service. Open a provider to
   see its demo notice, services, indicative prices and keyless map.
2. **Compare costs:** Choose **Cataract surgery** in **Jaipur** in the estimator. Expand the
   provider options to inspect itemised ranges, confidence, source dates and comparison factors.
   The dataset also includes a deliberately missing component to demonstrate how incomplete prices
   are flagged instead of guessed.
3. **Get safe guidance:** Open the assistant's guided finder and try a specialty question in English
   or Hindi. AI chat is clearly marked unavailable by default; emergency phrases return 108
   guidance without an AI call.
4. **Plan privately:** Sign in as the demo patient to review saved providers, appointments,
   planned expenses and reminders. These are private planning records, not bookings.
5. **See data governance:** Sign in as the demo admin to browse the directory, make a small demo
   data change, then view its before/after audit entry.

All seed records are synthetic; never use their contact details to seek care.

| Demo role | Email | Password |
| --- | --- | --- |
| Patient | `patient@swasthyasetu.demo` | `PatientDemo!2026` |
| Admin | `admin@swasthyasetu.demo` | `AdminDemo!2026` |

The login form can fill either demo account for you. Set `SEED_ADMIN_PASSWORD` before the first
seed to change the demo admin password; never use demo credentials in a real deployment.

## What works

- **Provider discovery**: search and paginated filters for city, specialty, provider type, service,
  indicative price and optional straight-line distance.
- **Provider details**: service list, contact/location fields, synthetic price records, source and
  freshness information, and OpenStreetMap embed without a map key.
- **Cost estimator**: deterministic itemised ranges and provider comparisons. Missing components
  are excluded and called out; old or incomplete data lowers confidence. Results are not quotes.
- **Assistant**: an optional server-side OpenAI-compatible provider, plus a separate English/Hindi
  rule-based specialty finder. No key means an honest unavailable state, not a simulated AI answer.
  Emergency phrases bypass the AI provider and return 108 guidance.
- **Private care plan**: patient accounts can save providers, plans, appointments, expenses and
  reminders. API ownership checks prevent another account from reading or changing those records.
- **Privacy controls**: consent on registration, clear saved care data, and delete a self-created
  account. Seeded demo accounts cannot be deleted.
- **Admin**: protected provider, service, source and pricing management with validation and a
  transactional audit trail. Admin endpoints are not public.

## Project flow and structure

The code is split into **frontend**, **backend**, and **shared contracts**. A request travels from
the screen through the web API client to a Fastify route, then a service applies the rules and a
repository reads or writes PGlite through Drizzle. Shared Zod schemas keep API inputs and UI types
consistent.

```text
frontend/               Next.js screens, shared UI and browser API client
  src/app/              Route pages and screen-specific UI
  src/components/       Shared components and design primitives
  src/lib/              API client, auth context, formatting and map adapter
backend/                Fastify API, database and business rules
  src/routes/           HTTP endpoints and request validation
  src/services/         Estimator, auth, care-plan, assistant and admin rules
  src/repositories/     Database queries and DTO mapping
  src/db/               PGlite client, Drizzle schema and seed
  drizzle/              SQL migrations
  test/                 API integration, estimator and rate-limit tests
packages/shared/       Shared Zod schemas, enums and API DTOs
scripts/               Scripts to refresh locally vendored UI components
```

### Main request paths

- The browser calls `/api/v1/*` on the frontend origin. Next.js rewrites those requests to Fastify,
  keeping session cookies first-party.
- Routes validate shared Zod schemas, then delegate to a service. Services use repositories for
  database access; the estimator is a pure, deterministic function.
- PGlite runs PostgreSQL-compatible SQL through Drizzle. SQL migrations live in
  `backend/drizzle/`; the seed is synthetic and safe to load in a fresh local database.
- Patient endpoints require a signed session and enforce ownership. Admin writes require the
  admin role and store before/after snapshots in the same transaction as the change.

### Database contents

The seed contains **17 providers, 20 services, 3 synthetic sources and 105 synthetic price records**
across Jaipur, Lucknow, Indore, Nagpur, Coimbatore, Bhopal, Patna and Surat. A missing follow-up
price is deliberate so the estimator's incomplete-data behavior can be tried. No seeded provider
or price source is represented as real or externally verified.

## Configuration

The API reads `.env` from the repository root. The frontend can read Next.js overrides from
`frontend/.env.local`.

| Variable | Default | Purpose |
| --- | --- | --- |
| `NODE_ENV` | `development` | Use `production` only with a real `JWT_SECRET`. |
| `PORT` | `4000` | Fastify API port. |
| `WEB_ORIGIN` | `http://localhost:3000` | Allowed web origin for API cookies/CORS. |
| `JWT_SECRET` | development-only fallback | Required in production; at least 32 characters. Generate with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. |
| `PGLITE_DATA_DIR` | `./.data/pgdata` | Embedded database path, relative to `backend`. |
| `SEED_DEMO_ON_START` | `true` | Seed demo data locally; production seeding requires explicitly setting it to `true`. |
| `SEED_ADMIN_PASSWORD` | `AdminDemo!2026` | Password for the seeded demo admin; set before first seed. |
| `AI_API_KEY` | empty | Optional; enables AI chat. The key stays on the server. |
| `AI_BASE_URL` | `https://api.openai.com/v1` | OpenAI-compatible Chat Completions endpoint. |
| `AI_MODEL` | `gpt-4o-mini` | Model sent to that endpoint. |
| `API_ORIGIN` *(web)* | `http://localhost:4000` | API destination for the Next.js rewrite. |
| `NEXT_PUBLIC_MAP_PROVIDER` | `osm` | `osm` uses a keyless embed; `google` selects a Google Maps directions link. |

`.env.example` contains local demo values and placeholders, not production credentials. Generate a
unique production signing secret and configure your own AI provider if needed.

## Useful commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Migrate/seed, then run API and web development servers. |
| `npm run dev:api` / `npm run dev:web` | Run one development server. |
| `npm run db:setup` | Apply pending migrations and seed an empty directory. |
| `npm run db:migrate` / `npm run db:seed` | Run one database step. |
| `npm test` | Run the API unit and integration suite. |
| `npm run typecheck` | Type-check API and web. |
| `npm run build` | Build/type-check the API and build the web app. |

To restore a clean **demo-only** database: stop the API, remove only
`backend/.data/pgdata`, then run `npm run db:setup`. This deletes local demo accounts and saved
care-plan data in that directory.

For production-style local servers, run `npm run build`, `npm run db:setup`, then in separate
terminals run `npm run start -w @swasthya/api` and `npm run start -w @swasthya/web`.

## Tests and checks

```powershell
npm test
npm run typecheck
npm run build
```

The API suite covers estimator totals and confidence, provider filters and pagination, request
validation, auth and role checks, care-plan ownership, admin writes/auditing, assistant safety and
rate limits. Tests use an in-memory PGlite database. No live AI provider is called in tests.

## UI components and motion

The app uses React Bits selectively on the home page and vendored components from the official
registries, with no added runtime dependency:

- React Bits `SpotlightCard-TS-TW` and `ShinyText-TS-TW` from
  <https://reactbits.dev/r/SpotlightCard-TS-TW.json> and
  <https://reactbits.dev/r/ShinyText-TS-TW.json>.
- coss UI (formerly Origin UI) `alert` and `spinner` from
  <https://coss.com/ui/r/alert.json> and <https://coss.com/ui/r/spinner.json>.

The vendored source and refresh instructions are in `frontend/src/components/react-bits/README.md`,
`frontend/src/components/coss/README.md`, and `scripts/`. Alerts, buttons, forms and navigation use
native semantic elements where that is simpler and more accessible. Motion is subtle and respects
`prefers-reduced-motion`.

## Safety and demo limitations

- **Synthetic records only:** no real provider directory, patient data or tariff ingestion. Confirm
  any real-world provider, availability and price independently.
- **Not clinical advice:** the guide navigates to specialties; it does not diagnose, prescribe or
  triage. In an emergency, call 108.
- **AI is optional:** without `AI_API_KEY`, only deterministic guide and emergency paths work. When
  enabled, up to 12 chat messages are sent to the configured provider; emergency messages are not.
- **Not a booking service:** appointments are private planning notes and are not sent to providers.
- **Indicative costs only:** estimates do not account for complications, insurance, government
  schemes, travel or care not listed in the dataset.
- **Local database:** PGlite is single-process and intended for demos/development, not production
  traffic or multiple API replicas. For a hosted PostgreSQL deployment, switch the Drizzle client
  and migrator in `backend/src/db/` and use the existing SQL schema as the migration source.
- **Map privacy:** provider detail pages load map tiles from OpenStreetMap. No map SDK key or
  geolocation permission is needed.
- **Language/accessibility:** English and Hindi are supported in the assistant; the rest of the UI
  is English. The app includes keyboard focus states and reduced-motion support; automated
  accessibility audits have not been run.
