# MiranteUSA v2 High-End Design Pipeline & Registry Specification

**Status:** Research & Architecture Blueprint (`feat/v2-design-alt`)  
**Date:** 2026-12-05  
**Target Stack:** Astro 5.1+ SSR (`output: "server"`, `@astrojs/react`), React 19.3+, Tailwind CSS v4.3+ (`@tailwindcss/vite`), `@base-ui/react` (`shadcn` `base-nova`), Bun 1.4+, GSAP 3.15+, `motion/react`, `@number-flow/react`, `@phosphor-icons/react`, `@fontsource-variable/*`.

---

## 1. Installed Skill Audit & MiranteUSA v1 Baseline Findings

### 1.1 MiranteUSA v1 Audit (`components.json`, `package.json`, `src/styles/tokens.css`, `src/`)

Inspection of the v1 codebase revealed concrete gaps relative to our design & quality skills:

1. **Base UI Configured, Under-Utilized (`components.json`):**
   - `components.json` is initialized with `"style": "base-nova"`, `"rsc": false`, `"iconLibrary": "lucide"`, and `@base-ui/react: ^1.9.0`.
   - However, `src/components/ui/button.tsx` still uses React 18 `React.forwardRef` rather than React 19 direct `ref` props and Base UI `render` + `nativeButton={false}` composition.
   - `package.json` includes both `lucide-react` and `@phosphor-icons/react`, while motion islands import `@phosphor-icons/react`.
2. **Typography & Font Loading (`src/layouts/BaseLayout.astro`, `src/styles/tokens.css`):**
   - v1 uses `Fraunces` + `Plus Jakarta Sans` + `JetBrains Mono` loaded via render-blocking Google Fonts `<link>` tags, even though `@fontsource-variable/geist` is already installed.
3. **Motion & Performance Bottlenecks (`src/components/ui/spotlight-card.tsx`, `src/pages/universidades/index.astro`):**
   - `SpotlightCard` tracks `onMouseMove` via React `useState({ x, y })`, triggering React re-renders on every pointer frame.
   - `BaseLayout.astro` initializes `Lenis` + `GSAP` globally across data-dense utility pages (`/universidades`, `/comparar`, `/universidade/[slug]`) where zero scroll-inertia friction is preferred.
4. **Visual Pattern Violations in v1:**
   - **Theme Inversion:** Dark `#0B1F3A` hero and footer CTA bands sandwich `#F5F5F7` light sections.
   - **Em-dashes (`—`):** Present in `<title>` tags and UI copy.
   - **3-Column Equal Feature Cards:** `JOURNEY_STEPS` renders 3 identical equal-width cards on white.
   - **Filled Progress Tracks:** `AdmissionsScatterGauge.astro` uses a filled track bar instead of a crisp comparative numeric gauge.

### 1.2 Skill Conflict Matrix & Clean Resolutions

