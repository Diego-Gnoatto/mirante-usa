# AGENTS.md — MiranteUSA (`miranteusa.com.br`)

This repository (`H:\miranteusa`, GitHub `Diego-Gnoatto/mirante-usa`) is **Priority #0 (Fixed Paying Job)**.

## Project Overview
- **Goal:** Data-driven US higher-education discovery, comparison, and student-matching platform in Brazilian Portuguese (`pt-BR`) for CEO **Nate** & Sister.
- **Stack:** Astro 5 SSR (`@astrojs/vercel`), TypeScript, React islands, Tailwind CSS v4, Bun (`1.4.x`), PostgreSQL (`postgres` driver via IPv4 Supabase Session Pooler), native Postgres search (`pg_trgm` + `tsvector`), Zod.
- **Cloud & DB:**
  - **Vercel:** `mirante-usa` (`prj_l0vojEyviEEIlFnLkHRLSSNR4uHm`, domain `https://miranteusa.com.br`)
  - **Supabase:** `vbnnyuvcdqxqapbicqhj` (`us-west-2`, IPv4 pooler `aws-0-us-west-2.pooler.supabase.com:5432`)
- **Specs & Ops (ICM):**
  - `docs/specs/01-prd-mvp-scope.md` .. `04-clean-room-rating-spec.md` (Knowledge Bundle)
  - `docs/ops/CONTEXT.md` (Catalog expansion 50 → 300 schools & `/admin` curation pipeline)
  - `docs/analytics/CONTEXT.md` (First-party attribution, outbound click verification & executive dashboard)

## Hard Isolation Rules
Read `.agents/rules/project-isolation.md` before running any infrastructure, database, or MCP action.
1. **Zero Agência Local Web Coupling:** Never connect to or modify `espocrm`, `alw-paperclip`, or ALW's Supabase (`ghdserklsfjkacscumbh`).
2. **Dedicated Database Only:** `DATABASE_URL` must point strictly to Supabase `vbnnyuvcdqxqapbicqhj`.
3. **Zero-Cost Search:** Production uses native Postgres search (`src/lib/search.ts` + `003_postgres_search_indexes.sql`); do not require Meilisearch in production.
4. **No Hardcoded Mock Data in UI:** All university profiles, directory cards, rankings, and calculator matches must come from PostgreSQL.
5. **Phase 1 Boundaries:** No EspoCRM webhook calls and no outbound `partner_affiliate_url` links in Phase 1 UI. Copy must be `pt-BR`.

## Standard Commands
- `bun install` — Install dependencies
- `bun run dev` — Start Astro SSR dev server
- `bun run check` — Run `astro check`
- `bun test` — Run test suite
- `bun run build` — Build Astro SSR output
- `bun run migrate` — Apply SQL migrations to `DATABASE_URL`
- `bun run sync:ipeds` / `bun run sync:scorecard` / `bun run compute:grades` / `bun run seed:guides`
