# Mobile Side Menu Implementation Plan

## Problem Statement

Current MiranteUSA header (`BaseLayout.astro`) has a desktop-only navigation that squishes on screens below 1400px. Need an elegant mobile side menu (drawer) that:
- Activates below 1400px breakpoint (tablet and mobile)
- GSAP animated slide-in from left
- Pauses Lenis smooth scroll when open
- Smooth scrolls to sections when links clicked (with Lenis + GSAP ScrollToPlugin)
- Morphing hamburger → X animation
- Matches AgenciaLocalWeb design patterns and quality

## Reference Implementation: AgenciaLocalWeb

**Files to reference:**
- `H:/Diego obsidian/agencialocalweb/website/src/components/Header.astro` — Mobile drawer + GSAP timeline
- `H:/Diego obsidian/agencialocalweb/website/src/components/DropdownMenu.astro` — Overlay menu (alternative pattern)

**Key patterns from reference:**
1. **GSAP Timeline** for open/close with staggered reveals
2. **Lenis pause/resume** via `window.lenis.stop()` / `window.lenis.start()`
3. **Body class** `menu-open` for global styles (hamburger morph, header transparency)
4. **ScrollToPlugin** for smooth anchor navigation
5. **Resize handler** to auto-close on desktop breakpoint
6. **Morphing hamburger** CSS: 3 lines → X via transforms

## Current MiranteUSA Header Structure

```astro
<header class="site-header">
  <div class="container site-header-inner">
    <a class="brand-mark">...</a>
    <nav class="site-nav">
      <a href="/calculadora">Simulador</a>
      <a href="/universidades">Universidades</a>
      <a href="/rankings/...">Rankings</a>
      <a href="/comparar">Comparar</a>
      <span class="fx-live-pill">...</span>
      <a href="/calculadora" class="btn btn-primary">Calcular Chances</a>
    </nav>
  </div>
</header>
```

**Breakpoint:** 1400px (user request) — current desktop nav visible at `lg: 1024px`

## Implementation Plan

### 1. Create MobileDrawer Component
**File:** `src/components/common/MobileDrawer.astro`

**Markup:**
```astro
<!-- Hamburger Button (visible < 1400px) -->
<button class="mobile-menu-btn" data-mobile-menu-btn aria-label="Menu" aria-expanded="false">
  <span class="hamburger-line hamburger-line--1"></span>
  <span class="hamburger-line hamburger-line--2"></span>
  <span class="hamburger-line hamburger-line--3"></span>
</button>

<!-- Backdrop -->
<div class="mobile-backdrop" data-mobile-backdrop aria-hidden="true"></div>

<!-- Side Drawer -->
<aside class="mobile-drawer" role="dialog" aria-label="Menu de navegação" data-mobile-drawer>
  <div class="mobile-drawer__inner">
    <nav class="mobile-drawer__nav">
      <a href="/calculadora" class="mobile-drawer__link" data-mobile-link>Simulador</a>
      <a href="/universidades" class="mobile-drawer__link" data-mobile-link>Universidades</a>
      <a href="/rankings/melhores-universidades-eua" class="mobile-drawer__link" data-mobile-link>Rankings</a>
      <a href="/comparar" class="mobile-drawer__link" data-mobile-link>Comparar</a>
      <a href="/calculadora" class="mobile-drawer__cta btn btn-primary" data-mobile-link>Calcular Chances</a>
    </nav>
    <div class="mobile-drawer__footer">
      <span class="mobile-drawer__fx" data-fx-live-text>US$ 1 = R$ {fxRate}</span>
    </div>
  </div>
</aside>
```

### 2. CSS Styles (Scoped in Component)
**Key styles:**
- `.mobile-drawer`: fixed, left: 0, height: 100svh, width: min(320px, 85vw), transform: translateX(-100%)
- `.mobile-drawer--open`: transform: translateX(0)
- `.mobile-backdrop`: fixed inset-0, bg: rgba(0,0,0,0.6), opacity: 0 → 1
- `.hamburger-line`: 3 lines, morph to X via `:global(.menu-open)`
- GSAP handles animation, CSS handles final states

