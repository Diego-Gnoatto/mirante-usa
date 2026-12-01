# Comparator Page Fixes Plan

## Problem Statement

The comparison table on `/comparar?ids=...` page needs two fixes:

1. **Independent vertical scroll for table** — When scrolling over the comparison matrix, it should scroll the table vertically (not the page). Same pattern as FilterSidebar and CompareDrawer.

2. **Sticky action buttons in column headers** — The "Ver perfil" and "Remover" buttons in each institution column header (`.inst-col-actions`) should be pinned to the bottom of their cell, horizontally aligned regardless of content height above.

## Current Structure

```html
<div class="matrix-scroll">
  <table class="compare-matrix">
    <thead>
      <tr>
        <th class="metric-col sticky-col">Critério</th>
        {institutions.map(inst => (
          <th class="inst-col">
            <div class="inst-col-head">
              <div class="inst-col-title-row">...</div>
              <div class="inst-col-meta">...</div>
            </div>
            <div class="inst-col-actions">  <!-- <-- needs to stick to bottom -->
              <a class="col-link">Ver perfil</a>
              <button class="col-remove-btn">Remover</button>
            </div>
          </th>
        ))}
      </tr>
    </thead>
    <tbody>...</tbody>
  </table>
</div>
```

## Proposed Solution

### 1. Independent Lenis for `.matrix-scroll`
- Add Lenis instance scoped to `.matrix-scroll` wrapper
- Content = `.compare-matrix` (or inner scrollable area)
- Vertical scroll only
- Cleanup on unmount

### 2. CSS Fix for Sticky Actions
- Make `.inst-col-head` a flex column with `flex: 1`
- Make `.inst-col-actions` use `margin-top: auto` to push to bottom
- Ensure equal height columns with `display: flex; flex-direction: column` on parent

```css
.inst-col {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.inst-col-head {
  display: flex;
  flex-direction: column;
  flex: 1;
}

.inst-col-actions {
  margin-top: auto;  /* Pushes to bottom */
}
```

## Implementation Steps

| Step | Task |
|------|------|
| 1 | Add Lenis script for `.matrix-scroll` (similar to FilterSidebar/CompareDrawer) |
| 2 | Update CSS for `.inst-col`, `.inst-col-head`, `.inst-col-actions` |
| 3 | Test on localhost with 4 institutions |

## Acceptance Criteria

- [ ] Hover table + scroll → scrolls table vertically
- [ ] "Ver perfil" and "Remover" buttons aligned at bottom of each column
- [ ] Buttons horizontally aligned across all columns
- [ ] Works with reduced-motion
- [ ] Cleanup on navigation

## Risk Assessment

- **Low risk**: Only affects `/comparar` page
- **Pattern established**: Same as FilterSidebar/CompareDrawer
- **CSS-only fix** for button alignment