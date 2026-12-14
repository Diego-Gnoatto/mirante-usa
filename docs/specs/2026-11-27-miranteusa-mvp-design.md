# MiranteUSA US Higher-Ed Discovery Platform (Brazil) — MVP Design Document

**Date:** 2026-11-27  
**Status:** Draft for Approval  
**Size:** Project (Multi-module web application + ETL pipeline + isolated local database)  
**Source Specs:** [01 PRD & MVP Scope](../../prd_and_mvp_scope.md), [02 System Architecture](../../system_architecture_blueprint.md), [03 Database & IPEDS Schema](../../database_and_ipeds_etl_schema.md), [04 Mirante Clean-Room UI Spec](../../clean_room_rating_spec.md)

---

## 1. Intent & The Why

Brazilian students and parents researching US universities currently rely on opaque education agency brochures that hide true out-of-state tuition, real selectivity, and Brazil-specific requirements (TOEFL/IELTS/Duolingo, WES transcript evaluations, ENEM acceptance).

This project builds a **transparent, data-driven US university discovery and matching platform** in Brazilian Portuguese, modeled on MiranteUSA's clean-room UX patterns. It turns free federal US IPEDS institutional data into localized BRL/USD cost estimates, proprietary `A+`–`D-` report-card grades, side-by-side comparisons, and an interactive Net Price & Admission Probability Calculator that captures qualified student leads.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals (MVP Phase 1)
1. **Faceted Search Directory (`/universidades`):** Sub-50ms filtering across a curated set of US universities (50-school test batch first, scaling to 200–300) by state, public/private control, max out-of-state tuition (USD/BRL), acceptance rate, English waiver/Duolingo acceptance, scholarships, and grade, with bidirectional URL query-param sync.
2. **Programmatic Institution Profiles (`/universidade/[slug]`):** Dynamic SSR pages rendering real PostgreSQL data (never hardcoded mocks): report-card header, 4 sub-grades (`Acadêmico`, `Custo-Benefício`, `Suporte Internacional`, `Retenção`), USD + BRL cost breakdown with an estimated international scholarship/aid adjustment toggle, admissions scatter/gauge with Brazilian 0–10 GPA equivalence, Brazil requirements section, and valid `CollegeOrUniversity` Schema.org JSON-LD.
3. **Side-by-Side Comparator (`/comparar`):** Compare 2–4 universities across cost, selectivity, test scores, and Brazil requirements, persisted in `?ids=` URL params and `localStorage`.
4. **Net Price & Admission Probability Calculator + Lead Capture (`/api/lead`):** Interactive wizard converting Brazilian GPA (0–10) to US 4.0 scale. For `undergrad`, estimates net cost and *Safety / Target / Reach* odds, revealing summary matches immediately and unlocking the full report upon WhatsApp + email capture stored in `student_leads`. For `grad` and `english`, bypasses undergraduate probability/cost scoring and routes directly to advisor lead capture.
5. **Internal Curation & Leads Admin (`/admin` + `/api/admin/*`):** Password-protected Astro SSR admin interface (`ADMIN_PASSWORD` env var + HTTP-only signed cookie) allowing Nate & Sister to search/edit `institution_brazil_guides` records and view/export captured `student_leads` as CSV without touching raw SQL.
6. **Programmatic SEO Rankings (`/rankings/[category]`):** Server-rendered landing pages driven by PostgreSQL views, complete with dynamic meta tags, OpenGraph titles, and canonical URLs.
7. **Strict Project Isolation & Portability:** Everything—code, dependencies, docs, agent rules/skills, and local Meilisearch container—lives cleanly isolated inside `H:\Miranteusa`, backed by a **brand-new, separate Supabase project** (`DATABASE_URL`) with zero coupling to Agência Local Web infrastructure.

