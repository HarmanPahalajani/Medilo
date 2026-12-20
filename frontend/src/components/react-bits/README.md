# React Bits components (vendored from the official registry)

These two components were downloaded from the official React Bits shadcn-compatible
registry (`https://reactbits.dev/r/<Name>-TS-TW.json`) on 2026-12-20:

- `SpotlightCard.tsx` — `SpotlightCard-TS-TW` (card with a soft pointer-following spotlight). No extra dependencies.
- `ShinyText.tsx` — `ShinyText-TS-TW` (subtle sheen sweeping across text). No extra dependencies.

Only the header comment was added; the component code is otherwise unmodified. Both
components check `prefers-reduced-motion` and render a static, accessible state when
reduced motion is requested. Tailwind CSS v4 utilities are used for styling.

React Bits: <https://reactbits.dev> (open-source components; see the website for licence terms).
Re-fetch with `node scripts/vendor-react-bits.mjs` from the repository root.

Usage in this app:

- `SpotlightCard` — landing page feature cards (subtle, pointer-only, degrades to a plain card on touch/reduced motion).
- `ShinyText` — landing page eyebrow label only (never used for body copy or critical information).
