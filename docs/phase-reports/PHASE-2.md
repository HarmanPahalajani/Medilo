# Phase 2 Report — Design Tokens, Fonts, Approved Logo, Shell & Mobile 4-Tab Nav

- **Preview URL:** `http://127.0.0.1:3000` (local production `server.mjs`; live Cloud Run URL not modified per Section 6)
- **Merge Commit:** Recorded on `feature/medilo-mvp` (tag `phase-2-complete`)
- **Remote Sync:** `UNVERIFIED` (local git initialized from AI Studio Phase 1 import; see `docs/SYNC.md` at completion)

## 1. What Was Built
Medilo's visual shell was updated to the calm clinical design system in `docs/DESIGN.md`: self-hosted Plus Jakarta Sans + Noto Sans Devanagari fonts, the approved hand-and-coral-heart SVG logo, a single-line desktop header (`Find care`, `Cost estimator`, `Schemes`, `Care guide`, `Care plan`, `More ▾`), a 4-tab mobile bottom bar with persistent `SOS` pill, an accessible `108`/`112` emergency banner below the header, a 3-column `#0A2E2D` footer, and the matching 4-tab + `SOS` mobile shell in `mobile/`.

## 2. Files Changed
- **Web Tokens & Fonts:** `frontend/src/app/globals.css`, `frontend/src/app/layout.tsx`, `frontend/package.json` (`@fontsource/plus-jakarta-sans@^5.3.1`, `@fontsource/noto-sans-devanagari@^5.3.2`, MIT)
- **Logo Assets:** `frontend/public/medilo-mark.svg`, `frontend/public/medilo-logo.svg`, `frontend/src/app/icon.svg`
- **Shell Components:** `frontend/src/components/site-header.tsx`, `frontend/src/components/emergency-banner.tsx`, `frontend/src/components/site-footer.tsx`, `frontend/src/components/mobile-bottom-nav.tsx`
- **Mobile Shell:** `mobile/src/lib/theme.ts`, `mobile/app/(tabs)/_layout.tsx`, `mobile/app/(tabs)/more.tsx` (removed orphan `mobile/app/%28tabs%29`)

## 3. Gate Results
- `npm run typecheck`: Passed (`@medilo/api` + `@medilo/web`)
- `npm test`: **10 test files, 59/59 tests passed**
- `npm run build`: Passed (18 routes compiled, `.next/cache` cleaned)
- `npm run smoke -- http://127.0.0.1:3000`: **ALL CHECKS PASSED** (`26 services, 8 cities`, all SSR & Phase 2–5 API routes)
- Secret scan: `0` matches

## 4. Screenshots & Pages Changed
- `docs/SCREENSHOTS/phase-2/{home,providers,estimator}_{360,768,1280}.png`
- Pages affected: Global shell across all 18 routes (`navWrap=0`, `hdrSmall=0`, `imgsNoAlt=0`).

## 5. Accessibility & Performance
- Header nav wrap reduced from `9` wrapped links → **`0`** at `1280px`.
- Header small touch targets `< 44px` reduced → **`0`**.
- Lighthouse / axe CLI: `UNVERIFIED` (not installed; DOM checks verified via headless Chrome CDP).

## 6. Known Issues / UNVERIFIED
- `estimator_360.png` still shows `ov=19px` from the pre-Phase 3 estimator layout (scheduled for Phase 3).
- Mobile EAS APK build: `UNVERIFIED` (requires external `eas login`).

## 7. 2-Minute Demo Script
Open `/` at `1280px` and `360px` to show the single-line header, `More ▾` menu, `108`/`112` emergency banner below the header, and mobile 4-tab bottom bar + `SOS` pill.

## 8. Risks for Next Phase
- `/estimator` horizontal overflow (`19px` at `360px`) and `/providers` mobile map stacking must be resolved cleanly in Phase 3.