| Conflict Area | Competing Skill Rules | Resolution for MiranteUSA v2 |
|---|---|---|
| **1. Serif vs. Sans Display** | `stitch-design-taste` favors editorial serif; `design-taste-frontend` bans `Fraunces` & `Instrument Serif`. | **Retire `Fraunces`.** Default to architectural sans display (`Bricolage Grotesque Variable` + `Geist Variable` + `Geist Mono Variable`), self-hosted via `@fontsource-variable/*`. |
| **2. Hero Alignment** | `gpt-taste` prefers centered hero; `design-taste-frontend` & `stitch-design-taste` ban centered heroes when `DESIGN_VARIANCE > 4`. | **Asymmetric Split Hero (7/5)** retaining `gpt-taste`'s wide `max-w-5xl` headline budget and 2-line `clamp()` H1 cap. |
| **3. Animation Speed & Library** | `high-end-visual-design` / `gpt-taste` use `800ms+` scroll reveals; `emil-design-eng` & `animate` enforce `< 300ms` (`150–250ms`) and frequency gating. | **Two-Speed Motion Architecture:** Daily utility UI (`/universidades`, filters, buttons) uses pure CSS (`125–220ms`, `--ease-out`, `@starting-style`); editorial storytelling on `/` uses isolated `client:visible` React islands (`motion/react` OR `gsap`, never both in one tree). |
| **4. Eyebrow Badges** | `high-end-visual-design` adds pill eyebrows per heading; `design-taste-frontend` caps at `1 per 3 sections`. | Maximum `ceil(sections / 3)` eyebrows per page; zero numbered tags or photo overlay pills. |
| **5. Perpetual Micro-Loops** | `stitch-design-taste` favors continuous pulse; `design-taste-frontend` & `apple-design` restrict infinite loops. | Limit infinite motion strictly to the live FX rate indicator (`prefers-reduced-motion` static fallback) and at most 1 below-hero marquee. |
| **6. Icon Library** | `design-taste-frontend` prefers `@phosphor-icons/react`; `components.json` lists `lucide`. | **Standardize on `@phosphor-icons/react`** when swapping/auditing registry installs, with `data-icon="inline-start\|end"`. |
| **7. Card Framing vs. Density** | `high-end-visual-design` pushes Double-Bezel frames; `design-taste-frontend` & `break-ui` ban heavy nested cards on dense views. | **Tiered Framing:** Double-Bezel machining strictly on 1–2 flagship interactive shells; flat `1px` architectural hairlines on directory cards & data tables. |

---

## 2. Master Skill Execution Cookbook (Exact 5-Step Order)

1. **Step 1: Design Concept, Dial Calibration & Token Architecture** (`design-taste-frontend`, `stitch-design-taste`, `shadcn`) — Set route dials (`Homepage: 7/6/4`, `Utility routes: 4/3/8`), lock single light/dark theme polarity + 1 primary accent (`< 80%` sat), eliminate em-dashes (`—`).
2. **Step 2: Self-Hosted Typography & Asymmetric Editorial Grid** (`design-taste-frontend`, `apple-design`, `gpt-taste`) — Import `@fontsource-variable/*`, enforce optical line-height/tracking, fit asymmetric 7/5 hero inside `min-h-[calc(100dvh-64px)]`, use `grid-flow-dense` bento grids without void gaps.
3. **Step 3: JSON Registry Component Selection & Base UI Integration** (`shadcn`, `high-end-visual-design`) — Configure `registries` in `components.json`, dry-run via `bunx --bun shadcn@latest add ... --view`, swap Radix `asChild` -> Base UI `render`, `framer-motion` -> `motion/react`, `lucide-react` -> `@phosphor-icons/react`, `next/*` -> Astro/HTML native.
4. **Step 4: Motion Choreography & Two-Speed Micro-Interactions** (`animate`, `emil-design-eng`, `apple-design`) — Gate by usage frequency, use CSS variables (never `useState`) for pointer effects, restrict to `transform` / `opacity` / `clip-path`, ship `@media (prefers-reduced-motion: reduce)` + `useReducedMotion()` in same commit.
5. **Step 5: Adversarial QA (Break-UI, WCAG 2.2, Core Web Vitals)** (`break-ui`, `accessibility`, `core-web-vitals`) — Test long names/URLs, missing values, singular/plural (`1` vs `51`), `scroll-margin-top: 84px` / `scroll-margin-bottom: 88px`, `>= 44x44px` mobile touch targets, `client:visible` below fold, and Chromium `speculationrules`.

---

## 3. Curated JSON Component Registry Matrix (2025–2026)

```json
{
  "registries": {
    "@coss": "https://coss.com/ui/r/{name}.json",
    "@magicui": "https://magicui.design/r/{name}.json",
    "@motion-primitives": "https://motion-primitives.com/c/{name}.json",
    "@cult-ui": "https://www.cult-ui.com/r/{name}.json",
    "@smoothui": "https://smoothui.dev/r/{style}/{name}.json",
    "@react-bits": "https://reactbits.dev/r/{name}.json",
    "@aceternity": "https://ui.aceternity.com/registry/{name}.json"
  }
}
```

