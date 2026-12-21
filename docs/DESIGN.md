# Medilo — Design System & Phase 1 UI Audit

> **Status:** Phase 1 Specification (Pending user `"approved"` before Phase 2 code changes)  
> **Date:** 2026-12-21  
> **Platforms:** Web (`frontend/`, Next.js 16.5.3 + Tailwind v4) & Android APK (`mobile/`, Expo SDK 58 / React Native 0.89.1)  
> **Logo Source:** Approved hand-and-coral-heart mark (`public/assets/aistudio/Gemini_Generated_Image_47912f3b.png`)

---

## 0. Who We Design For

Families in Tier 2 and Tier 3 Indian cities searching on budget Android phones over patchy 3G/4G connections—often anxious, hurried, or coordinating hospital care on behalf of a parent. Every interface surface must feel **calm, safe, unmistakable, and plain-spoken** in both English and Hindi, never like a developer showcase.

---

## 1. Phase 1 Multi-Viewport Audit (`360px`, `768px`, `1280px`)

### 1.1 Capture & Measurement Environment

- **Before Screenshots (`/docs/SCREENSHOTS/before/`):** 42 hydrated full-page PNG captures (`14` routes × `3` viewports: `360×800`, `768×1024`, `1280×800`) captured from the live published runtime (`https://medilo-678728763778.asia-southeast1.run.app`, with demo patient authentication `patient@medilo.demo` for private routes).
- **Local Dev Hydration Note:** `http://127.0.0.1:3000` (`next dev` Turbopack preview) emitted SSR HTML cleanly (`0px` overflow) but client `useEffect` listeners failed to hydrate in headless Chromium because `/_next/hmr` WebSocket errors under sandboxed iframe proxy stalled Turbopack's dev runtime; live production hydration was therefore used for true interactive "before" captures (`/providers` Leaflet map, `/care-plan`, `/bill-review`, `/profile`, `/saved-providers`).
- **Accessibility / Perf CLIs:** Neither `lighthouse` nor `axe-core` CLI is installed in this sandbox (`Lighthouse score: UNVERIFIED`). Instead, a Chromium DOM script measured horizontal overflow (`ov`), desktop nav link line-wrapping (`wrap`), touch targets `< 44×44px` (`sm`), text WCAG contrast violations (`lc`), container width/margins (`shellW`, `marginL`), interactive Leaflet tile rendering (`leaflet`, `tiles`), and initial render timing (`ms`).

### 1.2 Quantitative Baseline Summary (Selected Key Routes)

