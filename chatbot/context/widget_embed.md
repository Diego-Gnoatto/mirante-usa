# Embeddable Widget & Client Integration Spec

## Client Installation Snippet
Delivered to clients as a single copy-paste tag before `</body>`:
```html
<script
  src="https://edge.yourdomain.com/widget.js"
  data-tenant="CLIENT_TENANT_ID"
  defer
></script>
```

## Widget Engineering Rules
1. **CSS Isolation:** Mount UI inside a `ShadowRoot` (`element.attachShadow({ mode: 'open' })`) so host site CSS (Tailwind, Bootstrap, WordPress themes) never breaks widget styling, and widget styles never leak out.
2. **Deterministic UI Cards:** Render `ui.quick_cards` as interactive buttons that send structured `payload` events to `/api/chat`, bypassing LLM inference for common initial flows.
3. **Dynamic Theming:** On boot, widget reads `data-tenant` and fetches `/api/config?tenant=<id>` (cached at Cloudflare Edge for 300s) to inject CSS custom properties (`--bot-primary`, `--bot-accent`) and welcome text.
4. **Zero External Runtime Dependencies:** Bundle widget into a single minified vanilla JS/TS file (< 25 KB gzipped) served directly from the Worker or Cloudflare R2/Assets.
5. **Resilience:** Graceful fallback UI if API rate limit is hit or offline, displaying `fallback_contact` link.
