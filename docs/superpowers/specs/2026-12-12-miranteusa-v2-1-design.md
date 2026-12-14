# MiranteUSA V2.1 — Architectural & Product Design Specification

- **Date:** 2026-12-12
- **Status:** Locked for Implementation Planning (Superpowers Design Spec)
- **Target Platform:** `https://miranteusa.com.br` (Brazilian Portuguese `pt-BR` public B2C web platform; bilingual `pt-BR`/`en-US` AI Concierge; English executive/B2B partner briefs)
- **Repository:** `H:\Miranteusa` (`Diego-Gnoatto/mirante-usa`)
- **Dedicated Database:** Supabase PostgreSQL `vbnnyuvcdqxqapbicqhj` (`us-west-2`, IPv4 Session Pooler `aws-0-us-west-2.pooler.supabase.com:5432`)
- **Production Safety Rule:** Live V1 (`https://miranteusa.com.br`) remains untouched and serving traffic while V2.1 is unified, tested, and audited prior to release cutover.

---

## 1. Intent & Why

### Why MiranteUSA Exists
Brazilian high school students and their parents face an opaque, fear-driven U.S. admissions market dominated by sticker-price shock ($60,000–$85,000/year), confusing GPA conversions, misleading U.S. domestic net-price numbers (which bake in federal Pell Grants ineligible to F-1 students), and high-pressure sales funnels. MiranteUSA wins Brazilian family trust first by delivering **100% free, verified federal and institutional data** in honest monthly Brazilian Reais (`BRL`), paired with a candid bilingual **"Irmão Mais Velho"** (Older Brother Mentor) AI Concierge.

### Why V2.1 Now
MiranteUSA currently has two diverged, uncommitted working trees that must be unified and refined before scaling traffic:
1. **`main` (V1 Production Base):** Live canonical SEO (`miranteusa.com.br`), 51 curated U.S. universities, first-party attribution (`005_attribution_and_analytics.sql`), verified `/r/[slug]` redirects, `/admin/dashboard`, `/admin/partner-report/[slug]`, and edge-cached `/api/catalog.json` (`s-maxage=3600`).
2. **`.worktrees/v2-features` (V2 Intelligence Prototype):** Rich Brazil intelligence (`004` + `006`, HUD/BEA hyper-local Cost of Living, Common Data Set Section H6 international financial aid, IIE Open Doors mobility, Two-Tier Rating `v_institutions_v3`), **but** suffers from severe cognitive overload on university profiles (~2,693 combined LOC across 7 stacked vertical sections, 3 competing grades, conflicting living costs, redundant `v2` + `v3` DB queries), UI regressions (hardcoded `noindex, nofollow`, leaked dev/framework labels, NotebookLM nav link, bypassed `/r/[slug]`), and a `resolveEstimatedNetUsd()` fallback to domestic `avg_net_price_usd`.
3. **Dual Unintegrated Chat Prototypes:** An undeployed Cloudflare Worker (`chatbot/`) with strong cost-gating and rate-limiting logic sits disconnected from an Astro SSR prototype (`/api/chat-stream`) that reads `chatbot/.env` off local disk, dumps all 51 rows into Groq, uses regex widget guessing, and persists zero transcripts.

### Locked Business Model & Acquisition Flywheel
- **Pure B2C Free-Access Model:** Zero monthly student subscriptions. B2B university monthly retainers remain parked until tracked student/application volume is proven.
- **Two Monetization Pillars:**
  1. **University Placement Commissions:** Direct university agreements and recruitment aggregator partnerships (*University Partner Networks* externally; internally includes **InUni Global / GUS**).
  2. **Direct Admissions Consultancy Fees:** 1-on-1 paid guidance packages for Brazilian families applying across the Top 100 (providing immediate Day-1 cash flow to bridge the 6–12 month commission payout cycle).
- **2-Phase Authority & Organic SEO Flywheel:**
  - *Phase 1:* CEO Nate Carden conducts English-language podcast interviews with U.S. university admissions directors (*"Why should a Brazilian student attend your school?"*) to build institutional trust and primary data.
  - *Phase 2:* Convert those relationships into current Brazilian student & alumni interviews embedded on university profiles (`institution_media_stories`), YouTube long-form, and Instagram/TikTok short-form.
  - *Paired with:* Programmatic SEO across 100 data-rich university pages, high-intent free calculators, and 100% first-party attribution (`$0/mo`).

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **G1 — Canonical Repo & Idempotent DB:** Reconcile `main` and `feat/v2-features` into one clean branch containing migrations `001`–`008`, backed by a checksum-tracked `schema_migrations` table so `bun run migrate` never crashes on live Supabase (`42P16`).
- **G2 — Top 100 Catalog & 3-Shelf Credibility:** Expand the catalog from **51 → 100 curated U.S. universities** (completing all **8 Ivy League** schools by adding Princeton, Yale, Brown, and Dartmouth; adding **University of Alabama**, **Auburn University**, and **UAB**; plus 42 high-demand Brazilian/merit/STEM/2+2 schools), organized into **3 explicit shelves** (`Ivy & Ivy+`, `Core Top 100 4-Year`, `2+2 Community College Transfer`) with **one unified Layer-1 Mirante Grade**.
- **G3 — Editorial Family Dossier & 3-Stage Diagnostic Wizard (Hybrid A + C + D + E):** Replace the 10-card telemetry wall with warm Editorial Atelier light mode (`#F7F5F0`, `#0B1F3A`, Fraunces + Geist), real-time `[ Sou Estudante | Sou Pai / Mãe ]` Dual-Lens switching via GSAP Flip, 3-Layer progressive disclosure powered by a **single `v_institutions_v3` query**, and a modular **3-Stage Diagnostic Wizard** featuring reciprocity-first capture, I-20 Year-1 liquid bank proof thermometer, monthly BRL vs. Top SP private comparison, 2+2 transfer ladder, and 1-tap WhatsApp parent summary.
- **G4 — Unified AI Concierge ("Irmão Mais Velho"):** Consolidate onto **Option 3 (Consolidated Hybrid)**: Cloudflare handles DNS/CDN/WAF edge; Vercel Astro SSR `/api/chat-stream` runs the unified AI Concierge with ported Tier-0/1 `$0` gating, sliding-window IP rate limiting (`15 req/min`), 30-message session circuit breaker, Top-K (`K=8`) `v_institutions_v3` SQL retrieval, **Gemini 2.5 Flash** primary + **Groq** fallback + deterministic fallback, automatic `pt-BR`/`en-US` language detection (zero manual toggle), 5 structured Generative UI tool events, lazy-mounted right-side drawer (collapsed `<1536px`), and full Supabase transcript persistence (`chat_sessions`, `chat_messages`).
- **G5 — GoHighLevel Operational Mirror (`crm_outbox`):** Capture explicit LGPD-consented leads atomically into `student_leads` + `crm_outbox`, dispatch asynchronously to **GoHighLevel Starter ($97/mo)** via Vercel `waitUntil` + 5-minute Vercel Cron (`FOR UPDATE SKIP LOCKED`, exponential backoff, `crm_webhook_deliveries`), and surface dead-letter alerts, clickable Lead Detail drawers (with full chat transcript), and a 1-click **"Copiar Pacote do Aluno"** button in `/admin/dashboard`.
- **G6 — Automated Compliance Gate:** Add `scripts/audit-repo.ts` (`bun run audit`) enforcing migration integrity, zero restricted competitor brand names, strict infrastructure isolation, zero dev leaks, `bun run check`, `bun test`, and `bun run build`.

