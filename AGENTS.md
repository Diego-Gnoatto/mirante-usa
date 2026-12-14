# MiranteUSA — Agent Entry Contract (ICM Topology #5)

- **Product:** MiranteUSA (Brazilian-first U.S. university admissions & family ROI platform).
- **Primary Owner:** CEO Nate Carden (U.S. resident in Brazil) & Diego (Tech & Ops).
- **Repo:** `H:\miranteusa` | **Live V1:** `main` (`https://miranteusa.com.br` — NEVER touch).
- **Active Staging:** `feat/v2-1-staging` -> Vercel Preview (`noindex, nofollow`).
- **Stack:** Astro 5 SSR (`@astrojs/vercel`), React 19, Tailwind CSS v4 (`@theme`), GSAP, Postgres (`postgres`), Bun.
- **Database:** Supabase `vbnnyuvcdqxqapbicqhj` (`51 -> 68` curated schools, `12/12` InUni partners, `8/8` Ivies, `3` Alabama).
- **Design System:** Editorial Atelier (`#F7F5F0` paper, `#0B1F3A` navy, `#7A5600` gold ink / `#B8860B` hairline). See `docs/design/DESIGN.md`.

## Context Routing (Load Only What Your Task Needs)
- Ops, deploy, DB, env: `docs/ops/CONTEXT.md`
- Telemetry, Podcast UTMs, LGPD, CRM outbox: `docs/analytics/CONTEXT.md`
- Visual tokens, motion, UI states: `docs/design/CONTEXT.md`
- Executive decks: `docs/presentations/CONTEXT.md`
- Meeting transcripts & decisions: `docs/meetings/CONTEXT.md`

## Do NOT load:
- `docs/private/` (gitignored, Diego-only)
- `docs/presentations/archive/` (historical baselines)
- `chatbot/` (deprecated standalone prototype)
- `.worktrees/` (backup/archive worktrees)

## Check
- `bun run audit` MUST exit `0` before any commit or push to `feat/v2-1-staging`.
- Zero `avg_net_price_usd` domestic Pell fallbacks; zero hardcoded PII; zero `main` or Vercel `Production` writes.
