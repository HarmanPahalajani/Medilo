# coss UI components (vendored from the official registry)

coss UI (formerly Origin UI, <https://coss.com/ui>) is distributed through a
shadcn-compatible registry. Two small components were vendored from
`https://coss.com/ui/r/<name>.json` on 2026-12-20:

- `alert.tsx` — `@coss/alert` (callout with default/error/info/success/warning variants)
- `spinner.tsx` — `@coss/spinner` (loading indicator built on lucide's `Loader2Icon`)

Only the import alias (`@/registry/default/lib/utils` → `@/lib/utils`) and a header
comment were changed. They rely on the theme tokens declared in `src/app/globals.css`
(`card-foreground`, `muted-foreground`, `destructive`, `info`, `success`, `warning`).

Re-fetch with `node scripts/vendor-coss-ui.mjs` from the repository root.

Usage in this app: `Alert` renders medical disclaimers, emergency notices, honest
"assistant unavailable" states, API errors and success messages.
