# DESIGN_ALT.md — Mirante Editorial Observatory (`feat/v2-design-alt`)

## 1. Visual Concept & Contrast vs. v1
- **Direction:** *Mirante Editorial Observatory* — high-clarity Swiss editorial precision designed for Brazilian families and counselors comparing US universities and ROI.
- **Theme Polarity Lock:** Unified **Mineral Chalk (`#F8FAFC`)** light surface across Hero, Simulator, Directory, Profiles, and Footer (eliminates v1's dark-navy hero/footer sandwich), with full **Obsidian Slate (`#0B0F17`)** dark mode toggle parity.
- **Single Brand Accent:** **Observatory Cobalt (`#1E40AF`)** in light mode (`8.72:1` contrast with white) / `#60A5FA` in dark mode. Report Card letter grades (`A+`..`D-`) and `STEM OPT` emerald pills are strictly scoped to data encoding.

## 2. Self-Hosted Typography & Optical Discipline
- **Display:** `@fontsource-variable/bricolage-grotesque` (`clamp(2.25rem, 4.1vw, 3.6rem)`, `line-height: 1.08`, `-0.025em` tracking). Retires `Fraunces` and eliminates render-blocking Google Fonts `<link>` tags.
- **UI & Body:** `@fontsource-variable/geist` (`15px–16px`, `line-height: 1.6`).
- **Financial & Academic Telemetry:** `@fontsource-variable/geist-mono` with `font-variant-numeric: tabular-nums`.
- **Copy Guardrail:** Zero em-dashes (`—`) in titles, labels, or prose.

## 3. Architectural Elevation & Two-Speed Motion
- **Tiered Framing:** Double-Bezel machining reserved strictly for the Hero Report Specimen and Live Simulator shell; flat `1px` hairlines (`#E2E8F0`) on high-density directory and profile tables.
- **Two-Speed Motion:** Daily utility routes (`/universidades`, `/comparar`, `/universidade/[slug]`) use crisp `125–200ms` CSS `--ease-out` transitions with zero scroll-jacking (`Lenis` disabled on utility pages); `/` uses isolated `motion/react` + CSS-variable GPU spotlight (`useState` mouse tracking removed) + `prefers-reduced-motion` parity.
- **WCAG 2.2 & CWV:** `scroll-margin-top: 84px` / `scroll-margin-bottom: 88px` (Focus Not Obscured), `>= 44x44px` touch targets, Chromium `speculationrules`.