| Route | `360px` (`ov` / `sm` / `ms`) | `768px` (`ov` / `sm` / `ms`) | `1280px` (`wrap` / `sm` / `shellW` / `marginL`) | Primary Failure |
| :--- | :--- | :--- | :--- | :--- |
| `/` (`home`) | `0px` / `20` / `1998ms` | `0px` / `20` / `1649ms` | **`9` wrapped** / `27` / `1152px` / `64px` | Header 2-line wrap, hero blurred blobs + nested preview cards, uppercase eyebrow, `Sparkles` pill |
| `/providers` | `0px` / `47` / `15472ms` | `0px` / `47` / `2728ms` | **`9` wrapped** / `50` / `1152px` / `64px` | Map stacked above cards on mobile, nested `SOURCE-BACKED PRICING` card inside every result, select label clipping |
| `/providers/[slug]` | `0px` / `28` / `3062ms` | `0px` / `28` / `2838ms` | **`9` wrapped** / `35` / `1152px` / `64px` | 4–5 pill badges per service item, nested grey quote boxes inside service cards, uppercase tracked field labels |
| `/estimator` | `0px` / `14` / `1406ms` | `0px` / `14` / `1322ms` | **`9` wrapped** / `21` / `1152px` / `64px` | Narrow single-column stacked form with truncated dropdown option (`"Standard / no room categ..."`) instead of 2-column form+results layout |
| `/schemes` | `0px` / `17` / `1275ms` | `0px` / `17` / `1671ms` | **`9` wrapped** / `24` / `1152px` / `64px` | Plain `200000` income field without `₹` grouping, technical jargon (`"Rules-based screening"`), empty lower half on initial visit |
| `/emergency` | `0px` / `30` / `1446ms` | `0px` / `30` / `1661ms` | **`9` wrapped** / `37` / `1152px` / `64px` | Mobile stacks 4 helpline cards vertically instead of crisp 2×2 grid; call buttons only `44px` (`sm` links `< 44px`), amber border contrast risk |
| `/assistant` | `0px` / `20` / `1463ms` | `0px` / `20` / `1389ms` | **`9` wrapped** / `27` / `1152px` / `64px` | Tab switch hides guided finder behind disabled AI notice; long vertical stack of cards with repeated 108 callouts |
| `/bill-review` | `0px` / `15` / `1438ms` | `0px` / `15` / `1421ms` | **`9` wrapped** / `21` / `1152px` / `64px` | Ad-hoc card margins, uppercase tracked headings, dense ungrouped controls |
| `/login` | `0px` / `15` / `1418ms` | `0px` / `15` / `1459ms` | **`9` wrapped** / `21` / `1152px` / `64px` | Missing single-sentence benefits intro before inputs, separate session sidebar card, `Sparkles` demo card |
| `/register` | `0px` / `14` / `1321ms` | `0px` / `14` / `1501ms` | **`9` wrapped** / `20` / `1152px` / `64px` | Same header/eyebrow issues + verbose consent wall |
| `/care-plan` | `0px` / `34` / `1619ms` | `0px` / `34` / `1588ms` | **`9` wrapped** / `40` / `1152px` / `64px` | Nested bordered summary tiles (`TOTAL PLANNED COST` / `PAID` / `PLANNED`), stacked double pill rows per expense |
| `/profile` | `0px` / `14` / `1309ms` | `0px` / `14` / `1378ms` | **`9` wrapped** / `20` / `1152px` / `64px` | Nested card borders, minimal empty-state hierarchy, small `< 44px` action buttons |
| `/saved-providers` | `0px` / `25` / `1521ms` | `0px` / `25` / `1961ms` | **`9` wrapped** / `31` / `1152px` / `64px` | Multiple pills (`Hospital`, `Demo data`) + 3 crowded row actions per card |
| `/privacy` | `0px` / `22` / `1417ms` | `0px` / `22` / `1265ms` | **`9` wrapped** / `28` / `1152px` / `64px` | Nested inner grey boxes inside white cards, stale text referencing Google Maps and system fonts |
| `/admin` | `UNVERIFIED` (auth-gated) | `UNVERIFIED` | `UNVERIFIED` (code audited) | Uses `PageHeader` uppercase eyebrow, `Badge` pill, scrollable 7-tab strip with `36px` inputs inside sub-panels |

### 1.3 Concrete Findings Grouped by Surface

1. **Global Shell (`site-header.tsx`, `emergency-banner.tsx`, `site-footer.tsx`, `globals.css`):**
   - **Crowded 9-link Desktop Nav:** All 9 links (`Find care`, `Cost estimator`, `Schemes`, `Bill Audit`, `SOS`, `Assistant`, `Care plan`, `Profiles`, `Saved`) wrap onto **2 lines** at `1280px` (`wrap=9`). Auth loading state flashes an empty rounded skeleton pill. Uses old `/logo-mark.png` + `"KNOW THE REAL COST OF CARE."` stacked subtitle inside the header lockup. Two competing auth buttons (`Sign in` + `Create account`) squeeze horizontal room.
   - **Emergency Banner:** At `360px`, the `<Phone>` icon breaks onto its own centered row above wrapped copy, making the bar look disconnected, while the `108` anchor measures only `21×17px` (failing the `44px` touch floor).
   - **Missing Persistent Mobile Navigation:** On web viewports `< 1024px`, core tools are hidden behind a hamburger drawer with no quick bottom bar or persistent SOS affordance.
   - **Typography & System Dependencies:** `globals.css` defaults to `Inter` / `Iowan Old Style` (`body = 16px` on desktop instead of `17px`), and uppercase `tracking-[0.14em]` eyebrows appear across every page.
   - **Small Touch Targets:** Every route carries `14–50` interactive anchors/buttons `< 44×44px` (header `हिंदी` button `70×36px`, `Clear all` `101×36px`, form inputs `36px` high, footer/OSM attribution links `15px` tall).