### 3. GSAP Animation Logic (Client Script)
```javascript
// Timeline for open/close
const tl = gsap.timeline({ paused: true });
tl
  .to('.mobile-backdrop', { autoAlpha: 1, duration: 0.2 })
  .to('.mobile-drawer', { x: 0, duration: 0.5, ease: 'power3.inOut' }, '-=0.1')
  .from('.mobile-drawer__link', { x: 30, opacity: 0, stagger: 0.05, duration: 0.3 }, '-=0.2')
  .to('.mobile-drawer__cta', { opacity: 1, y: 0, duration: 0.3 }, '-=0.1');

// Hamburger morph via body class
// CSS handles: :global(.menu-open) .hamburger-line--1 { transform: rotate(45deg) translateY(8px); }
//              :global(.menu-open) .hamburger-line--2 { opacity: 0; }
//              :global(.menu-open) .hamburger-line--3 { transform: rotate(-45deg) translateY(-8px); }

// Toggle function
function toggleMenu(open) {
  if (open) {
    document.body.classList.add('menu-open');
    window.lenis?.stop();
    tl.play();
  } else {
    document.body.classList.remove('menu-open');
    window.lenis?.start();
    tl.reverse();
  }
}

// Close on link click
document.querySelectorAll('[data-mobile-link]').forEach(link => {
  link.addEventListener('click', () => closeMenu());
});

// Close on backdrop click
document.querySelector('[data-mobile-backdrop]')?.addEventListener('click', closeMenu);

// Close on ESC
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });

// Auto-close on resize ≥ 1400px
window.addEventListener('resize', () => {
  if (window.innerWidth >= 1400 && isOpen) closeMenu();
});
```

### 4. Smooth Scroll Integration
- Use existing global Lenis instance (`window.lenis`)
- For anchor links: prevent default, `gsap.to(window, { scrollTo: { y: target, offsetY: headerHeight }, duration: 1.2, ease: 'power3.inOut' })`
- Close menu before scrolling

### 5. Integration into BaseLayout
- Import `MobileDrawer` component
- Place after `<header>` but before `<main>`
- Pass `fxRate` prop for live FX display in drawer footer
- Add `is:inline` script for GSAP init (or module script with proper imports)

### 6. CSS Variables Needed
```css
:root {
  --header-height: 72px;      /* matches current */
  --mobile-drawer-width: min(320px, 85vw);
  --mobile-breakpoint: 1400px;
}
```

### 7. Breakpoint Logic
| Screen | Nav Style |
|--------|-----------|
| ≥ 1400px | Current desktop nav (horizontal) |
| < 1400px | Hamburger button → MobileDrawer |

## Acceptance Criteria

- [ ] Below 1400px: hamburger visible, desktop nav hidden
- [ ] Click hamburger → drawer slides in from left (GSAP, 0.5s power3)
- [ ] Backdrop fades in (0.2s)
- [ ] Links stagger-reveal (stagger 0.05s)
- [ ] Lenis pauses when open, resumes when closed
- [ ] Body gets `.menu-open` class (hamburger morphs to X)
- [ ] Click link → menu closes → smooth scrolls to section
- [ ] Click backdrop / ESC → closes menu
- [ ] Resize to ≥ 1400px → auto-closes menu
- [ ] Reduced motion: instant show/hide, no animations
- [ ] FX rate displays in drawer footer
- [ ] CTA button "Calcular Chances" prominent in drawer

## File Changes

| File | Action |
|------|--------|
| `src/components/common/MobileDrawer.astro` | **Create** new component |
| `src/layouts/BaseLayout.astro` | **Modify** - import MobileDrawer, add to header area, pass fxRate |
| `src/styles/global.css` | **Modify** - add CSS variables, ensure no conflicts |

## Risk Assessment

- **Low risk**: Isolated component, follows existing patterns
- **GSAP + Lenis integration** already established in codebase
- **Fallback**: CSS-only show/hide if JS fails
- **Accessibility**: ARIA roles, focus management, ESC key

## Dependencies

- `gsap` + `gsap/ScrollToPlugin` (already in project)
- `lenis` (already in project, global instance on `window.lenis`)

## Timeline

1. Create `MobileDrawer.astro` component (markup + styles + script)
2. Integrate into `BaseLayout.astro`
3. Test on localhost at 1400px, 1024px, 768px, 375px
4. Verify Lenis pause/resume, smooth scroll, hamburger morph