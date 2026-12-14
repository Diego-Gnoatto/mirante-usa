# MiranteUSA V2.1 — Editorial Atelier Design System

## 1. Color Tokens (`@theme` in `src/styles/global.css`)
- **Paper Surface (`--color-paper`):** `#F7F5F0` (primary background)
- **Elevated Surface (`--color-paper-elevated`):** `#FFFFFF` (cards, drawers, modals)
- **Subtle Surface (`--color-paper-muted`):** `#EFECE4` (table headers, alternating shelves)
- **Ink Navy (`--color-navy`):** `#0B1F3A` (primary headings, primary CTA fill, high-contrast body)
- **Ink Slate (`--color-slate`):** `#334155` (secondary copy)
- **Ink Muted (`--color-muted`):** `#5A6577` (captions, metadata)
- **Gold Ink (`--color-gold-ink`):** `#7A5600` (WCAG AA `>=4.5:1` on `#F7F5F0` & `#FFFFFF` — use for all text/badges/icons)
- **Gold Hairline (`--color-gold-hairline`):** `#B8860B` (`1px–2px` borders, dividers, focus rings ONLY — never body text)
- **Semantic:** Forest `#166534` (positive/STEM), Crimson `#991B1B` (error/warning)

## 2. Typography & Spacing
- **Display / Editorial Headings:** Serif (`Georgia, "Times New Roman", serif` or loaded editorial serif) with tight tracking.
- **UI & Numbers:** `Geist Variable` (`@fontsource-variable/geist`) with `tabular-nums` on all currency, GPA, and ROI metrics.
- **Whitespace:** Generous section breathing room; max 2 primary font families; zero cramped 6-line headline wraps.

## 3. UI & Accessibility Rules
- **5 Mandatory States:** Every interactive component implements `default`, `hover/focus-visible`, `loading` (skeleton), `empty`, and `error` (graceful retry).
- **Touch Targets:** Minimum `44×44px` on all mobile buttons, tabs, and links.
- **Zero Hardcoded Hexes:** Components MUST reference `@theme` tokens (`bg-paper`, `text-navy`, `text-gold-ink`, `border-gold-hairline`).

## 4. Motion Rules
- **GPU-Only:** Animate strictly `transform` and `opacity` (plus GSAP `Flip` for `?lens=parent` transitions).
- **Banned:** `Lenis` smooth-scroll hijacking, `.scrub-word` text splitting, radial blur orbs, `spotlight-card` `mousemove` React re-renders.
- **Reduced Motion:** Always respect `prefers-reduced-motion: reduce`.