| Registry | Compatibility with React 19 + Tailwind v4 + Base UI | Best Picks | Avoid (Slop / Friction) |
|---|---|---|---|
| `@shadcn` | 100% Native (`base-nova`) | `button`, `dialog`, `sheet`, `popover`, `select`, `tabs`, `field`, `table` | Unstyled default card spam on dense lists |
| `@coss` | 100% Native `@base-ui/react` | `combobox`, `autocomplete`, `slider`, `select`, `tabs`, `field` | Legacy `originui.com/r/legacy/*` |
| `@motion-primitives` | High (`motion/react` + Tailwind v4) | `morphing-dialog`, `disclosure`, `animated-group` | `text-scramble`, magnetic CTA spam |
| `@magicui` | High (`motion/react` + `@theme`) | `bento-grid`, `marquee` (max 1/page), `blur-fade` | `retro-grid`, `meteors`, `sparkles-text`, `neon-gradient-card` |
| `@kibo-ui` | Medium (swap any Radix overlay to Base UI) | `comparison`, `pill`, `banner`, `table` | `cursor`, decorative status dots |
| `@cult-ui` | Medium (swap `framer-motion` / Radix imports) | `direction-aware-tabs`, `texture-card`, `expandable` | `halo-button` neon glows |
| `@smoothui` | High (`motion` + `useReducedMotion` + ARIA) | `expandable-cards`, `price-flow` | `siri-orb` |
| `@react-bits` | Mixed (`-TS-TW` works; avoid WebGL bundles) | CSS `SpotlightCard-TS-TW` (refactored to CSS vars), `Stepper-TS-TW` | `SplashCursor`, `PixelTrail`, `Aurora`, `FuzzyText` |
| `@aceternity` | Low-Medium (`next/*` + `forwardRef` cleanup needed) | `bento-grid`, `tabs` | `3d-card`, `sparkles`, `background-beams`, `globe` |

---

## 4. Top 8 Specific Components Recommended for `feat/v2-design-alt`

1. **`@coss/combobox` & `@coss/autocomplete`** — Homepage hero search & `/universidades` toolbar (instant state/major/acronym suggestions).
2. **`@coss/slider` & `@coss/field`** — Live simulator & directory tuition/acceptance sliders paired with numeric inputs (WCAG 2.5.7).
3. **GPU-only CSS-var `SpotlightCard`** (`@react-bits/SpotlightCard-TS-TW` refactored without `useState`) — Homepage rankings bento grid.
4. **`@cult-ui/direction-aware-tabs`** — `/universidade/[slug]` tabbed profile sections (Resumo, Custos F-1, Admissão, Guia Brasil) & interactive directory flips.
5. **`@motion-primitives/morphing-dialog`** — Hero Report Card specimen & profile campus photo expansion.
6. **`@kibo-ui/comparison`** — `/universidade/[slug]` F-1 scholarship cost scenario comparator (`Sem Bolsa` vs `Bolsa Média` vs `Mérito`).
7. **`@smoothui/expandable-cards`** — Homepage "Jornada Brasil -> EUA" replacing 3 equal white cards.
8. **`@magicui/marquee` (1x below hero) + `@kibo-ui/pill`** — Official data-source credibility strip + live FX rate indicator.

---

## 5. Alternative Design Direction: "Mirante Editorial Observatory"

- **Theme Lock:** Unified **Mineral Chalk (`#F8FAFC`)** light surface across all sections + full `.dark` (**Obsidian Slate `#0B0F17`**) toggle parity.
- **Single Brand Accent:** **Observatory Cobalt (`#1E40AF`)** in light mode (`8.72:1` with `#FFFFFF`) / `#60A5FA` in dark mode; semantic grade scale (`A+`..`D-`) isolated strictly to data badges.
- **Typography:** 100% self-hosted `Bricolage Grotesque Variable` (Display) + `Geist Variable` (Body) + `Geist Mono Variable` (`tabular-nums`).
- **Architectural Radii & Hairlines:** `4px` tags, `8px` controls, `12px` cards, `16px` flagship shells; Double-Bezel frame exclusively on Hero Report Specimen & Simulator; flat `1px` borders on `/universidades` & `/universidade/[slug]`.