### Non-Goals (Explicitly Out of Scope for V2.1)
- **No Student Subscriptions or B2B SaaS Billing:** Platform stays 100% free for students and parents.
- **No GoHighLevel Native AI Layer:** Do not purchase or wire GHL AI Employee / Conversation AI.
- **No Drizzle ORM Migration:** Keep `postgres` (Postgres.js) parameterized raw SQL + `schema_migrations`.
- **No 24/7 Cloud VPS or Playwright Stealth Bots:** Keep **$0 VPS** for Launch & Base; counselors use 1-click **"Copiar Pacote do Aluno"** in `/admin/dashboard` until monthly application volume exceeds **30–50 applications/month**.
- **No Agent-Marketer / Automated Paid Ad Hijackers:** Parked until Google Search Console baseline + first 100 organic leads.
- **No Dark Mode Theme (Concept B):** Rejected for parent readability and institutional credibility.
- **No Production Deployment of `chatbot/` Cloudflare Worker:** Parked and documented as deprecated for V2.1 (reserved for optional Phase 3 multi-tenant external embeds).

### Anti-Goals (Failure Conditions Even If Code Compiles)
- **Domestic Pell Grant Contamination:** Never render or fall back to U.S. domestic `avg_net_price_usd` in any F-1 cost calculation, wizard match, or AI reply.
- **Score or Cost Contradictions:** Never display 3 competing letter grades or conflicting HUD vs. IPEDS living-cost totals on Layer 1 of a university profile.
- **Commercial Rating Contamination (Editorial Firewall):** Never allow `is_verified_partner`, `partner_tier`, or `internal_contract_notes` to alter any grade (`editorial_firewall_partner_bonus === 0` invariant) or leak into `v_institutions_v3`.
- **Silent or Pre-Checked LGPD Capture:** Never accept a lead submission without explicit, unchecked-by-default `lgpd_consent === true`.
- **Dev & Framework Leakage:** Zero occurrences of internal stack labels (`assistant-ui`, `Groq`, `Streaming + Rich UI`, `Apresentação V2`, NotebookLM link, public `/admin` link, hardcoded `"51"` catalog strings, or raw `IPEDS` acronyms) in public-facing UI.
- **Viewport Cramping & Drawer Collision:** Never auto-expand the AI drawer on 14" laptops (`<1536px`) and never overlap `CompareDrawer` in the bottom-right corner.
- **Compliance & Isolation Violations:** Zero restricted competitor/reference platform names anywhere in the repo, and zero network/credential/code coupling to Agência Local Web, EspoCRM, or shared agency databases.

---

## 3. Hard Constraints

| Constraint Area | Locked Requirement |
| :--- | :--- |
| **Runtime & Stack** | Astro 5.1+ SSR (`@astrojs/vercel`, region `pdx1`), TypeScript 5.7 strict, React 19 islands, Tailwind CSS v4, Bun `1.4.x`, `postgres` (`3.4.x`), `zod`, `gsap` (`@gsap/react`), `@assistant-ui/react`. |
| **Database Isolation** | Strictly dedicated Supabase `vbnnyuvcdqxqapbicqhj` (`aws-0-us-west-2.pooler.supabase.com:5432`, `<3ms` RTT to Vercel `pdx1`). Zero references or connections to Agência Local Web, `espocrm`, `alw-paperclip`, or external agency Supabase projects. Legacy nullable `student_leads.espocrm_lead_id` remains untouched and `NULL` during V2.1 transition (preserving existing test invariants) and is superseded by `ghl_contact_id`. |
| **Zero-Cost Search** | Native PostgreSQL (`pg_trgm` + `tsvector` GIN indexes) + edge-cached `GET /api/catalog.json` (`CDN-Cache-Control: public, s-maxage=3600, stale-while-revalidate=86400`). Production does not require Meilisearch. |
| **Zero Mock UI Data** | All directory cards, university profiles, rankings, comparator columns, calculator matches, and AI recommendations come dynamically from PostgreSQL. |
| **SEO & Security** | Public pages emit `index, follow` and canonical URLs (`https://miranteusa.com.br/...`); `/admin`, `/api/*`, and `.vercel.app` previews emit `X-Robots-Tag: noindex, nofollow`. `/r/[slug]` redirects exclusively to `institutions.website_url` from PostgreSQL. `/admin` and `/api/admin/*` fail closed when `ADMIN_PASSWORD` is unset. Zero `innerHTML` or `sql.unsafe` on user input; all JSON-LD serialized via `serializeJsonLd()`. |
| **Copy & Attribution** | Public web copy in Brazilian Portuguese (`pt-BR`); AI Concierge switches `pt-BR` ↔ `en-US` automatically with zero manual toggle; `/admin/partner-report/[slug]` stays English. Zero restricted competitor brand names anywhere in the repo. |
| **Entity & Personnel Accuracy** | Corporate SaaS billing and Meta WhatsApp Business verification belong under MiranteUSA's U.S. LLC (never Diego's personal Brazilian MEI, which carries an `R$ 81k/yr` cap and violates isolation). Internally reference **InUni Global / GUS** (externally **University Partner Networks**). Do not list Diego's sister (an external InUni LATAM representative) as MiranteUSA staff or platform curator. |

---

## 4. Approaches Evaluated & Trade-Offs

### 4.1 UX & Visual Direction (Concepts A–E)

| Concept | Core Focus | Trade-Offs | Verdict |
| :--- | :--- | :--- | :--- |
| **Concept A — Editorial Atelier** | Warm quiet-luxury light canvas (`#F7F5F0`, collegiate navy `#0B1F3A`, `Fraunces` + `Geist`, generous whitespace) | Eliminates telemetry clutter and feels trustworthy to Brazilian parents, but passive without interactive tools | **Adopted (Visual System)** |
| **Concept B — Obsidian Observatory** | Full dark-mode analytics terminal with dense telemetry charts | High cognitive load for parents; low daylight legibility; feels industrial rather than academic | **Rejected** |
| **Concept C — Family Dossier** | Real-time `[ Sou Estudante \| Sou Pai / Mãe ]` lens switcher + 3-layer progressive disclosure | Directly bridges the student-vs-parent decision gap in Brazil without duplicating pages | **Adopted (Information Architecture)** |
| **Concept D — Predictive Net-Price & ROI** | Real F-1 monthly BRL cost, I-20 liquid proof thermometer, FX stress-test, 36-mo STEM OPT ROI, 2+2 ladder | Eliminates `$70k` sticker shock and answers the #1 family objection upfront | **Adopted (Financial Core)** |
| **Concept E — 3-Stage Diagnostic Wizard** | Guided 3-step profile (GPA → Budget/English → Instant Shortlist + Reciprocity Unlock) | Replaces 1,655-line monolith and prevents form abandonment while feeding `MiranteStudentContext` | **Adopted (Conversion Flow)** |

**Decision:** **Hybrid A + C + D + E** (Concept B explicitly rejected).

### 4.2 AI Concierge Backend Topology (Options 1–3)

| Option | Latency & Cost | Pros | Cons | Verdict |
| :--- | :--- | :--- | :--- | :--- |
| **Option 1: Cloudflare Worker (`chatbot/`) as AI Brain** | ~20ms edge RTT + LLM TTFT (~400ms); `$0` → `$5/mo` | Free Workers AI quota; standalone multi-tenant loader | Dual deploys/secrets/CORS; no direct TCP Postgres; KV cannot join `student_diagnostic_profiles`/`crm_outbox`; buffered JSON only (no SSE streaming); dumps full `/api/catalog.json` into prompt (breaks at 100 schools) | **Rejected for V2.1** |
| **Option 2: Pure Vercel Astro SSR** | ~150ms GRU→`pdx1` + `<3ms` DB RTT (`us-west-2`) + LLM TTFT; `$0` extra infra | Single deploy/secret store; direct SQL Top-K over `v_institutions_v3`; atomic writes to `chat_sessions`/`crm_outbox`; native SSE + tool events | Leaves Cloudflare edge security unstated | **Subsumed by Option 3** |
| **Option 3: Consolidated Hybrid (Cloudflare Edge + Astro SSR AI Concierge)** | Same as Option 2 (`$0` extra infra) | **Cloudflare** = DNS/CDN/WAF edge; **Vercel Astro SSR `/api/chat-stream`** = unified AI Concierge porting Tier-0/1 `$0` gate + rate limiter + 30-msg circuit breaker from `chatbot/`; **Gemini 2.5 Flash** primary + **Groq** fallback; Supabase persistence; `chatbot/` parked for Phase 3 embeds | Single-tenant V2.1 focus (acceptable; multi-tenant embeds are Phase 3) | **Adopted (Locked)** |