2. **Home (`/`):**
   - Right hero column uses blurred decorative gradient blobs behind layered translucent cards (`cards within cards`), an `"OpenStreetMap"` pill badge, and `<Sparkles>` icons (`✨`). Followed by a symmetrical 3-card quick-search row and a 2×2 `SpotlightCard` grid (which itself uses `radial-gradient` glow + `feTurbulence` SVG noise). Missing typo fix on `page.tsx:186` (`"Use my locationon"`).
3. **Find Care (`/providers`) & Detail (`/providers/[slug]`):**
   - Map sits above results on mobile instead of listing providers first with a toggleable/below map; on desktop, map spans full width above a 2-column grid instead of results list + sticky map side-by-side (`58% / 42%`).
   - Dropdown `"10 km of the searched ar..."` truncates inside an inner bordered radius card. Every provider card nests a `"SOURCE-BACKED PRICING"` box and stacks multiple pills.
   - Client map shows `"Loading interactive map..."` with no timeout recovery or helpful fallback link if tiles or client JS stall.
4. **Cost Estimator (`/estimator`):**
   - Live production URL still reflects the older empty-default state; locally even with the Phase 6/Estimator fix, the form sits as a cramped 4-column top card above results instead of a calm **left-form / right-itemized-breakdown** desktop split (`1280px`) with the official PM-JAY / CGHS vs assumed private synthetic notice directly adjacent to the numbers.
5. **Android Mobile (`/mobile/`):**
   - Uses 5 bottom tabs (`Find care`, `Costs`, `Guide`, `Plan`, `Account`) instead of **4 primary tabs (`Find care`, `Costs`, `Plan`, `More`) + always-reachable `Emergency` SOS trigger**; embeds old `logo-mark.png`; hardcodes inconsistent colors (`#f7faf8`, `#0f766e`, `#991b1b`); retains an orphan URL-encoded directory `/mobile/app/%28tabs%29/estimator.tsx` alongside `(tabs)/estimator.tsx`.

---

## 2. Colour System (Derived from Approved Hand Logo)

Canvas sampled from `public/assets/aistudio/Gemini_Generated_Image_47912f3b.png` yielded deep teal (`#084848`–`#105050`), coral heart (`#FF7858`–`#D86048`), and clean light neutral (`#FFFFFF` / `#F0F0F0`). **Crucial WCAG check:** White text on `#FF7858` yields only `2.60:1` contrast (FAIL), so coral is split into a **decorative mark color (`#FF7858`)** and an **accessible coral action/text pair (`#C13B22` / `#7A2312`)**.

