# 02. System Architecture & Tech Stack Blueprint

## 1. Stack Overview
* **Frontend & SSR/SSG Engine:** Astro 5 + TypeScript + Vanilla CSS (deployed on **Vercel** with **Cloudflare** DNS).
* **Primary Relational Database:** PostgreSQL (Supabase) as the single source of truth for federal IPEDS metrics and manual Brazil curation.
* **Search & Faceting Engine:** Meilisearch (self-hosted via Docker or cloud instance) for instant faceted search and typo-tolerant autocomplete.
* **CRM & Lead Pipeline:** Self-hosted **EspoCRM** receiving qualified leads from the Net Price / Match Calculator via server-side webhook (`/api/lead`).
* **Runtime & Tooling:** Bun for ETL ingestion scripts, build tooling, and API routes.

## 2. Data & Request Flow
1. **Annual ETL Pipeline (Offline / Cron):** A Bun TypeScript script pulls JSON batches from the free **Urban Institute Education Data API** (`/api/v1/college-university/ipeds/...`), normalizes fields by `unitid`, upserts into PostgreSQL, recalculates proprietary `A+` to `D-` grades, and pushes updated documents to Meilisearch.
2. **Public Browsing & Programmatic SEO:**
   * `/universidade/[slug]` and `/rankings/[category]` render via Astro SSR with edge caching (`Cache-Control: s-maxage=86400, stale-while-revalidate`).
   * `/universidades` queries Meilisearch directly from the client/edge for sub-50ms faceted filtering.
3. **Lead Capture & CRM Ingestion (`/api/lead`):**
   * Student submits the Match / Net Price Calculator form.
   * Astro server endpoint validates payload (Zod), stores submission in `student_leads` table, calculates top 5 matching `unitid`s, and fires an authenticated POST request to **EspoCRM** (`POST /api/v1/Lead`) with UTM tags, budget in BRL/USD, GPA, and matched universities.

## 3. Repository Directory Structure
```text
/
├── docs/specs/                  # Hand-off specs (01 to 04)
├── scripts/
│   ├── sync-ipeds.ts            # Bun ETL script for Urban Institute API
│   ├── compute-grades.ts        # Proprietary A+ to D- scoring algorithm
│   └── sync-meilisearch.ts      # Index builder for faceted search
├── src/
│   ├── components/
│   │   ├── directory/           # FilterSidebar, UniversityCard, CompareDrawer
│   │   ├── profile/             # GradeBadge, CostBreakdown, AdmissionsGauge
│   │   └── calculator/          # MatchWizard, NetPriceEstimator
│   ├── lib/
│   │   ├── db.ts                # PostgreSQL / Supabase client
│   │   ├── search.ts            # Meilisearch client & facet definitions
│   │   ├── currency.ts          # Cached USD/BRL exchange rate helper
│   │   └── espocrm.ts           # EspoCRM REST API lead dispatcher
│   ├── pages/
│   │   ├── index.astro
│   │   ├── universidades/index.astro
│   │   ├── universidade/[slug].astro
│   │   ├── comparar/index.astro
│   │   ├── rankings/[slug].astro
│   │   └── api/lead.ts          # Form submission + EspoCRM sync
```