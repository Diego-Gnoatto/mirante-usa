# CompareDrawer Independent Scroll Plan

## Problem Statement

The CompareDrawer (bottom floating comparison menu) currently uses the global Lenis instance for scrolling. When user hovers over the drawer and scrolls, it scrolls the entire page instead of the drawer's internal content (the comparison cards).

## Desired Behavior

| Area | Scroll Target |
|------|---------------|
| Page body | Page (global Lenis) |
| FilterSidebar | FilterSidebar internal content (sidebar Lenis) |
| CompareDrawer | CompareDrawer internal content (drawer Lenis) |

## Current Implementation

**File:** `src/components/directory/CompareDrawer.astro`

The drawer is a fixed-position element with horizontal scroll of comparison cards. It needs its own Lenis instance scoped to the drawer's scrollable area.

## Proposed Solution

### 1. Add Scoped Lenis Instance to CompareDrawer
- Initialize Lenis with `wrapper` = drawer element, `content` = inner scrollable container
- Only activate when pointer is over the drawer
- Sync with global ScrollTrigger

### 2. Prevent Global Lenis on Drawer Hover
- Use `prevent` option or event listeners to stop global Lenis when interacting with drawer

### 3. Cleanup on Close/Unmount
- Destroy drawer Lenis instance when drawer closes

## Implementation Steps

| Step | Task |
|------|------|
| 1 | Add inner scrollable container in CompareDrawer markup |
| 2 | Add client-side script to initialize drawer Lenis on `astro:page-load` |
| 3 | Add hover/focus detection to enable drawer Lenis |
| 4 | Add cleanup on drawer close / `astro:before-swap` |

## Technical Details

### Drawer Lenis Configuration
```javascript
const drawerLenis = new Lenis({
  wrapper: drawerElement,
  content: drawerElement.querySelector('.drawer-cards-container'),
  lerp: 0.1,
  smoothWheel: true,
  wheelMultiplier: 1.0,
  prevent: (node) => node.closest('.compare-card') !== null,
});
```

### Activation Logic
```javascript
let isOverDrawer = false;
drawerElement.addEventListener('mouseenter', () => { isOverDrawer = true; });
drawerElement.addEventListener('mouseleave', () => { isOverDrawer = false; });
drawerElement.addEventListener('focusin', () => { isOverDrawer = true; });
drawerElement.addEventListener('focusout', () => { isOverDrawer = false; });

// In global Lenis prevent option:
prevent: (node) => isOverDrawer || node.closest('[data-filter-sidebar]') !== null
```

But better: use scoped Lenis instances that only handle their own wrapper, no global prevent needed.

## Acceptance Criteria

- [ ] Hover drawer + scroll → scrolls comparison cards horizontally
- [ ] Hover filter sidebar + scroll → scrolls filter content
- [ ] Hover page body + scroll → scrolls page
- [ ] Drawer Lenis destroyed on close
- [ ] Works with reduced-motion preference
- [ ] No conflicts between Lenis instances

## Risk Assessment

- **Low risk**: Only affects CompareDrawer component
- **Pattern established**: FilterSidebar already uses this pattern
- **Fallback**: If JS fails, native scroll still works