### 4.3 CRM & Operational Architecture Rejections

| Evaluated Alternative | Why Rejected / Parked for V2.1 | Decided V2.1 Path |
| :--- | :--- | :--- |
| **GoHighLevel Native AI Layer** (`$50–$97/mo` add-on or `~$0.01–$0.02/msg`) | Pays twice for AI (6×–10× more expensive than Gemini 2.5 Flash's `~$0.015` per full 8-turn chat), locks transcripts in a walled garden, and cannot query live `v_institutions_v3` or render Generative UI cards. | **GHL Starter ($97/mo)** strictly as downstream operational inbox/pipeline mirror fed asynchronously from Supabase `crm_outbox`. |
| **Drizzle ORM Rewrite** | High churn across 19 existing tables, 7 SQL views, and passing `postgres` tests for zero user-facing value in a 2-week sprint. | Keep `postgres` parameterized SQL and add a 20-line `schema_migrations` checksum tracker in `scripts/migrate.ts`. |
| **24/7 Cloud VPS + Playwright Stealth Portal Bots** | Ongoing ops overhead, DOM breakage against Salesforce Experience Cloud portals, and partner-ban risk at Launch/Base volumes (2–12 students/mo). | **$0 VPS** for Launch & Base + 1-click **"Copiar Pacote do Aluno"** in `/admin/dashboard`. Revisit only above **30–50 monthly applications**. |
| **Agent-Marketer / Automated Paid Ad Hijackers** | Premature before Google Search Console indexation baseline and first 100 organic leads. | Parked for V2.2+ once organic conversion rates are measured in `/admin/dashboard`. |

---

## 5. Decided System Architecture

### 5.1 End-to-End System Topology

```mermaid
flowchart TD
    subgraph Client ["Browser Client (Astro SSR + Lazy React Islands)"]
        UI["Editorial Atelier Pages (/, /universidades, /universidade/slug, /comparar)"]
        Lens["Dual-Lens Switcher (Student | Parent)"]
        Wizard["3-Stage Diagnostic Wizard (src/components/wizard)"]
        Ctx["MiranteStudentContext (sessionStorage + CustomEvent)"]
        Drawer["Lazy Right-Side AI Drawer (@assistant-ui/react, collapsed <1536px)"]
    end

    subgraph Edge ["Cloudflare Edge (Free Tier)"]
        CF["DNS / CDN / WAF"]
    end

    subgraph Vercel ["Vercel Pro (pdx1 - us-west-2, Astro 5 SSR)"]
        SSR["SSR Routes + Edge-Cached /api/catalog.json (s-maxage=3600)"]
        DiagAPI["POST /api/diagnostic-profile"]
        LeadAPI["POST /api/lead (LGPD Enforced + Atomic Outbox TX)"]
        ChatAPI["POST /api/chat-stream (Tier 0/1 Gate -> Top-K SQL -> SSE Tools)"]
        CronAPI["GET /api/cron/crm-outbox-dispatch (5-min Vercel Cron + waitUntil)"]
        AdminUI["/admin/dashboard (Lead Detail, Transcript, Dead-Letter, Copy Packet)"]
    end

    subgraph Supabase ["Supabase Pro (vbnnyuvcdqxqapbicqhj - us-west-2, <3ms RTT)"]
        V3[("v_institutions_v3 (100 Schools, 3 Shelves, HUD/BEA, CDS H6, Open Doors)")]
        DiagDB[("student_diagnostic_profiles")]
        ChatDB[("chat_sessions & chat_messages")]
        LeadsDB[("student_leads & attribution tables")]
        OutboxDB[("crm_outbox & crm_webhook_deliveries")]
    end

    subgraph External ["External APIs (Decoupled)"]
        Gemini["Gemini 2.5 Flash API (Primary)"]
        Groq["Groq API (Fallback)"]
        GHL["GoHighLevel Starter ($97/mo Operational Mirror - NO GHL AI)"]
        WA["WhatsApp Business API / LC Phone / Email / IG DM"]
    end

    UI --> CF
    Lens <--> Ctx
    Wizard <--> Ctx
    Drawer <--> Ctx

    CF --> SSR
    Wizard --> DiagAPI
    Wizard --> LeadAPI
    Drawer --> ChatAPI
    Drawer --> LeadAPI

    SSR --> V3
    DiagAPI --> DiagDB
    DiagAPI --> V3
    ChatAPI --> V3
    ChatAPI --> ChatDB
    ChatAPI --> Gemini
    ChatAPI -. "Fallback" .-> Groq

    LeadAPI --> LeadsDB
    LeadAPI --> OutboxDB
    LeadAPI -. "waitUntil" .-> CronAPI

    CronAPI --> OutboxDB
    CronAPI --> LeadsDB
    CronAPI --> GHL
    GHL --> WA

    AdminUI --> LeadsDB
    AdminUI --> ChatDB
    AdminUI --> OutboxDB
```

### 5.2 Student & Parent Reciprocity Journey

```mermaid
sequenceDiagram
    autonumber
    actor Family as Brazilian Student or Parent
    participant UI as Editorial UI & 3-Stage Wizard
    participant Ctx as MiranteStudentContext
    participant API as Astro SSR APIs
    participant Bot as AI Concierge (/api/chat-stream)
    participant DB as Supabase PostgreSQL

    Family->>UI: Opens 3-Stage Diagnostic Wizard (or switches Student/Parent lens)
    UI->>Ctx: Stores GPA (Quick 0-10 or Mode B Transcript), BRL Budget, English, Lens
    UI->>API: POST /api/diagnostic-profile (anonymous visitor_id)
    API->>DB: Inserts student_diagnostic_profiles & queries v_institutions_v3
    API-->>UI: Instant FREE preview: Top 3-4 Safety/Target/Reach + Monthly BRL + I-20 Thermometer + 2+2 option
    Family->>Bot: Opens Right-Side Drawer & asks question (PT-BR or EN)
    Bot->>DB: Checks IP rate limit & 30-msg breaker -> Tier 0/1 $0 gate or Top-K v_institutions_v3 SQL
    Bot-->>Family: Streams Older Brother reply + Generative UI (show_universities / show_parent_roi_card)
    Bot->>DB: Persists chat_sessions & chat_messages
    Family->>UI: Checks unchecked-by-default LGPD consent & submits Unlock / Handoff form
    UI->>API: POST /api/lead (lgpd_consent: true, diagnostic_profile_id, chat_session_key)
    API->>DB: Single TX: INSERT student_leads + INSERT crm_outbox (idempotency_key)
    API-->>Family: 201 Unlocked full 15-20 school Family Dossier + 1-Tap WhatsApp Parent Summary
```

### 5.3 Decoupled GoHighLevel Outbox & Dead-Letter Flow

```mermaid
sequenceDiagram
    autonumber
    participant Lead as POST /api/lead or Chat Handoff
    participant DB as Supabase (student_leads + crm_outbox)
    participant Cron as /api/cron/crm-outbox-dispatch
    participant GHL as GoHighLevel (Webhook or v2 API)
    participant Admin as /admin/dashboard

    Lead->>DB: BEGIN TX -> INSERT student_leads + INSERT crm_outbox (pending, idempotency_key) -> COMMIT
    Lead-->>Cron: waitUntil() opportunistic dispatch (non-blocking)
    Note over Cron: Also runs every 5 min via Vercel Cron (CRON_SECRET Bearer)
    Cron->>DB: SELECT ... FROM crm_outbox WHERE status IN ('pending','failed') AND next_retry_at <= NOW() FOR UPDATE SKIP LOCKED
    alt GHL env vars unset
        Cron-->>DB: No-op gracefully (leaves pending, logs mode: unconfigured)
    else GHL configured (Mode A Inbound Webhook or Mode B v2 Private Integration API)
        Cron->>GHL: POST Family Dossier (contact, GPA, budget, Safety/Target/Reach, AI summary, UTMs, LGPD)
        Cron->>DB: INSERT crm_webhook_deliveries (attempt_number, http_status, excerpt, duration_ms)
        alt 2xx Success
            Cron->>DB: UPDATE crm_outbox SET status='delivered', external_id=... + UPDATE student_leads SET ghl_contact_id=..., ghl_sync_status='synced'
        else 4xx/5xx Failure (attempts < max_attempts)
            Cron->>DB: UPDATE crm_outbox SET status='failed', attempts=attempts+1, next_retry_at=NOW()+backoff(1m,5m,15m,1h,4h)
        else Exhausted (attempts >= 5)
            Cron->>DB: UPDATE crm_outbox SET status='dead_letter' + UPDATE student_leads SET ghl_sync_status='dead_letter'
            Admin->>DB: Counselor inspects Dead-Letter Panel & clicks Retry -> resets status='pending'
        end
    end
```

### 5.4 Database Reconciliation & Additive Schema (`007` & `008`)

Live Supabase (`vbnnyuvcdqxqapbicqhj`) currently holds all 6 migrations (`001`–`006`), 19 tables, and 7 views, with no `schema_migrations` table. V2.1 reconciles the schema without destructive changes:

1. **Idempotent Migration Tracker (`scripts/migrate.ts`):**
   - Creates `schema_migrations (filename TEXT PRIMARY KEY, checksum TEXT NOT NULL, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`.
   - Performs one-time baseline detection when `schema_migrations` is empty and live schema objects exist (`institutions` → `001`, `institution_metrics.graduation_rate_6yr` → `002`, `idx_institutions_name_trgm` → `003`, `institution_grades_v2` → `004`, `outbound_referral_clicks` → `005`, `v_institutions_v3` → `006`), recording baseline checksums instead of re-executing `001` (eliminating PG `42P16`).
2. **Migration `007_v2_1_catalog_segments_and_diagnostic.sql` (Strictly Additive):**
   - `institutions`: add `catalog_tier TEXT NOT NULL DEFAULT 'core' CHECK (catalog_tier IN ('ivy_league','flagship_public','private_research','affordable_pathway','community_college','core'))`, `is_ivy_league BOOLEAN NOT NULL DEFAULT FALSE`, `catalog_wave SMALLINT NOT NULL DEFAULT 1`, `featured_priority SMALLINT NOT NULL DEFAULT 100`, plus B-tree index on `(catalog_tier, is_ivy_league, featured_priority)`.
   - `v_institutions_v3`: `CREATE OR REPLACE VIEW` strictly **appending** `i_ext.catalog_tier`, `i_ext.is_ivy_league`, `i_ext.catalog_wave`, `i_ext.featured_priority` to the end of the projection (preserving column positions and the Editorial Firewall — `institution_partnerships.internal_contract_notes` is never selected).
   - `student_diagnostic_profiles`: `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`, `visitor_id TEXT`, `lead_id UUID REFERENCES student_leads(id) ON DELETE SET NULL`, `target_degree TEXT NOT NULL DEFAULT 'undergrad'`, `gpa_brazil NUMERIC(4,2)`, `gpa_us_converted NUMERIC(3,2)`, `gpa_mode TEXT NOT NULL DEFAULT 'quick' CHECK (gpa_mode IN ('quick','transcript'))`, `transcript_subjects JSONB NOT NULL DEFAULT '[]'::jsonb`, `english_level TEXT`, `english_test_type TEXT`, `english_score NUMERIC(5,2)`, `annual_budget_brl INTEGER`, `desired_major_label TEXT`, `preferred_states TEXT[] NOT NULL DEFAULT '{}'`, `wants_stem_opt BOOLEAN NOT NULL DEFAULT FALSE`, `include_ivy_league BOOLEAN NOT NULL DEFAULT FALSE`, `safety_unitids INTEGER[] NOT NULL DEFAULT '{}'`, `target_unitids INTEGER[] NOT NULL DEFAULT '{}'`, `reach_unitids INTEGER[] NOT NULL DEFAULT '{}'`, `lgpd_consent BOOLEAN NOT NULL DEFAULT FALSE`, `lgpd_consent_at TIMESTAMPTZ`, `lgpd_consent_version TEXT`, `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
   - `student_leads` (additive): `lgpd_consent BOOLEAN NOT NULL DEFAULT FALSE`, `lgpd_consent_at TIMESTAMPTZ`, `lgpd_consent_version TEXT`, `diagnostic_profile_id UUID REFERENCES student_diagnostic_profiles(id) ON DELETE SET NULL`, `lead_source TEXT NOT NULL DEFAULT 'calculator'`, `ghl_contact_id TEXT`, `ghl_sync_status TEXT NOT NULL DEFAULT 'pending'`.
3. **Migration `008_v2_1_chat_and_crm_outbox.sql` (Strictly Additive):**
   - `chat_sessions`: `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`, `session_key TEXT NOT NULL UNIQUE`, `visitor_id TEXT`, `lead_id UUID REFERENCES student_leads(id) ON DELETE SET NULL`, `diagnostic_profile_id UUID REFERENCES student_diagnostic_profiles(id) ON DELETE SET NULL`, `locale TEXT NOT NULL DEFAULT 'pt-BR' CHECK (locale IN ('pt-BR','en-US'))`, `message_count INTEGER NOT NULL DEFAULT 0`, `summary_pt TEXT`, `extracted_intent JSONB NOT NULL DEFAULT '{}'::jsonb`, `handoff_requested BOOLEAN NOT NULL DEFAULT FALSE`, `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
   - `chat_messages`: `id BIGSERIAL PRIMARY KEY`, `session_id UUID NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE`, `role TEXT NOT NULL CHECK (role IN ('user','assistant','system','tool'))`, `content TEXT NOT NULL`, `router_tier TEXT`, `model_used TEXT`, `prompt_tokens INTEGER`, `completion_tokens INTEGER`, `latency_ms INTEGER`, `tool_payload JSONB`, `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
   - `crm_outbox`: `id BIGSERIAL PRIMARY KEY`, `idempotency_key TEXT NOT NULL UNIQUE`, `event_type TEXT NOT NULL`, `aggregate_id UUID NOT NULL`, `destination TEXT NOT NULL CHECK (destination IN ('ghl','resend_alert'))`, `payload JSONB NOT NULL`, `status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processing','delivered','failed','dead_letter'))`, `attempts INTEGER NOT NULL DEFAULT 0`, `max_attempts INTEGER NOT NULL DEFAULT 5`, `next_retry_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `locked_at TIMESTAMPTZ`, `last_error TEXT`, `external_id TEXT`, `delivered_at TIMESTAMPTZ`, `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, plus partial index `idx_crm_outbox_pending ON crm_outbox (status, next_retry_at) WHERE status IN ('pending','failed')`.
   - `crm_webhook_deliveries`: `id BIGSERIAL PRIMARY KEY`, `outbox_id BIGINT NOT NULL REFERENCES crm_outbox(id) ON DELETE CASCADE`, `attempt_number INTEGER NOT NULL`, `http_status INTEGER`, `response_body_excerpt TEXT`, `duration_ms INTEGER`, `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.

### 5.5 Bidirectional `MiranteStudentContext` Store
A lightweight browser store (`src/lib/student-context.ts`, persisted in `sessionStorage` under `mirante:student_context:v2_1`, broadcast via `window.dispatchEvent(new CustomEvent("mirante:context-change", ...))`) synchronizes the Dual-Lens switcher, 3-Stage Diagnostic Wizard, `/universidade/[slug]` profile view, and Right-Side AI Concierge Drawer without global React provider coupling across Astro pages:
- Fields: `lens` (`"student" | "parent"`), `diagnosticProfileId`, `targetDegree`, `gpaBrazil`, `gpaUs`, `gpaMode`, `annualBudgetBrl`, `englishLevel`, `englishTestType`, `englishScore`, `desiredMajorLabel`, `wantsStemOpt`, `includeIvyLeague`, `currentPageUnitid`, `currentPageSlug`, `matchedUnitids` (`safety`, `target`, `reach`).

---

## 6. Catalog 51 → 100 & 3-Shelf Rating Specification

### 6.1 Wave-2 Expansion Mandate (+49 Institutions → 100 Total)
- **Wave 1 (Existing 51 UNITIDs):** Retained in full (`catalog_wave = 1`), including flagship University of Akron (`200800`), 4 Ivies (Harvard `166027`, Columbia `190150`, Cornell `190415`, UPenn `215062`), and 3 Florida community colleges (`135717`, `138187`, `132709`).
- **Wave 2 Mandatory Additions (7 Verified Federal IPEDS UNITIDs):**
  - **Missing 4 Ivy League Schools:** Princeton University (`186131`), Yale University (`130794`), Brown University (`217156`), Dartmouth College (`182670`) — tagged `is_ivy_league = true`, `catalog_tier = 'ivy_league'`.
  - **Alabama Cluster (Mandated Dec 9):** The University of Alabama (`100751`), Auburn University (`100858`), University of Alabama at Birmingham (`100663`).
- **Wave 2 Curated Balance (+42 Institutions, `catalog_wave = 2`):** Verified against the live Urban Institute IPEDS API before commit, filling target quotas:
  - **Ivy+ Elite Peers (+2):** Northwestern University, Johns Hopkins University (completing the elite shelf alongside existing MIT, Stanford, Caltech, Duke, UChicago).
  - **Flagship Publics & Generous International Merit Publics (+24):** High-demand Brazilian destinations across TX, FL, OH, NC, VA, MI, IN, CO, OR, WA, GA, MD, WI, MN, MA, AZ, UT, IA.
  - **Private Research & Career/STEM Hubs (+9):** High-employability urban private universities with strong co-op/STEM OPT or international merit aid.
  - **2+2 Community College Transfer Shelf (+7):** Bringing total 2+2 community colleges from 3 → **10** across FL, CA, WA, TX, and NY with articulated state-university transfer agreements.
- **Deterministic ETL Sequence:** `sync:ipeds` → `sync:scorecard` → `sync:v2-enrichment` → `sync:geo-col` → `sync:cds-h6` → `sync:open-doors` → `backfill:catalog-tiers` → `compute:grades` → `compute:grades-v2` → `compute:grades-v3` → `seed:guides`. Existing `curator_verified = true` rows in `institution_brazil_guides` are never overwritten.

### 6.2 3-Shelf Credibility Architecture
Every institution maps deterministically to one public `CatalogShelf` so parents never see a `<5%` admission lottery competing directly with an accessible merit flagship:

| Shelf Key | Public `pt-BR` Label | Membership Rule | Wizard Default |
| :--- | :--- | :--- | :--- |
| **`ivy_plus`** | **Ivy League & Ivy+** | `is_ivy_league = true` (all 8 Ivies) OR curated `<10%` Ivy+ peer set (MIT, Stanford, Caltech, Duke, UChicago, Northwestern, Johns Hopkins) | Opt-in toggle (`include_ivy_league = false` by default) |
| **`core_top_100`** | **Top 100 Universidades (4 Anos)** | All non-Ivy+ 4-year institutions (`flagship_public`, `private_research`, `affordable_pathway`, `core`) | Enabled by default |
| **`community_2plus2`** | **Rota 2+2 (Community Colleges)** | `catalog_tier = 'community_college'` | Enabled automatically when `annual_budget_brl < 150000` or user selects 2+2 |

### 6.3 Unified Mirante Grade & Single Authoritative F-1 Cost Math
- **1 Unified Layer-1 Grade (`unified_mirante_grade`):** Replaces the 3 competing letter badges on Layer 1. Computed deterministically from `computeTwoTierGrades()` (`src/lib/grading-v3.ts`):
  - `rawUnified = us_objective_score * 0.50 + br_access_score * 0.50`
  - **Floor Gate (Anti-Gaming):** If `us_objective_score < 60` OR `br_access_score < 55`, cap `unified_mirante_score = Math.min(rawUnified, 74.9)` (max `B-` per `src/lib/grading.ts:scoreToLetterGrade`, where `>= 75` is `B` and `>= 70` is `B-`) so an institution cannot mask extreme unaffordability or weak outcomes behind a single high axis.
  - Mapped to `A+`..`D-` via `scoreToLetterGrade()`.
  - **Layer 2 Split:** Shows the two intuitive sub-pillars transparently: **Qualidade Acadêmica & Carreira EUA** (`us_objective_grade`) + **Acesso & Custo Real Brasil** (`br_access_grade`).
  - **Strict Editorial Firewall:** `editorial_firewall_partner_bonus === 0` invariant enforced in code and unit tests; `is_verified_partner` and `partner_tier` produce `0.00` delta.
- **Single Authoritative F-1 Cost Calculation (Zero Domestic Pell Grant Fallback):**
  - Remove the `avg_net_price_usd` fallback from `src/lib/matching.ts:resolveEstimatedNetUsd()`.
  - Canonical annual F-1 living cost: `geo_cost_of_living.estimated_annual_living_usd` (HUD SAFMR + BEA RPP) when present, falling back to `(room_and_board_usd ?? 0) + (books_supplies_usd ?? 0)`.
  - Canonical annual F-1 net cost (`effective_f1_net_annual_usd`, computed deterministically in TypeScript alongside `unified_mirante_grade` from selected `v_institutions_v3` columns — neither is stored as a redundant SQL column):
    1. `Math.max(6000, out_of_state_tuition_usd + livingCost - expectedProbabilityWeightedIntlAid)` when `cds_verification_status IN ('cds_verified', 'official_site_verified')`, where `expectedProbabilityWeightedIntlAid = Math.round(avgAward * Math.min(1, pctAwarded * 1.15))` (matching `src/lib/grading-v3.ts:224-238`, using `pctAwarded = clamp(pct_intl_ug_awarded, 0, 100) / 100` or `0.35` when `merit_aid_available_intl` is true and percentage is null),
    2. else `intl_aid_estimates_usd.avg_grant`,
    3. else full F-1 sticker (`out_of_state_tuition_usd + livingCost`) minus conservative institutional international offset (`15%` of tuition only when `intl_scholarships_available === true`).
  - **Monthly BRL Display:** `Math.round((effective_f1_net_annual_usd * fxRate) / 12)` anchored against a transparent benchmark card (*"Comparativo: Mensalidade EUA vs. Privada Top SP: R$ 4.500–R$ 12.000/mês"*).
  - **I-20 Year-1 Liquid Bank Proof Thermometer:** Calculates estimated Year-1 liquid funds required for Form I-20 issuance (`Math.max(0, out_of_state_tuition_usd + livingCost - confirmedGuaranteedMeritUsd)`) in USD and BRL, plus `+15%` FX stress-test scenario (`fxRate * 1.15`).

---

## 7. Editorial UX & 3-Stage Diagnostic Wizard Specification

### 7.1 Editorial Atelier Visual System (Concept A)
- **Canvas & Surfaces:** Warm editorial alabaster `#F7F5F0` background, crisp `#FFFFFF` elevated dossiers with hairline `#E2DDD3` borders, deep collegiate navy `#0B1F3A` primary ink/headers, warm academic gold `#B8860B` subtle accents, emerald `#166534` affordability/Duolingo cues, muted slate `#475569` secondary copy.
- **Typography:** `Fraunces` (editorial display serif), `Geist` (`@fontsource-variable/geist`, crisp UI/body sans), `JetBrains Mono` (tabular currency, GPA, and grade metrics).
- **Motion Discipline:** GSAP Flip (`src/lib/gsap-flip.ts` safe ESM/CJS resolver) exclusively for Dual-Lens card morphing and 3-Stage Wizard transitions; strictly respects `prefers-reduced-motion`; zero `gsap.from(..., { opacity: 0 })` FOUC anti-pattern.

### 7.2 University Profile 3-Layer Progressive Disclosure (`/universidade/[slug]`)
Powered by a **single `v_institutions_v3` query** (`getInstitutionProfileV3`, replacing the 2 redundant queries in `v2-features`):
- **Layer 1 — Executive Verdict (Above the Fold):** Institution name, campus hero visual, location/shelf badge, **1 unified Mirante Grade** badge, Dual-Lens switcher (`[ Sou Estudante | Sou Pai / Mãe ]`), **3 lens-adaptive verdict numbers** (Student: Recommended BR GPA, Acceptance Rate, Duolingo/TOEFL; Parent: Real Monthly BRL Cost, I-20 Year-1 Proof, Verified Aid Probability), **1 primary CTA** (`Calcular Minhas Chances → /calculadora?unitid=...`), and secondary `+ Comparar` toggle. Official site links route strictly via `/r/[slug]`.
- **Layer 2 — Pinned Chapter Tabs (4 Chapters):**
  1. `Resumo & Nota`: 2-Layer grade breakdown (`us_objective_grade` vs. `br_access_grade`) + campus highlights.
  2. `Custos & Bolsas para Pais`: Single unified F-1 Budget Card (USD + Annual/Monthly BRL), I-20 Liquid Bank Proof Thermometer, `+15%` Dollar Stress-Test toggle, Mensalidade EUA vs. Privada Top SP benchmark, verified CDS H6 international aid rates, and 2+2 Community College savings comparison when total F-1 cost `> $35k/yr`.
  3. `Admissão & Visto F-1`: Direct vs. Pathway/ESL matrix, SAT/ACT 75th percentile, TOEFL/IELTS/Duolingo thresholds, WES/ENEM flags, Fall deadline countdown + `.ics` calendar export.
  4. `Comunidade & Carreira`: 36-month STEM OPT eligibility (`stem_awards_share_pct` + top STEM majors), 10-year earnings ROI, IIE Open Doors state & campus footprint, BRASA chapter badge, Brazilian student video stories (`institution_media_stories`), and moderated verified reviews (`institution_brazil_reviews`).
- **Layer 3 — Collapsed `"Auditoria & Fontes Oficiais"` Slide-Over Drawer:** On-demand transparency drawer displaying raw federal dataset citations, HUD SAFMR / BEA RPP indices, 6-pillar scores, OpenAlex works/citations, Carnegie classification, and CDS H6 source URLs.

### 7.3 Modular 3-Stage Diagnostic Wizard (`src/components/wizard/`)
Replaces the 1,655-line `MatchWizard.astro` monolith while preserving every calibrated matching rule and safety assertion (`Pell Grant` disclaimer, empty-GPA validation, `step="0.01"`, zero `innerHTML`):
- **Stage 1 (Academic Profile):** Degree selector (`undergrad` | `grad` | `english`; `grad`/`english` route cleanly to advisor mode), **Quick GPA (`0–10`)** using `convertBrazilGpaToUs()` (50/50 linear + WES piecewise) OR optional **Mode B (*Histórico Escolar*)** subject-by-subject unweighted/weighted average calculator, desired major label, and STEM OPT toggle.
- **Stage 2 (Financial & English Reality):** Annual/Monthly BRL budget slider with live USD conversion and SP private-university monthly reference, English level (`beginner` | `intermediate` | `advanced` | `fluent`) + optional test score (`DET` / `TOEFL` / `IELTS`), and `include_ivy_league` opt-in toggle (default `false`).
- **Stage 3 (Reciprocity-First Results & LGPD Unlock):**
  - Persists anonymous profile via `POST /api/diagnostic-profile` and updates `MiranteStudentContext`.
  - Immediately displays **Top 3–4 matched universities** (financial-gated Safety/Target/Reach), real monthly BRL cost, I-20 liquid bank proof thermometer, 36-mo STEM OPT ROI + `+15%` FX stress-test, and automatic **2+2 Community College Transfer Ladder** suggestion when budget `< R$ 150k/yr`.
  - Gates the **full 15–20 school Executive Family Dossier**, printable PDF view, WhatsApp deadline alerts, and 1-on-1 counselor review behind a lead form containing an **explicit, unchecked-by-default LGPD opt-in checkbox** (`lgpd_consent === true`, `lgpd_consent_version = "2026-12-v2.1"`).
  - Upon `201 Created`, unlocks full results and renders a **1-Tap "Enviar resumo para meus pais no WhatsApp"** CTA (`whatsapp_parent_share` event).

---

## 8. AI Concierge "Irmão Mais Velho" Specification

### 8.1 Persona, Bilingual Detection & 5 Brazilian Pivot Playbooks
- **Persona:** "Irmão Mais Velho" (Older Brother Mentor) — warm, direct, empathetic, financially realistic, never pushy, never invents tuition/aid numbers outside retrieved SQL rows, concise (2–3 short paragraphs max before attaching rich Generative UI cards).
- **Automatic Bilingual Detection (`src/lib/chat/locale.ts`):** Zero manual language toggle anywhere in the drawer UI. `detectLocale(text)` defaults to `pt-BR` and switches immediately to `en-US` when the user writes in English or requests English; system prompt, Tier-0/1 replies, and Generative UI card copy adapt automatically.
- **5 Structured Pivot Playbooks (Encoded in System Prompt):**
  1. *Tight Budget (`< R$ 140k/yr` / `< $24k/yr`):* Honest I-20 liquid-proof reality check → pivot to **2+2 Community College Transfer** (`Miami Dade`, `Valencia`, `Broward`, etc.) + affordable high-merit publics (`University of Akron`, `USF`, `University of Alabama`).
  2. *Low GPA (`< 7.0/10` / `< 2.8 US`):* Reassure without shame → pivot to holistic admissions, conditional Pathway/ESL entry, or 2+2 GPA reset before transferring to a Top-100 4-year university.
  3. *No TOEFL / Developing English:* Pivot to Duolingo English Test (`DET 95–115`), conditional English waivers, or campus EAP/ESL bridge programs.
  4. *Ivy League Dream vs. Budget Reality:* Candid `<10%` admit-rate & need-aware financial check → pivot to a balanced **3-2-1 portfolio** (3 Safeties, 2 Targets, 1 Reach).
  5. *Anxious Parent (Safety, Dollar Volatility, ROI):* Emit `show_parent_roi_card` showing `+15%` FX stress-test, 36-month STEM OPT earning runway, BRASA/Brazilian community footprint, and 1-tap WhatsApp summary.

### 8.2 Cost-Controlled 3-Tier Router, Grounding & 5 Generative UI Tools
- **Abuse Controls (Ported from `chatbot/`):**
  - Sliding-window IP rate limit (`15 req/min` per IP -> `429 Too Many Requests` + `Retry-After`).
  - Hard session circuit breaker (`30` user messages per `session_key` -> warm deterministic handoff prompt without calling any LLM).
- **3-Tier Cost Gate:**
  - *Tier 0 (`$0`):* Deterministic quick-action payloads (`INTENT_SCHOLARSHIPS`, `INTENT_COSTS`, `INTENT_2PLUS2`, `INTENT_HUMAN_HANDOFF`) paired with live SQL Top-2 school cards.
  - *Tier 1 (`$0`):* Bilingual regex/heuristic greeting & basic platform FAQ triage (zero LLM invocation).
  - *Tier 2 (LLM + Grounded Tools):* Parameterized Top-K (`K = 8`) SQL retrieval against `v_institutions_v3` using `pg_trgm` name/acronym/major similarity + `MiranteStudentContext` filters (`annualBudgetBrl`, `gpaUs`, `includeIvyLeague`, `currentPageUnitid`) -> **Gemini 2.5 Flash** (`GEMINI_API_KEY`, primary) streaming SSE with structured tool declarations -> automatic fallback to **Groq** (`GROQ_API_KEY`) -> deterministic SQL-grounded fallback when both keys are unset or upstream fails. Never reads `chatbot/.env` off disk.
- **5 Structured Generative UI Tool Events** (validated against retrieved Top-K `unitid`s before streaming so the LLM cannot hallucinate non-catalog schools):
  1. `show_universities`: 1–3 grounded university cards with live `fxRate` monthly BRL, unified Mirante Grade, Duolingo/Aid badges, profile & chances CTAs.
  2. `compare_universities`: 2–3 university side-by-side table (F-1 Net USD/BRL, HUD CoL, Acceptance Rate, Duolingo, STEM OPT).
  3. `show_parent_roi_card`: Parent-ready ROI card (Year-1 I-20 proof, `+15%` FX stress-test, 10-yr median salary, 36-mo STEM OPT, 1-tap WhatsApp share).
  4. `show_us_map`: State-level U.S. cohort map highlighting matched campuses and IIE Open Doors Brazilian student presence.
  5. `request_human_handoff`: Inline LGPD-compliant opt-in card (unchecked-by-default checkbox -> posts to `POST /api/lead` with `lead_source: "chat_handoff"` + links `chat_sessions.lead_id` + persists `chat_sessions.summary_pt`).
- **Drawer Ergonomics & Performance:** Lazy-mounted on click (zero eager React/assistant-ui bundle cost on initial SSR load); collapsed by default on `<1536px` viewports (14" laptops); persists across same-tab navigation via `session_key`; coordinates positioning with `CompareDrawer` so they never overlap.

---

## 9. Financial & Unit Economics Summary (2026 Verified Benchmarks)

*FX Reference: `1 USD = R$ 5.80` (2026 mid-market + ~1% FX/IOF buffer). Figures represent startup benchmark estimates for executive planning alignment. **VPS is locked at `$0/mo` for Launch & Base** per V2.1 scope (only optionally enabled at Growth if monthly applications exceed 30–50).*

### 9.1 Fixed Monthly Infrastructure (`$0` VPS for Launch & Base)

| Layer / Component | Launch (Mo 1–3) | Base (Mo 6) | Growth (Mo 12) | 2026 Verified Tier Notes |
| :--- | :---: | :---: | :---: | :--- |
| **GoHighLevel Starter** | `$97` | `$97` | `$97` | Unlimited contacts/users, API v2 Private Integration, webhooks, IG/FB DMs (`$0` if hosted as sub-account under an existing agency plan). **No GHL AI add-on** (saves `$600–$1,164/yr`). |
| **GHL WhatsApp API + LC Phone #** | `$12` | `$12` | `$14` | `$10/mo` WhatsApp sub-account fee + `$2–$4/mo` virtual number rental. |
| **Supabase PostgreSQL (Pro)** | `$25` | `$25` | `$35` | Pro (`8GB` DB, daily backups, no 7-day auto-pause; `+$10` compute buffer at Growth). |
| **Vercel Hosting (Pro)** | `$20` | `$20` | `$40` | Pro required for commercial B2C ToS (`1 -> 2` seats). |
| **Cloudflare Edge (DNS / CDN / WAF)** | `$0` | `$0` | `$5` | Free tier covers DNS/CDN/WAF with `$0` egress (`+$5` only if Phase 3 Workers activated). |
| **Google Workspace (Branded Email)** | `$7` | `$14` | `$21` | Business Starter SPF/DKIM/DMARC (`1 -> 2 -> 3` seats). |
| **Automation Cloud VPS** | **`$0`** | **`$0`** | **`$0`** *(opt. `+$15`)* | **Parked for Launch & Base** (1-click Copy Student Packet in `/admin`); optional `+$15/mo` only if `>30–50` monthly apps. |
| **Organic Content & Podcast Tools** | `$24` | `$50` | `$100` | Podcast/editing tools for Nate's 2-phase interview flywheel (`$0` with existing tools). |
| **TOTAL FIXED INFRASTRUCTURE** | **`$185/mo`** *(R$ 1,073)* | **`$218/mo`** *(R$ 1,264)* | **`$312/mo`** *(R$ 1,810; `$327` w/ opt. VPS)* | *Strict Tech + CRM excl. podcast tools: `$161` → `$168` → `$212/mo`.* |

### 9.2 Variable Unit Economics & 3-Scenario Model

- **AI Concierge (Gemini 2.5 Flash + Tier-0/1 `$0` Gate + Top-K Grounding):** Verified 2026 rates `$0.30/1M` input (`$0.03/1M` cached), `$2.50/1M` output → `$0.0148/convo` uncached (`~$0.009–$0.012` gated/cached); conservatively budgeted at **`$0.020/convo`** (`$20 / 1,000 conversations`).
- **GoHighLevel Prepaid Comms Wallet (WhatsApp-First Optimization):** Brazil `+55` SMS (`$0.0599/seg`) shrinks from 160 → 70 chars when Portuguese accents force UCS-2 encoding (`~$0.12/text`). MiranteUSA runs **WhatsApp-First + LC Email** (Meta Brazil Utility `~$0.0068/msg`, 9×–18× cheaper than SMS; Marketing `~$0.0625/msg`; LC Email `$0.675/1k`) → **`$0.40–$0.50/lead`**.
- **Combined Automated Variable Tech Cost (AI + GHL Wallet):** **`$0.50–$0.60 / captured lead`** (`R$ 2.90–R$ 3.48/lead`).
- **1-on-1 Human Counselor Time (`$20/hr` fully loaded):** Pre-sales calls (`$80–$120/closed student`) + delivery (`$200` partner commission / `$440` direct consultancy) = **`$383–$440 / closed student`**.

| Benchmark Metric *(Monthly, USD @ R$ 5.80)* | Launch (Mo 1–3) | Base (Mo 6) | Growth (Mo 12) |
| :--- | :---: | :---: | :---: |
| **Visitors / AI Conversations / Captured Leads** | 2,500 / 500 / **100** | 8,000 / 1,800 / **400** | 20,000 / 5,000 / **1,000** |
| **Closed Students / Month** *(2.0% / 3.0% / 3.5%)* | **2** *(1 Cons. / 1 Comm.)* | **12** *(6 Cons. / 6 Comm.)* | **35** *(15 Cons. / 20 Comm.)* |
| **Blended Revenue / Student (ARPU)** | `$2,750` *(R$ 15,950)* | `$2,900` *(R$ 16,820)* | `$3,114` *(R$ 18,063)* |
| **Monthly Gross Revenue** | **`$5,500`** *(R$ 31,900)* | **`$34,800`** *(R$ 201,840)* | **`$109,000`** *(R$ 632,200)* |
| **Fixed Infrastructure (`$0` VPS Launch/Base)** | `$185` *(R$ 1,073)* | `$218` *(R$ 1,264)* | `$312` *(R$ 1,810; `$327` w/ VPS)* |
| **Discretionary Paid Ads** *(Tracked Separately)* | `$0` | `$400` *(R$ 2,320)* | `$1,500` *(R$ 8,700)* |
| **Variable Tech (AI + GHL) + Counselor Cost** | `$50 + $880 = $930` | `$216 + $4,920 = $5,136` | `$600 + $13,400 = $14,000` |
| **Total Variable Cost / Closed Student** *(excl. Ads)* | `$465` *(R$ 2,697)* | `$428` *(R$ 2,482)* | `$400` *(R$ 2,320)* |
| **Gross Margin % (Post-Ads)** | **83.1%** | **84.1%** | **85.8%** |
| **Operating Contribution (Post Fixed Infra)** | **`$4,385`** *(R$ 25,433)* | **`$29,046`** *(R$ 168,467)* | **`$93,188`** *(R$ 540,490)* |
| **Platform Break-Even (Infra + Ads)** | **0.08 students/mo** *(1 student = 12 mo infra)* | **0.25 students/mo** *(<1 student)* | **0.67 students/mo** *(<1 student)* |

**Working Capital Bridge Guardrail:** University partner commissions settle **6–12 months** post-lead (after F-1 visa issuance and first-semester census), and initial partner inventory starts with 3 authorized InUni/GUS U.S. universities while the site markets the Top 100. Pairing **Direct Admissions Consultancy** (`$2,500–$3,000` upfront) with **University Partner Commissions** (`$3,000–$3,200`) bridges working capital from Day 1.

---

## 10. Explicit Engineering Calls Made vs. Open Commercial Decisions

### 10.1 Engineering Calls Made (Defaults Implemented Unless Overridden)

| Area | Engineering Call Made | Rationale |
| :--- | :--- | :--- |
| **Unified Mirante Grade Formula & Hero Flag** | `50% us_objective_score + 50% br_access_score` with floor gate capping at `74.9` (`B-` per `scoreToLetterGrade`) if `us_objective_score < 60` or `br_access_score < 55`. Homepage Akron featured hero card honors `PUBLIC_SHOW_HERO_MIRANTE_GRADE` (default `"false"` until Nate's Decision #4 sign-off); university profiles and directory display the unified grade immediately. | Prevents one-dimensional gaming, keeps Layer 1 to one transparent letter grade, and lets Nate flip the homepage hero badge with zero code redeploy. |
| **Catalog Tier Classification Rule** | Deterministic priority in `classifyCatalogTier()`: (1) 8 Ivies → `ivy_league`; (2) `is_community_college` → `community_college`; (3) curated low-cost pathway list or public `out_of_state_tuition_usd <= $22,000` → `affordable_pathway`; (4) public R1 → `flagship_public`; (5) private nonprofit R1/R2 → `private_research`; (6) fallback → `core`. | Removes subjective manual tagging across 100 schools while guaranteeing consistent 3-shelf routing. |
| **GHL Adapter Modes** | Support both **Mode A** (`GHL_INBOUND_WEBHOOK_URL`) and **Mode B** (`GHL_API_TOKEN` + `GHL_LOCATION_ID` v2 API); graceful no-op keeping rows `pending` when unset. | Lets V2.1 ship and pass all tests before Nate confirms GHL account provisioning. |
| **Outbox Backoff & Concurrency** | `FOR UPDATE SKIP LOCKED`, batch size `20`, `max_attempts = 5`, backoff intervals `[60s, 300s, 900s, 3600s, 14400s]`, then `dead_letter`. | Safe under simultaneous `waitUntil` + 5-min Vercel Cron execution. |
| **AI Concierge Session Key & Guardrails** | `15 req/min` IP sliding window, `30` user msgs/session circuit breaker, Top-K `K = 8` SQL rows, strict `unitid` allowlist validation on all tool events. When `session_key` is omitted on first turn, `/api/chat-stream` mints a UUID and streams it in the initial `meta` SSE event (stored client-side under `mirante:chat_session_key:v2_1`). | Eliminates runaway LLM bills, prevents hallucinated universities in UI widgets, and gives seamless cross-page memory without requiring login. |
| **LGPD Consent Version** | Require explicit `lgpd_consent === true` with `lgpd_consent_version = "2026-12-v2.1"` stored alongside `lgpd_consent_at`. | Auditable Brazilian LGPD compliance across wizard and chat handoff. |
| **SP Private Tuition Anchor & FX Stress** | Monthly BRL benchmark band `R$ 4.500–R$ 12.000/mês`; FX stress-test multiplier `+15%` (`fxRate * 1.15`). | Calibrated to 2026 São Paulo private university ranges and historical USD/BRL volatility. |
| **1-Click Copy Student Packet** | Plain-text structured brief (contact, GPA BR/US, English, budget/I-20, Safety/Target/Reach, UTMs, LGPD timestamp, AI summary) copied via Clipboard API in `/admin/dashboard`. | Eliminates `$12–$15/mo` VPS & stealth-bot ban risk at Launch/Base volumes. |

### 10.2 Six Open Commercial Decisions for Nate & Diego (Non-Blocking to V2.1 Code)

1. **Legal Entity for Meta WhatsApp Verification & SaaS Billing (Nate):** Confirm MiranteUSA's U.S. LLC owns Meta Business Manager (WhatsApp Official API) and corporate SaaS billing card (GHL, Gemini, Vercel, Supabase) so Diego's personal Brazilian MEI is never exposed. *(Recommended: U.S. LLC.)*
2. **GoHighLevel Account Status (Nate):** Confirm whether MiranteUSA sits as a `$0` sub-account under an existing Nate agency GHL account or opens a fresh `$97/mo` Starter account.
3. **Direct Consultancy Offer & Human Counselor Capacity (Nate):** Confirm target BRL/USD package tiers for Direct Admissions Consultancy and who runs initial 1-on-1 Brazilian family calls.
4. **Top 100 & 3-Shelf Sign-Off + Public Mirante Grade Flip (Nate):** Approve final 3-shelf presentation and confirm when to flip the unified Mirante Grade live on the Akron hero card (replacing the hidden-grade placeholder).
5. **InUni Global 3 Authorized U.S. Universities List (Diego → Nate):** Share the 3 authorized U.S. partner universities while keeping commercial/partnership restructuring parked until post-V2.1.
6. **Analytics Tooling Confirmation (Nate):** Confirm whether MiranteUSA's built-in `$0/mo` first-party attribution dashboard satisfies executive tracking needs without adding PostHog separately.

---

## 11. What's Left to the Builder

The builder has full autonomy over the following implementation details without escalating back to stakeholders:
- **Wave-2 Non-Mandatory 42 UNITID Selection & Verification:** Choose the 42 remaining Wave-2 institutions matching Section 6.1's tier quotas (`+2` Ivy+, `+24` flagship/merit publics, `+9` private research/STEM hubs, `+7` 2+2 community colleges) and verify every `unitid` live against the Urban Institute IPEDS API before finalizing `scripts/curated-unitids.ts`.
- **Component Internals & Styling Polish:** Internal React subcomponent decomposition, Tailwind utility classes, responsive spacing, and GSAP easing curves inside the Editorial Atelier palette (`#F7F5F0`, `#0B1F3A`, `#B8860B`), provided zero `gsap.from(..., { opacity: 0 })` FOUC and zero `CompareDrawer`/AI-drawer overlap occur.
- **Campus Media Backfill Cadence:** Run existing `scripts/export-campus-manifest.ts` and `scripts/compress-campus-images.ts` for new Wave-2 campuses asynchronously; UI cards render a clean Editorial Atelier fallback gradient when a campus photo file is not yet present.
- **Optional Phase 2b Inbound GHL Status Webhook:** Wire `POST /api/webhooks/ghl` behind shared-secret verification as a clean additive endpoint that updates `student_leads.lead_status` only when `GHL_WEBHOOK_SECRET` is configured.