| Token | Hex / Value | Usage | Verified Contrast Ratio |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#F6F8F6` | Page background across all screens | — |
| `--bg-surface` | `#FFFFFF` | Cards, forms, modals, header bar | — |
| `--bg-subdued` | `#EDF2EF` | Table headers, secondary panels, input rests | — |
| `--border-hairline` | `rgba(16, 42, 40, 0.10)` | Single `1px` surface boundary | — |
| `--border-strong` | `rgba(16, 42, 40, 0.22)` | Inputs, secondary button outlines | — |
| `--text-primary` | `#102A28` | Headings, body copy, prices | `14.22:1` on Canvas / `15.17:1` on Surface |
| `--text-secondary` | `#314B47` | Supporting descriptions, form labels | `8.83:1` on Canvas / `9.43:1` on Surface |
| `--text-muted` | `#526A65` | Metadata, dates, footnotes | `5.45:1` on Canvas / `5.82:1` on Surface |
| `--brand-teal` | `#0E4D4B` | Primary CTAs, active tabs, links | `9.62:1` (white text on teal) / `9.02:1` (link on canvas) |
| `--brand-teal-hover` | `#093B39` | Primary CTA hover / active press | `12.38:1` (white text) |
| `--brand-teal-tint` | `#E6F0EF` | Selected filter, calm info fill | `8.28:1` (`#0E4D4B` ink on tint) |
| `--brand-coral-mark` | `#FF7858` | Logo heart graphic & thin divider accent **only** (NEVER text/white-on-coral CTA) | Graphic only (`>= 3:1` on `#0E4D4B` / dark) |
| `--brand-coral-cta` | `#C13B22` | Accessible coral interactive emphasis where needed | `5.36:1` (white text) |
| `--brand-coral-tint` | `#FDF1EE` | Warm highlight tint | `9.15:1` with `#7A2312` text |
| `--status-verified-bg` / `fg` | `#E6F4EE` / `#0B4D36` | Confirmed public reference / saved success | `8.71:1` |
| `--status-warning-bg` / `fg` | `#FDF4E2` / `#6B3F04` | Caution, unverified city/service notice (**NEVER yellow text**) | `8.22:1` |
| `--status-emergency-bg` / `fg` | `#FDF0EE` / `#6E160F` | Top SOS banner, red-flag warnings | `10.58:1` |
| `--status-emergency-cta` | `#B3261E` | `Call 108` / `Call 112` / SOS tab pill | `6.54:1` (white text) |
| `--footer-bg` / `fg` / `muted` | `#0A2E2D` / `#F4F7F6` / `#C6D5D2` | Footer surface only (no user dark-mode switch) | `13.51:1` / `9.61:1` |

---

## 3. Spacing, Layout Grid, Radius & Elevation

- **Strict 4px Scale Only:** `4px, 8px, 12px, 16px, 24px, 32px, 48px, 64px` (`--space-1` .. `--space-16`). Zero arbitrary pixel values (e.g. no `10px`, `14px`, `18px`, `22px`, `28px`).
- **Page Margins & Container:**
  - Mobile (`< 640px`): `16px` left/right padding (`px-4`).
  - Tablet (`640px–1023px`): `24px` left/right padding (`sm:px-6`).
  - Desktop (`>= 1024px`): `32px` left/right padding (`lg:px-8`), centred max-width **`1120px`** (`max-w-[1120px] mx-auto`).
  - **Tool Split Widths (`>= 1024px`):** `/providers` uses 2-column `58%` results / `42%` sticky map (`gap-6`); `/estimator` uses 2-column `36%` form / `64%` itemized comparison (`gap-6`).
- **Surface & Card Geometry:**
  - Padding: `16px` on mobile, `20px`–`24px` on tablet/desktop.
  - Border radius: `12px` (`rounded-xl`) for inner panels/inputs, `16px` (`rounded-2xl`) for cards (`9999px` reserved strictly for small chips/toggles).
  - Elevation rule: **One boundary method per surface** — use `1px solid rgba(16, 42, 40, 0.10)` hairline border on `#FFFFFF` cards (`0` box-shadow stacking, **no nested cards**, **no `border-l-4` side stripes**, **no blur blobs**). Hovering an interactive card lifts subtly via `border-color: rgba(14, 77, 75, 0.28)` + soft `0 8px 24px -12px rgba(16, 42, 40, 0.12)`.
- **Touch Target Floor:** Every interactive `<button>`, `<a>`, `<input>`, `<select>`, and clickable chip MUST meet **`min-height: 44px`** (`min-h-11`); emergency call buttons use **`min-height: 56px`** (`min-h-14`) on mobile.

---

## 4. Typography & Number Formatting

- **Self-Hosted Font Strategy (Offline/Low-Bandwidth Safe):** Bundle `@fontsource/plus-jakarta-sans` (`5.3.1`, weights `400, 600, 700`) and `@fontsource/noto-sans-devanagari` (`5.3.2`, weights `400, 600, 700`) inside the Next.js CSS build instead of calling external `fonts.googleapis.com` at runtime (which returned `404` on root probe and stalls on slow Indian 3G connections). Mobile uses native system `Roboto` + `Noto Sans Devanagari` (identical metrics, zero font asset bloat in APK).
- **Scale & Measure:**

