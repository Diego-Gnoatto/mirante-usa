# MiranteUSA Brasil — Design Redesign Spec
**Branch:** `feat/mirante-redesign`
**Design lead:** emil-design-eng principles (Emil Kowalski)
**Palette:** Mirante Forest Green (#0a6c44) + Warm Canvas (#f7f9f8)
**Font:** Inter via Bunny Fonts

## 1. Design Philosophy (Emil Kowalski)
- **Taste is trained, not innate.** Study why the best interfaces feel right.
- **Unseen details compound.** Every decision below exists because the aggregate creates interfaces people love without knowing why.
- **Beauty is leverage.** People select tools based on overall experience, not just functionality.

## 2. Animation Decision Framework
Before writing animation code, answer:
1. **Frequency** — 100+/day → NO animation. Occasional → standard. Rare → delight.
2. **Purpose** — spatial consistency, state indication, feedback, preventing jarring changes.
3. **Easing** — entering → ease-out. Moving/morphing → ease-in-out. Hover/color → ease. Constant motion → linear. **NEVER use ease-in for UI.**
4. **Speed** — UI animations under 300ms. Button 100-160ms. Dropdowns 150-250ms. Modals 200-500ms.

## 3. Easing Curves
```css
--ease-out: cubic-bezier(0.23, 1, 0.32, 1);    /* Strong ease-out for UI */
--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1); /* On-screen movement */
--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);  /* iOS-like drawer */
```

## 4. Component Rules (from tokens.css + global.css)
- Buttons: `transform: scale(0.97)` on `:active` (instant feedback)
- Never animate from `scale(0)` — start from `scale(0.95)` + `opacity: 0`
- Popovers: `transform-origin: var(--transform-origin)` (modals exempt — centered)
- Tooltips: skip delay on subsequent hovers (`transition-duration: 0ms` with `[data-instant]`)
- Use CSS transitions (interruptible) over keyframes for rapidly-triggered UI
- `prefers-reduced-motion`: keep opacity/color, remove movement

## 5. Component Inventory (to redesign)
| Component | Path | Status |
|-----------|------|--------|
| Header/Nav | BaseLayout.astro | ✅ Update: backdrop-blur, focus rings |
| University Card | directory/UniversityCard.astro | 🔄 Update: card press states |
| Filter Sidebar | directory/FilterSidebar.astro | 🔄 Update: instant tooltip |
| Report Hero | profile/ReportCardHeader.astro | 🔄 Update: grade badge spring |
| Mirante Grades | profile/MiranteGradesGrid.astro | 🔄 Update: stagger entrance |
| Cost Breakdown | profile/CostBreakdownCard.astro | 🔄 Update: currency reveal |
| Admissions Gauge | profile/AdmissionsScatterGauge.astro | 🔄 Update: gauge fill animation |
| Brazil Req Section | profile/BrazilRequirementsSection.astro | 🔄 Update: accordion transitions |
| Match Wizard | calculator/MatchWizard.astro | 🔄 Update: step transitions |
| Compare Drawer | directory/CompareDrawer.astro | 🔄 Update: drawer from trigger |

## 6. New Brand Identity (Brazilian)
- **Logo:** "N" badge + MiranteUSA wordmark (already in BaseLayout)
- **Palette:** Forest green primary, warm canvas bg, blue accent for secondary actions
- **Typography:** Inter (400-800), tight tracking on headings (-0.025em)
- **Motion:** Restrained, purpose-driven. No decorative animations on high-frequency actions.

## 7. Implementation Order
1. tokens.css — refine spacing, add spring config
2. global.css — header backdrop-blur, focus rings, reduced-motion
3. UniversityCard.astro — press states, hover gating
4. ReportCardHeader.astro — grade badge, action buttons
5. MiranteGradesGrid.astro — stagger entrance
6. CostBreakdownCard.astro — currency reveal
7. AdmissionsScatterGauge.astro — gauge fill
8. MatchWizard.astro — step transitions
9. CompareDrawer.astro — drawer origin