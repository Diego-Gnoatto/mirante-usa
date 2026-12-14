# Design & Motion Context

- **Aesthetic:** Editorial Atelier — warm daylight luxury, calm parent-ready clarity.
- **Source of Truth:** `docs/design/DESIGN.md` & `src/styles/global.css` (`@theme` tokens).
- **Palette:** Paper `#F7F5F0`, Navy `#0B1F3A`, Gold Ink `#7A5600` (WCAG AA `>=4.5:1`), Gold Hairline `#B8860B` (`1px–2px` borders/dividers only).
- **Logo:** `public/logo-mirante-monogram.svg` (crisp SVG monogram).
- **UI States:** Every interactive component implements all 5 states (default, hover/focus, loading, empty, error) with `>=44x44px` mobile touch targets.
- **Motion:** GPU-only (`transform`, `opacity`) via GSAP / Flip (`?lens=parent`). Zero `Lenis`, zero `.scrub-word`, zero radial blur orbs, zero `spotlight-card` mousemove re-renders.

## Do NOT load:
- `docs/private/`
- `docs/presentations/`
- `chatbot/`

## Check
- `/design-system` renders all tokens and states cleanly.
- `ego-browser` QA passes at `375px`, `1280px`, `1440px` with zero horizontal overflow and zero console errors.