| Role | Web Size / Line-Height | Mobile (`RN`) Size / Line-Height | Weight |
| :--- | :--- | :--- | :--- |
| Hero H1 | `36px / 44px` (`md:42px / 50px`, tracking `-0.02em`) | `28px / 34px` | `700` |
| Page H1 | `28px / 36px` (`md:34px / 42px`, tracking `-0.02em`) | `24px / 30px` | `700` |
| Section H2 | `22px / 30px` (`md:24px / 32px`, tracking `-0.015em`) | `20px / 26px` | `600` |
| Card / Block H3 | `18px / 26px` | `17px / 24px` | `600` |
| Body Copy | **`17px / 27px`** (`max-width: 68ch`) | **`16px / 24px`** | `400` |
| Input / Control | `16px / 24px` (prevents iOS/Android zoom) | `16px / 22px` | `400` / `600` |
| Meta / Caption | `15px / 22px` (never `< 14px` for readable info) | `14px / 20px` | `400` |

- **Strict Copy & Numeral Rules:**
  - **Sentence case everywhere.** Delete every all-caps tracked eyebrow (`PROVIDER DISCOVERY`, `KNOW THE REAL COST OF CARE.`, `TOTAL PLANNED COST`).
  - **Tabular Indian Rupees:** Always apply `font-variant-numeric: tabular-nums` and format via `Intl.NumberFormat("en-IN")` -> `₹ 1,25,000` (comma grouping `1,00,000`, space after `₹`, no trailing `.00` on whole rupees).

---

## 5. Unified Block Pattern & Visual Restraint

All informational and navigation blocks follow one repeatable structure so families scan predictably:
1. **Left Icon (`20px–24px`, Lucide `strokeWidth={1.75}`)** + **Plain Sentence-Case Headline** on the same top row (`gap-3 items-center`).
2. **Short Plain Description (`<= 2` lines, `17px` web / `16px` mobile)** below, aligned cleanly without nested boxes.
3. **One clear action** (never 4 competing pill buttons in one row).

**Explicit Bans:**
- Zero emojis as UI icons; zero gradient text (`ShinyText` banned); zero pointer glow/grain cards (`SpotlightCard` retired); zero hero-metric big-number stat widgets; zero `3×3` identical decorative grids; zero nested bordered boxes inside cards; zero side-stripe `border-l-4` accents; zero invented metrics, patient counts, or fake hospital quotes.

---

## 6. Navigation Shell, Logo, Emergency Banner & Footer

- **Logo Assets (`Phase 2`):** Export clean crisp SVGs directly matching the approved hand-and-coral-heart artwork (`public/medilo-mark.svg` and `public/medilo-logo.svg` + updated `mobile/assets/icon.png` / `logo-mark.png`), replacing the old logo completely.
- **Web Header (`height: 64px`, sticky, `1px` bottom hairline):**
  - Left: Hand-and-heart logo + `"Medilo"` (`20px` bold `#0E4D4B`, NO stacked uppercase subtitle).
  - Center (`>= 1024px`, strictly single-line `whitespace-nowrap`, `5` items): `Find care`, `Cost estimator`, `Schemes`, `Care guide`, `Care plan`.
  - Right: `More ▾` menu (`Bill audit`, `Saved hospitals`, `Family profiles`, `Privacy & data`, plus `Admin` only for admin sessions), `EN / हिन्दी` toggle (`min-h-11`), and **one** auth action (`Sign in` or `Account` menu). Zero pulsing skeleton pills.
- **Sticky / Reserved Emergency Banner (`height >= 52px`):**
  - Rendered right below `<header>` (not above the brand mark on cramped screens) on `#FDF0EE` with `#6E160F` text: inline `Phone` icon + `"Medical emergency?"` + prominent `44px`-tall `Call 108` (`tel:108`) and `Call 112` (`tel:112`) action links + link to `/emergency`. On mobile, stays compact on two clean lines without an orphaned centered icon row.
