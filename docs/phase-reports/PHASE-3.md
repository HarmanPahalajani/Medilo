# Phase 3 Report — Home, Find Care Map & Cost Estimator Layout

- **Preview URL:** `http://127.0.0.1:3000`
- **Merge Commit:** Recorded on `feature/medilo-mvp` (tag `phase-3-complete`)
- **Remote Sync:** `UNVERIFIED` (deferred to final `docs/SYNC.md` / remote push)

## 1. What Was Built
- **Home (`/`):** Removed blurred decorative blobs, `ShinyText`, `Sparkles`, and `SpotlightCard` glow/grain; replaced with calm hairline `.surface-card` blocks and plain sentence-case copy.
- **Find Care (`/providers`):** Switched to a list-first mobile layout and `58% / 42%` sticky map split on desktop, plus a 6-second OpenStreetMap tile timeout fallback in `LeafletMap`.
- **Cost Estimator (`/estimator`):** Switched to a `36%` sticky form / `64%` itemized comparison split on desktop with `min-w-0` grid containers.

## 2. Files Changed
- `frontend/src/components/home-hero.tsx`, `frontend/src/app/page.tsx`
- `frontend/src/components/leaflet-map.tsx`, `frontend/src/app/providers/providers-client.tsx`
- `frontend/src/app/estimator/estimator-client.tsx`

## 3. Gate Results
- `npm run typecheck`: Passed
- `npm test`: **10 test files, 59/59 tests passed**
- `npm run build`: Passed (18 routes)
- `npm run smoke -- http://127.0.0.1:3000`: **ALL CHECKS PASSED**
- Secret scan: `0` matches

## 4. Screenshots & Pages Changed
- `docs/SCREENSHOTS/phase-3/{home,providers,estimator}_{360,768,1280}.png`

## 5. Accessibility & Performance
- `navWrap=0`, `hdrSmall=0`, `imgsNoAlt=0` across all captured routes.
- Lighthouse / axe CLI: `UNVERIFIED` (not installed).

## 6. Known Issues / UNVERIFIED
- `estimator_360.png` still reports `ov=19px` inside a wide inner table/select on `360px` (will be cleaned up in Phase 5 responsive polish).

## 7. 2-Minute Demo Script
Visit `/`, `/providers`, and `/estimator` at `1280px` and `360px` to verify the clean hairline cards, side-by-side sticky map, and 36%/64% estimator layout.

## 8. Risks for Next Phase
- Secondary pages (`/schemes`, `/emergency`, `/assistant`, `/bill-review`, `/care-plan`, `/profile`) need consistent plain-language copy and Indian rupee formatting in Phase 4.
