---
name: mirante-ui-taste
description: Editorial Atelier UI standards for MiranteUSA V2.1 (tokens, WCAG #7A5600 gold ink, 5 UI states, 44px touch targets).
---

# Mirante UI Taste

1. **Palette Lock:** Use `@theme` tokens from `src/styles/global.css` (`#F7F5F0` paper, `#0B1F3A` navy, `#7A5600` gold ink, `#B8860B` 1–2px hairline). Never hardcode raw hexes in components.
2. **Parent-Ready Clarity:** Prioritize 3-number executive verdicts, `tabular-nums` for `R$` / `US$` / GPA, and calm daylight whitespace.
3. **All 5 UI States:** Every interactive component must handle default, hover/focus, loading, empty, and error states.
4. **Mobile Ergonomics:** Enforce `min-h-[44px] min-w-[44px]` on interactive controls and zero horizontal overflow at `375px`.
5. **No Slop:** Zero radial blur orbs, zero dark-mode-only dashboards, zero unrequested decorative gradients.
