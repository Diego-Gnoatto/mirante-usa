# MiranteUSA Ops & Catalog Pipeline (`docs/ops/CONTEXT.md`)

## Goal
Expand and maintain the curated U.S. university catalog from 51 MVP institutions toward 200–300 institutions, power instant edge-cached discovery (`< 2 ms` in-memory directory search), and support Nate & Sister's `/admin` curation workflow at **$0/mo extra infrastructure cost** within Supabase (`vbnnyuvcdqxqapbicqhj`).

## Inputs
- `scripts/curated-unitids.ts` — Curated list of target U.S. federal `unitid`s (including flagship partners such as University of Akron `200800`).
- `supabase/migrations/`:
  - `001_initial_schema.sql` — Core institutions, metrics, majors, Mirante report-card grades, Brazil admissions guides, FX cache, student leads, and ranking SQL views.
  - `002_scorecard_roi_columns.sql` — 6-year graduation rate and 10-year / 4-year median earnings columns from U.S. Dept. of Education College Scorecard.
  - `003_postgres_search_indexes.sql` — Native PostgreSQL `pg_trgm` + `tsvector` GIN search indexes (zero-cost production search fallback).
  - *(Staged on V2 prototype branch only, additive in DB)* `004_v2_enrichment_and_rating_v2.sql` — Multi-API scientific impact (OpenAlex), Carnegie classification, and STEM OPT CIP enrichment columns.
  - `005_attribution_and_analytics.sql` — First-party UTM attribution columns on `student_leads`, `outbound_referral_clicks`, `product_events`, `analytics_daily_institution_stats`, and `lead_university_referrals`.
- `scripts/campus-assets-manifest.json` — Verified campus architectural imagery manifest (`public/images/universities/`).
- `.env` (`DATABASE_URL` pointing strictly to IPv4 Session Pooler `aws-0-us-west-2.pooler.supabase.com:5432`, co-located with Vercel SSR region `pdx1`).

## Process
1. **Schema & Migrations:** Apply additive SQL migrations idempotently via `bun run migrate` (`scripts/migrate.ts`). Never drop columns, alter existing SQL views destructively, or enable RLS without explicit owner approval.
2. **Institution & ROI Ingestion:** Add target `unitid`s to `scripts/curated-unitids.ts` and execute deterministic ETL scripts in order:
   - `bun run sync:ipeds` (`scripts/sync-ipeds.ts` — Urban Institute federal institutional & tuition metrics)
   - `bun run sync:scorecard` (`scripts/sync-scorecard.ts` — College Scorecard completion & 10-year earnings ROI)
   - `bun run compute:grades` (`scripts/compute-grades.ts` — Proprietary `A+` to `D-` report-card grading with null-safe weight renormalization)
   - `bun run seed:guides` (`scripts/seed-sample-guides.ts` — Default `institution_brazil_guides` records)
3. **Campus Imagery Pipeline (Optional Visual Refresh):**
   - `bun run scripts/export-campus-manifest.ts` -> `python scripts/generate-campus-assets.py` -> `bun run scripts/compress-campus-images.ts` (produces optimized `.avif`, `.webp`, and `.jpg` assets served with immutable/SWR edge headers).
4. **Quality & Domain Gates:**
   - Run `bun run check`, `bun test`, and `bun run build` (must pass 100% green with zero competitor references).
   - Optionally verify live canonical routing (`308` from `www` to apex) with `bun run scripts/verify-domain-live.ts`.
5. **Human-in-the-Loop Curation (`/admin`):**
   - Curators (Nate & Sister) update TOEFL/IELTS/Duolingo thresholds, English waivers, ENEM acceptance, Fall deadlines, and scholarship notes at `/admin` (`PUT /api/admin/guides/[unitid]`). When `MEILISEARCH_HOST` is unset in production, saves complete immediately against PostgreSQL without attempting local port `7700`.

## Outputs
- Up-to-date `institutions`, `institution_metrics`, `institution_grades`, `institution_majors`, and `institution_brazil_guides` in Supabase `vbnnyuvcdqxqapbicqhj`.
- Edge-cached JSON catalog (`GET /api/catalog.json`, `s-maxage=3600`) powering `< 2 ms` client-side filtering on `/universidades` alongside SSR profiles at `/universidade/[slug]` and `/rankings/[category]`.
