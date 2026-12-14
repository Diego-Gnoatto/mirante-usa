---
name: mirante-motion
description: GPU-only GSAP motion and Flip rules for MiranteUSA V2.1.
---

# Mirante Motion

1. **GPU-Only Properties:** Animate only `transform` and `opacity`. Never animate `width`, `height`, `top`, `left`, `margin`, or `filter: blur(...)`.
2. **Dual-Lens Transitions:** Use GSAP `Flip` (or CSS transform/opacity fallback when `prefers-reduced-motion: reduce`) for Student/Parent lens switches.
3. **Banned Patterns:** Never import `lenis`, never use `.scrub-word`, and never attach `mousemove` React state updates (`spotlight-card`).
4. **Performance:** Keep initial render immediate with zero layout shift (`CLS = 0`).