- **Mobile Bottom Navigation (Web `< 1024px` + Native Android APK):**
  - Exactly **4 primary tabs**: `Find care`, `Costs`, `Plan`, `More` (opening `Schemes`, `Care guide`, `Bill audit`, `Saved`, `Profiles`, `Privacy`).
  - **Always-reachable Emergency (`SOS`) button:** Fixed accessible `44px×44px` red-tinted pill (`#FDF0EE` bg / `#B3261E` border & icon / `#6E160F` label) pinned in the top header bar on every screen so families can dial `108`/`112` from any tab in 1 tap.
- **Footer (`#0A2E2D` surface, `#F4F7F6` / `#C6D5D2` ink):**
  - 3 balanced columns on desktop (`Medilo & emergency note`, `Tools`, `Privacy & sources`) + compact OpenStreetMap & disclaimer line.

---

## 7. Motion Architecture & React Bits / Three.js Verification (Motion Update)

### 7.1 UI Motion Discipline
- **Transitions:** `150ms–200ms cubic-bezier(0.22, 1, 0.36, 1)` on `opacity`, `transform`, and `border-color` only.
- **Zero Scroll-Fade Clutter:** Pages never hide sections behind `opacity: 0` fade-ins waiting on scroll; zero staggered card entrance queues.
- **Reduced Motion (`@media (prefers-reduced-motion: reduce)`):** All CSS transitions/animations collapse to instant `0.01ms`, and 3D canvases render a static single frame or fallback SVG.

### 7.2 Three.js Phase 5 Architecture (Verified API & Budget)
- **Package Verified (`npm view three version`):** `three@0.188.0` (+ `@types/three`). Installed ONLY when Phase 5 begins. Zero `@react-three/fiber` or `@react-three/drei` (avoids React 19 peer issues and keeps bundle tiny).
- **Strict 3-Slot Limit (Zero elsewhere — NEVER on `/emergency`, `/login`, `/register`, `/schemes`, `/bill-review`, `/care-plan`, `/privacy`, `/admin`):**
  1. `/` **Hero Right Visual:** Subtle 3D composite teal-and-coral ceramic care form floating gently over a soft ground contact shadow (5–7 `THREE.Group` beveled geometries, `RoomEnvironment` procedural reflection, zero external textures/HDRs).
  2. `/estimator` **Range Indicator:** Compact low-profile 3D bar showing public tariff vs indicative private band alongside the tabular rupee readout.
  3. `/providers` **Header Map Accent:** Lightweight rotating vector location prism beside `"Find care"` heading (replaces stock raster/decorative circle).
- **Performance & Fallback Contract (`<= 250 MB` Publish Budget + Budget Android Safe):**
  - Dynamically imported (`next/dynamic` `{ ssr: false }`) so SSR & initial JS stay fast.
  - Clamped `renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5))`.
  - Uses `IntersectionObserver` + `document.visibilityState` to pause animation loops immediately off-screen or in background tabs, plus `afterDraw` fence pacing on software WebGL (SwiftShader/llvmpipe) per `threejs` skill.
  - Clean `dispose()` on unmount + static hand-crafted SVG fallback when `WebGL2` is unavailable, device memory is constrained, or `prefers-reduced-motion` is active.
- **Mobile Parity:** Native Android app NEVER bundles Three.js/WebGL; motion uses React Native `Animated.timing(..., { useNativeDriver: true })` / subtle Reanimated transitions only.

### 7.3 React Bits Registry Audit

| Component | Source Checked | Verdict | Reason |
| :--- | :--- | :--- | :--- |
| `SpotlightCard` | `frontend/src/components/react-bits/SpotlightCard.tsx` | **Retire** | Uses radial pointer glow, `feTurbulence` SVG noise, and DOM `PointerEvent`/`IntersectionObserver` — incompatible with React Native and conflicts with Medilo's calm hairline surface discipline. |
| `ShinyText` | `frontend/src/components/react-bits/ShinyText.tsx` | **Retire** | Uses `linear-gradient` `bg-clip-text` gradient text (`frontend-design` ban) and HTML5 `<canvas>` color parsing — incompatible with React Native and unnecessary shimmer ornament. |

---

## 8. Plain-Language Copy & Hindi Translation Review Table

