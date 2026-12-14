# MobileDrawer Enhancement Plan

## Requirements

1. **Header**: Replace "Navegação" with logo SVG + "Mirante USA"
2. **Z-index**: Hamburger button above overlay (visible when open)
3. **Scroll lock**: Pause page scroll when menu open, restore on close
4. **Navigation behavior**: Close → unpause scroll → navigate/scroll to section
5. **Styling**: Apple-design aesthetic with brand colors (Fraunces, Plus Jakarta Sans, JetBrains Mono, Navy/Blue/Crimson/Emerald)

## Technical Approach

### 1. Header Branding
- Use existing logo SVG (`/logo-mirante-usa.svg`)
- Match header brand mark style from BaseLayout
- Fraunces display font, Navy color

### 2. Z-index Strategy
- Drawer overlay: `z-50` (Base UI default)
- Hamburger button: `z-51` or higher when open
- Use CSS `:has()` or data attribute on body to elevate button

### 3. Scroll Lock
- Use existing global `lenisInstance` from BaseLayout
- `lenisInstance.stop()` on open, `lenisInstance.start()` on close
- Fallback: `document.body.style.overflow = 'hidden'` for reduced motion

### 4. Navigation Flow
```
Click link
  → Close drawer (Drawer handles)
  → lenisInstance.start() (restore scroll)
  → If hash link: smooth scroll to section
  → If external page: normal navigation
```
- Use `DrawerClose` asChild wrapper or `onOpenChange` callback
- Leverage existing `__miranteScrollTo` global for smooth scroll

### 5. Styling (Apple Design + Brand)
- **Typography**: Fraunces (display), Plus Jakarta Sans (UI), JetBrains Mono (FX rate)
- **Colors**: Navy `#0B1F3A`, Brand Blue `#0071E3`, Crimson `#DC2626`, Emerald `#00875A`
- **Motion**: `--ease-out` (cubic-bezier 0.23, 1, 0.32, 1), `--duration-slow` (360ms)
- **Elevation**: Subtle shadows (`--shadow-lg`), backdrop blur
- **Rounded**: `--radius-xl` (24px) for drawer corners
- **Spacing**: 4px base scale (`--space-*`)

## Implementation Steps

### Step 1: Update MobileDrawer.tsx
- Import logo SVG
- Replace DrawerHeader content with branded header
- Add `onOpenChange` handler for scroll lock
- Add navigation click handlers with scroll restoration

### Step 2: Z-index Fix
- Add CSS in BaseLayout or global styles
- `.mobile-drawer-open [data-mobile-menu-btn] { z-index: 100002; }`

### Step 3: Scroll Integration
- Access `lenisInstance` from `window.lenisInstance`
- Stop/start in `onOpenChange` callback

### Step 4: Navigation Logic
- Wrap links with click handler
- Close drawer → restore scroll → navigate

### Step 5: Polish Styling
- Apply brand tokens from `tokens.css`
- Match header brand mark exactly
- Refine spacing, shadows, transitions

## Files to Modify
- `src/components/common/MobileDrawer.tsx` — main component
- `src/layouts/BaseLayout.astro` — global z-index CSS, verify lenis exposure

## Testing Checklist
- [ ] Header shows logo + "Mirante USA"
- [ ] Hamburger visible above overlay when open
- [ ] Page scroll locked when open
- [ ] Scroll restored on close
- [ ] Hash links smooth scroll after close
- [ ] External links navigate normally
- [ ] Brand colors/typography match design system
- [ ] Reduced motion respected