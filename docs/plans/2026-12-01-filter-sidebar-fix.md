# Filter Sidebar Fix Plan

## Problem Statement

The `.filter-sidebar` component on `/universidades` page has two issues:

1. **z-index conflict** — Previously had `z-index: 100` which overlapped the CompareDrawer (floating comparison menu). This was removed but the root cause (stacking context) needs proper handling.

2. **Missing independent smooth scroll + pin behavior** — The sidebar should:
   - Have its own Lenis instance so scrolling over the filter content scrolls the filter internally
   - Pin when its top reaches `header-height + padding` (current sticky behavior)
   - **Unpin/release** when reaching the bottom of the parent container (`.directory-layout` grid area), not stay fixed forever

## Current Implementation Analysis

**File:** `src/components/directory/FilterSidebar.astro`

```astro
<style>
  .filter-sidebar {
    position: sticky;
    top: calc(var(--header-height) + var(--space-4));
    max-height: calc(100vh - var(--header-height) - var(--space-8));
    overflow-y: auto;
    will-change: transform;
  }
</style>
```

**Parent layout** (`src/pages/universidades/index.astro`):
```css
.directory-layout {
  display: grid;
  grid-template-columns: 270px minmax(0, 1fr);
  gap: var(--space-5);
  align-items: start;  /* <-- critical: keeps sidebar at top of grid cell */
}
```

**Lenis** is initialized globally in `BaseLayout.astro` for page-level smooth scroll.

## Proposed Solution

### 1. CSS Fix: Remove Global z-index Dependency
- Keep `position: sticky` (no z-index needed)
- Ensure parent `.directory-layout` has `align-items: start` (already done)
- Add `isolation: isolate` to `.directory-layout` to create stacking context for CompareDrawer

### 2. Independent Lenis Instance for Sidebar
Create a dedicated Lenis instance scoped to `.filter-sidebar` that:
- Only activates when pointer is over the sidebar
- Handles internal scrolling of the filter content
- Syncs with global ScrollTrigger for any pinned elements inside

### 3. Pin/Release Logic via GSAP ScrollTrigger
Use ScrollTrigger to:
- Pin the sidebar when it reaches `top: header-height + padding`
- Release pin when sidebar bottom hits the bottom of `.directory-layout` (or `.results-column`)

This replaces the `position: sticky` approach with proper ScrollTrigger pinning for precise control.

## Implementation Steps

| Step | Task | File |
|------|------|------|
| 1 | Add `isolation: isolate` to `.directory-layout` | `src/pages/universidades/index.astro` |
| 2 | Refactor FilterSidebar to use ScrollTrigger pin instead of `position: sticky` | `src/components/directory/FilterSidebar.astro` |
| 3 | Add Lenis instance scoped to sidebar (mounted client-side) | `src/components/directory/FilterSidebar.astro` |
| 4 | Ensure CompareDrawer z-index > sidebar (no conflict) | `src/components/directory/CompareDrawer.astro` |

## Technical Details

### ScrollTrigger Pin Configuration
```javascript
ScrollTrigger.create({
  trigger: ".filter-sidebar",
  start: "top top", // header-height handled by spacer
  endTrigger: ".directory-layout", // or ".results-column"
  end: "bottom bottom",
  pin: true,
  pinSpacing: false,
  anticipatePin: 1,
});
```

### Lenis Instance for Sidebar
```javascript
const sidebarLenis = new Lenis({
  wrapper: document.querySelector('.filter-sidebar'),
  content: document.querySelector('.filter-sidebar > div'), // inner scrollable content
  lerp: 0.1,
  smoothWheel: true,
});
```

### Spacer for Header Offset
Add a spacer element or use `start: "top +=76"` (header height) to account for fixed header.

## Acceptance Criteria

- [ ] Scrolling over filter sidebar scrolls filter content (not page)
- [ ] Sidebar pins at top when reaching header + padding
- [ ] Sidebar unpins/releases at bottom of results column
- [ ] CompareDrawer opens above sidebar (no z-index conflict)
- [ ] Works with reduced-motion preference
- [ ] No layout shift on pin/unpin

## Risk Assessment

- **Low risk**: Only affects `/universidades` page
- **ScrollTrigger + Lenis integration** already established in codebase
- **Fallback**: If JS fails, `position: sticky` CSS still provides basic behavior