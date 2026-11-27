# AGENTS.md — Niche-Style US Higher-Ed Discovery Platform (Brazil MVP)

This repository (`niche-edu`) is a strictly isolated workspace inside `H:\niche agency`.

## Project Overview

- **Goal:** Transparent, data-driven US university discovery, comparison, and student-matching platform in Brazilian Portuguese (`pt-BR`), modeled on clean-room Niche.com UX patterns.
- **Stack:** Astro 5 SSR (`@astrojs/node` standalone), TypeScript, Vanilla CSS, Bun (`1.4.x`), PostgreSQL (`postgres` driver via `DATABASE_URL`), Meilisearch (`meilisearch` client), Zod.
- **Specs:** Read `docs/specs/01-prd-mvp-scope.md` through `docs/specs/04-niche-clean-room-spec.md` and `docs/specs/2026-11-27-niche-edu-mvp-design.md` before modifying architecture or schemas.

## Hard Isolation Rules

Read `.agents/rules/project-isolation.md` before running any infrastructure, database, or MCP action.

1. **Zero Agência Local Web Coupling:** Never inspect, connect to, or modify `espocrm`, `espocrm-db`, `espocrm-whatsapp`, `alw-paperclip`, or any shared Supabase/MCP resources belonging to Agência Local Web.
2. **Dedicated Containers Only:** Local Meilisearch runs exclusively under Docker Compose project `niche-edu` (`docker-compose.yml`), container `niche-edu-meilisearch`, network `niche_edu_net`, volume `niche_edu_meili_data`.
3. **Dedicated Database Only:** `DATABASE_URL` must point strictly to this project's dedicated Supabase PostgreSQL database.
4. **No Hardcoded Mock Data in UI:** All university profiles, directory cards, rankings, and calculator matches must come dynamically from PostgreSQL / Meilisearch.
5. **Phase 1 Boundaries:** No EspoCRM webhook calls and no outbound `partner_affiliate_url` links in Phase 1 UI. User-facing copy must be Brazilian Portuguese (`pt-BR`).

## Standard Commands

- `bun install` — Install workspace dependencies
- `bun run dev` — Start Astro SSR dev server
- `bun run check` — Run `astro check` type and template verification
- `bun test` — Run unit and integration test suite
- `bun run build` — Build standalone Astro SSR output
- `bun run migrate` — Apply SQL migrations to `DATABASE_URL`
- `bun run sync:ipeds` — Ingest US institutions from Urban Institute IPEDS API
- `bun run compute:grades` — Compute proprietary `A+`–`D-` grades
- `bun run seed:guides` — Seed Brazil-specific admissions guides
- `bun run sync:search` — Sync Meilisearch `institutions_index`