### Non-Goals (Deferred Beyond Phase 1)
* Live CRM/WhatsApp integration (EspoCRM sync is omitted in Phase 1; leads remain solely in this project's `student_leads` table and are managed via `/admin`).
* Partner/affiliate outbound link UI (`partner_affiliate_url` stays nullable in DB only, with no public or post-lead UI rendering in Phase 1).
* User-generated student reviews, logins, or sweepstakes (Phase 2).
* Self-serve B2B university "Claim your school" portal (Phase 3).
* K-12 schools or neighborhood/real-estate rankings.

### Anti-Goals (Failure Even If Code Runs)
* **Contaminating Agência Local Web:** Connecting to the running `espocrm`, `espocrm-db`, `espocrm-whatsapp`, `alw-paperclip`, or shared Supabase/Kiri instances.
* **Hardcoded Mock Data in UI:** Rendering placeholder university numbers instead of real PostgreSQL records ingested from IPEDS.
* **Vendor/Local Lock-In:** Using proprietary SDKs or local-only hacks that prevent moving to a fresh cloud PostgreSQL/Supabase instance cleanly.

---

## 3. Constraints & Isolation Boundaries

1. **Workspace & Agent Isolation (`H:\Miranteusa`):**
   * Root specs are organized inside `docs/specs/` (`01-prd-mvp-scope.md` through `04-clean-room-rating-spec.md`) alongside this design doc and future implementation plans.
   * Project-specific agent instructions live in `AGENTS.md` and `.agents/rules/` with explicit guardrails forbidding access to Agência Local Web CRM, WhatsApp, or Supabase accounts.
   * Any project-specific skills live strictly in `.agents/skills/`.
2. **Container & Database Isolation:**
   * **Database:** A **separate, dedicated Supabase project** created exclusively for `mirante-usa` (never sharing Agência Local Web's Supabase project), accessed via standard `DATABASE_URL` using the `postgres` driver so it stays portable.
   * **Local Search Container (Kiri / Docker Engine on `tcp://localhost:2375`):** A project-local `docker-compose.yml` defines Compose project `mirante-usa` with an isolated bridge network, a single `getmeili/meilisearch` container (`mirante-usa-meilisearch`), a dedicated volume (`mirante_usa_meili_data`), and an isolated host port (`7700` or configurable via `.env`).
   * Tearing down the Compose stack removes local search runtime state cleanly without touching any other container running on Kiri.
3. **Environment & Package Isolation:**
   * All Node/Bun packages stay in local `node_modules`; secrets/connection strings stay in gitignored `.env` (`.env.example` committed).
4. **Data Source Reality Constraints:**
   * **IPEDS Scope:** Urban Institute IPEDS data (`tuition_fees_ft`, SAT/ACT, retention, institutional grant ratios) covers **undergraduate** US institutional metrics. Domestic Title IV income brackets do not apply to international F-1 students, so `<CostBreakdownCard/>` approximates international net cost from `out_of_state_tuition_usd` minus estimated institutional/merit grant tiers (clearly labeled as estimates). When `target_degree` is `'grad'` or `'english'`, the Calculator bypasses undergraduate probability/cost scoring and routes directly to advisor lead capture.

---

## 4. Approaches Considered & Selected

### Approach 1: Isolated Hybrid — Separate Supabase Project + Local Meilisearch (Selected)
* **Database:** Brand-new, dedicated Supabase project accessed via standard `DATABASE_URL` (`postgres` driver), avoiding multi-container self-hosted Supabase setup while isolating completely from Agência Local Web.
* **Search:** Isolated local `meilisearch` container via `docker-compose.yml` (`mirante-usa-meilisearch`), fulfilling Spec 04's typo tolerance, dynamic facet counts, and `institutions_index` contract. `scripts/sync-meilisearch.ts` indexes from Postgres, and `/api/admin/guides/[unitid]` auto-syncs edited schools.
* **CRM & Curation:** Leads saved directly to `student_leads` in Supabase; no EspoCRM connection in Phase 1. Internal curators manage Brazil guides and export leads via a lightweight, password-protected Astro `/admin` interface.
* **Why chosen:** Gives full MiranteUSA search UX locally via Kiri Docker, keeps database state isolated in its own Supabase project with zero container bloat, and stays 100% fenced off from Agência Local Web.

### Approach 2: Full Spec-02 Local Stack (Rejected for Phase 1)
* Self-hosted Supabase (10+ containers in Kiri) + Meilisearch + live EspoCRM/WhatsApp tunnel.
* **Why rejected:** Heavy local resource footprint for Supabase orchestration and couples the prototype to Agência Local Web's running EspoCRM stack.

### Approach 3: Postgres-Only Search (Rejected for Phase 1)
* Dropping Meilisearch completely and using PostgreSQL `pg_trgm` queries for `/universidades`.
* **Why rejected:** Simpler when deploying serverless, but since initial development is local self-hosted (with cloud deployment later), running Meilisearch in Kiri delivers full Spec 04 facet counts and typo tolerance from day one.

---

## 5. Decided Architecture & Technical Specification

### 5.1 Tech Stack & Directory Layout
* **Web Framework:** Astro 5 SSR + TypeScript + Vanilla CSS (`@astrojs/node` adapter for local self-hosting/Docker/VPS or easy swap to `@astrojs/vercel` later).
* **Tooling & ETL Runtime:** Bun (`1.4.x`) for scripts (`scripts/sync-ipeds.ts`, `scripts/compute-grades.ts`, `scripts/sync-meilisearch.ts`, `scripts/seed-sample-guides.ts`) and package management.
* **Database & Search Clients:** Standard `postgres` (Postgres.js) client in `src/lib/db.ts` (via `DATABASE_URL`), `meilisearch` client in `src/lib/search.ts` (via `MEILISEARCH_HOST` / `MEILISEARCH_API_KEY`), and `zod` for `/api/lead`, `/api/admin/*`, and query validation.

### 5.2 Database Schema & Spec Gap Resolutions (Engineering Calls)
To resolve mismatches between Specs 01–04 without over-engineering, `supabase/migrations/001_initial_schema.sql` will implement:
1. **Core Tables (from Spec 03, with fixes):**
   * `institutions`: Adds `top_majors_pt TEXT[] DEFAULT '{}'` *(Engineering Call)* for fast display and faceted search alongside `unitid`, `slug`, `inst_name`, `city`, `state_abbr`, `inst_control`, `website_url`, `latitude`, `longitude`, `is_curated_mvp`, `updated_at`.
   * `institution_metrics`: Enforces `unitid INTEGER NOT NULL REFERENCES institutions(unitid) ON DELETE CASCADE` and stores `out_of_state_tuition_usd`, `room_and_board_usd`, `books_supplies_usd`, `avg_net_price_usd` (approximated international net price derived from out-of-state total minus IPEDS `finance/{year}/` institutional grant ratio), plus `intl_aid_estimates_usd JSONB` *(Engineering Call)* for tier approximations (`no_aid`, `avg_grant`, `merit_scholarship`).
   * `institution_majors` *(Engineering Call)*: Stores normalized top majors per school from IPEDS `completions-cip-6/{year}/` (`id`, `unitid`, `academic_year`, `cipcode`, `major_name_pt`, `award_level`, `awards_count`).
   * `institution_grades`: Adds `retention_grade VARCHAR(2) NOT NULL` *(Engineering Call)* alongside `overall_grade`, `academics_grade`, `value_grade`, `intl_friendliness_grade`, and `numeric_score` so `<MiranteGradesGrid/>` has all 4 sub-grades.
   * `institution_brazil_guides`: Adds `english_waiver_available BOOLEAN DEFAULT FALSE` and `recommended_gpa_us NUMERIC(3,2)` *(Engineering Call)* to power Spec 01's waiver filter and Spec 04's GPA equivalence badge. `partner_affiliate_url` remains nullable in DB (unused in Phase 1 UI).
   * `fx_rates` *(Engineering Call)*: Caches USD/BRL exchange rates (`pair TEXT PRIMARY KEY`, `rate NUMERIC(8,4) NOT NULL`, `fetched_at TIMESTAMPTZ NOT NULL`) for `src/lib/currency.ts` with a safe fallback default if external FX APIs are unreachable.
   * `student_leads`: Stores calculator submissions (`full_name`, `whatsapp`, `email`, `gpa_brazil`, `gpa_us_converted`, `english_level`, `annual_budget_brl`, `target_degree`, `matched_unitids`, `utm_params JSONB` *(Engineering Call)*, `espocrm_lead_id TEXT NULL`, `created_at`).
2. **SQL Views *(Engineering Call)*:**
   * `v_institutions_current`: Joins `institutions`, the latest `academic_year` row per `unitid` from `institution_metrics`, `institution_grades`, and `institution_brazil_guides`.
   * Ranking views (e.g., `v_ranking_best_overall`, `v_ranking_most_affordable`, `v_ranking_florida`, `v_ranking_english_waiver`) powering `/rankings/[category]`.

### 5.3 Clean-Room UI & Routing Contract
* **`/universidades`**: Powered by Meilisearch (`institutions_index` via `src/lib/search.ts`) with searchable `inst_name`, `city`, `state_abbr`, `top_majors_pt`; filterable `state_abbr`, `inst_control`, `out_of_state_tuition_usd`, `acceptance_rate`, `duolingo_accepted`, `english_waiver_available`, `intl_scholarships_available`, `overall_grade`; sortable `numeric_score:desc`, `out_of_state_tuition_usd:asc`, `acceptance_rate:desc`; plus dynamic facet counts, card list, and sticky compare drawer.
* **`/universidade/[slug]`**: `<ReportCardHeader/>`, `<MiranteGradesGrid/>`, `<CostBreakdownCard/>` (USD/BRL + approximated international scholarship/aid tiers with estimate disclaimer), `<AdmissionsScatterGauge/>`, `<BrazilRequirementsSection/>`, plus Schema.org `CollegeOrUniversity` JSON-LD and `"Calcular Minhas Chances"` / `"+ Comparar"` CTAs (no affiliate links in Phase 1).
* **`/comparar`**: Side-by-side matrix for 2–4 `unitid`s synced via `?ids=` and `localStorage`.
* **Calculator & `/api/lead`**: Accessible from hero CTAs and standalone/modal wizard. For `'undergrad'`, converts BR GPA (0–10) to US 4.0, computes approximated net cost + Safety/Target/Reach matches from `v_institutions_current`, displays summary results immediately, and unlocks full match list + printable report upon submitting name, WhatsApp, and email to `POST /api/lead`. For `'grad'` and `'english'`, skips undergraduate probability/cost scoring and presents a streamlined advisor lead-capture form writing to `student_leads`.
* **`/rankings/[category]`**: Dynamic SSR route reading from curated ranking definitions backed by SQL views, with SEO meta tags, OpenGraph tags, and canonical URLs.
* **`/admin` & `/api/admin/*`**: Password-protected Astro SSR route (`ADMIN_PASSWORD` env var + HMAC-signed HTTP-only cookie *(Engineering Call)*) with two tabs: (1) Brazil Guides Editor (search institution, update `institution_brazil_guides` fields via `PUT /api/admin/guides/[unitid]` and auto-sync the document to Meilisearch), and (2) Captured Leads Table (`GET /api/admin/leads` + one-click CSV download `GET /api/admin/leads.csv`).

---

## 6. Left to the Builder

The builder has full autonomy over these implementation details without needing further user input:
* **Visual Design System:** Color palette, typography, spacing, grade badge color scale (`A+` to `D-`), and responsive breakpoints in Vanilla CSS.
* **ETL Batch Selection & Fallbacks:** Exact Urban Institute IPEDS year fallback (e.g., newest available year per endpoint) and selection of the initial 50 curated US universities (plus seed Brazil-guide sample entries so UI tabs aren't empty on first run).
* **Scoring & Matching Formulas:** Exact weights for `compute-grades.ts` (`overall_grade`, `academics_grade`, `value_grade`, `intl_friendliness_grade`, `retention_grade`) and the Safety/Target/Reach threshold heuristic.
* **CIP-6 Translation & Ranking Categories:** Mapping common CIP-6 major codes to Brazilian Portuguese names (`top_majors_pt`) and defining the initial 4–6 SEO ranking category slugs for `/rankings/[category]`.
* **Testing & Verification Setup:** Unit/integration tests for GPA conversion, currency helper, `/api/lead` validation, search query builder, and SSR smoke checks.
