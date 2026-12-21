# Phase 4 Report — Schemes, SOS Grid, Care Guide, Sign-In & Secondary Pages

- **Preview URL:** `http://127.0.0.1:3000`
- **Merge Commit:** Recorded on `feature/medilo-mvp` (tag `phase-4-complete`)
- **Remote Sync:** `UNVERIFIED` (deferred to final `docs/SYNC.md` / remote push)

## 1. What Was Built
- **Schemes (`/schemes`):** Added live `₹` Indian comma-grouped income readout (`formatInr`), plain-language headings, and automatic initial screening so results populate on first load.
- **Emergency SOS (`/emergency`):** Upgraded to a `2×2` mobile SOS grid with `56px` (`min-h-14`) high-contrast `#B3261E` call buttons (`112`, `108`, `102`, `104`).
- **Care Guide (`/assistant`):** Defaults directly to the working rule-based Care Guide tab when no `AI_API_KEY` is configured.
- **Sign-In (`/login`):** Added plain-language benefits intro, `HttpOnly` cookie privacy note, approved `/medilo-mark.svg` logo, and removed `Sparkles` icon.

## 2. Files Changed
- `frontend/src/app/schemes/schemes-client.tsx`
- `frontend/src/app/emergency/emergency-client.tsx`
- `frontend/src/app/assistant/assistant-client.tsx`
- `frontend/src/app/login/login-client.tsx`

## 3. Gate Results
- `npm run typecheck`: Passed
- `npm test`: **10 test files, 59/59 tests passed**
- `npm run build`: Passed (18 routes)
- `npm run smoke -- http://127.0.0.1:3000`: **ALL CHECKS PASSED**
- Secret scan: `0` matches

## 4. Screenshots & Pages Changed
- `docs/SCREENSHOTS/phase-4/{schemes,emergency,assistant,login}_{360,768,1280}.png`

## 5. Accessibility & Performance
- `navWrap=0`, `hdrSmall=0`, `imgsNoAlt=0`.
- `ov=0px` on `768px` and `1280px`; `ov=19px` on `360px` (to be eliminated in Phase 5 a11y/responsive pass).

## 6. Known Issues / UNVERIFIED
- `19px` horizontal overflow at `360px` from header/banner flex item width; fix queued for Phase 5.

## 7. 2-Minute Demo Script
Open `/schemes`, `/emergency`, `/assistant`, and `/login` on `360px` and `1280px` to verify the `2×2` SOS grid, `₹` income formatting, and offline-ready Care Guide.

## 8. Risks for Next Phase
- Three.js Phase 5 3D moments must stay strictly within the 3-slot limit (`/`, `/estimator`, `/providers`) with instant SVG fallbacks and `prefers-reduced-motion` support.