- Rewrite all technical copy into everyday family wording:
  - *"Rules-based screening for Indian public health assurance schemes"* -> **"Check which government health schemes your family can use"**
  - *"Indicative cost estimator"* -> **"Check typical treatment costs"**
  - *"Provider locations are community-mapped"* -> **"Locations come from OpenStreetMap — confirm exact address and fees by phone before travelling"**
  - *"Source-backed pricing"* -> **"Checked price estimate"** / **"Official government rate"**

### Hindi Copy Verification Table

> Items marked **`UNVERIFIED`** require quick confirmation from a fluent Hindi reader before Phase 6 finalization so tone feels natural rather than machine-translated.

| Key / Context | English Copy | Proposed Hindi (`hi`) | Status |
| :--- | :--- | :--- | :--- |
| `brand.subtitle` | Know the real cost of care. | इलाज के सही खर्च पहले समझें। | `UNVERIFIED` (revised from `"इलाज की असली कीमत जानें।"`, more natural calm tone) |
| `emergency.cta` | Medical emergency? Call 108 or 112 now. | मेडिकल इमरजेंसी? अभी 108 या 112 पर कॉल करें। | Verified (`packages/shared/src/i18n.ts`) |
| `nav.findCare` | Find care | अस्पताल खोजें | Verified |
| `nav.estimator` | Cost estimator | खर्च अनुमान | Verified |
| `nav.schemes` | Govt schemes | सरकारी योजनाएं | `UNVERIFIED` |
| `nav.careGuide` | Care guide | देखभाल मदद | `UNVERIFIED` (plain replacement for `"सहायक"`) |
| `nav.carePlan` | Care plan | इलाज योजना | `UNVERIFIED` |
| `schemes.subhead` | Check PM-JAY, Vaya Vandana, CGHS & ESIC | जानें कि आपका परिवार मुफ्त या कम खर्च इलाज के योग्य है या नहीं | `UNVERIFIED` |
| `estimator.publicRef` | Public reference (PM-JAY HBP 2022 / CGHS 2025) | सरकारी दर सूची (PM-JAY 2022 / CGHS 2025) | `UNVERIFIED` |
| `estimator.privateAssumed` | Indicative private estimate (assumed multiplier 2.2x, synthetic) | निजी अस्पताल का अनुमानित खर्च (मानक अनुमान 2.2x, नमूना) | `UNVERIFIED` |
| `auth.benefits` | Sign in to save hospitals, keep your care plan, and check bills later. | साइन इन करें ताकि आप अस्पताल सहेज सकें, इलाज की योजना बना सकें और बिल जांच सकें। | `UNVERIFIED` |
| `offline.notice` | You are offline. Saved plans and 108 / 112 work without internet. | इंटरनेट बंद है। सहेजी योजना और 108 / 112 बिना इंटरनेट काम करते हैं। | `UNVERIFIED` |

---

## 9. Synthetic / Placeholder Data Notices (Transparency List)

Nothing on Medilo invents live hospital availability or clinical advice. Every screen with sample or assumed numbers retains explicit non-prominent inline labels:
1. **Directory Records (`/providers`):** Seeded sample hospitals (`Arogya Care Hospital`, `Pink City Eye Hospital`, etc.) tagged `Sample profile`; live OSM entries tagged `OpenStreetMap location — confirm fees directly`.
2. **Cost Estimator (`/estimator`):** Official AB PM-JAY HBP 2022 & CGHS Oct 2025 tariffs labelled `"Public reference (PM-JAY HBP 2022 / CGHS 2025)"`; private range labelled `"Indicative private estimate (assumed multiplier 2.2x, synthetic)"`; seeded hospital rows labelled `"Synthetic sample quote"`; `medicines-essentials` and unlisted cities labelled `UNVERIFIED`.
3. **Demo Account (`/login`):** Patient demo quick-fill (`patient@medilo.demo`) labelled `"Sample patient journey (not real medical records)"`.
4. **3D Hero & Visuals (`Phase 5`):** Strictly geometric/illustrative; zero fake telemetry or live metrics.
