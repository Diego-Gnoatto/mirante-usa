# MiranteUSA V2.1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reconcile MiranteUSA's diverged worktrees and ship V2.1 — an Editorial Atelier + Family Dossier experience across 100 3-shelf U.S. universities, a modular 3-Stage Diagnostic Wizard, a unified Astro SSR "Irmão Mais Velho" AI Concierge with 5 Generative UI tools, a decoupled GoHighLevel `crm_outbox` mirror, and an automated `bun run audit` compliance gate.

**Architecture:** Consolidate `main` and `.worktrees/v2-features` on Astro 5 SSR (`@astrojs/vercel`, `pdx1`) backed exclusively by dedicated Supabase PostgreSQL (`vbnnyuvcdqxqapbicqhj`, `us-west-2`), keeping `postgres` parameterized raw SQL with an idempotent `schema_migrations` tracker (`001`–`008`). Port the Tier-0/1 `$0` gate, rate limiter, and 30-message session breaker from `chatbot/` into `src/lib/chat/` feeding `/api/chat-stream` (Top-K `v_institutions_v3` SQL retrieval + Gemini 2.5 Flash primary + Groq fallback + Supabase persistence), while persisting explicit LGPD leads and `crm_outbox` rows atomically for async GoHighLevel Starter delivery via Vercel Cron + `FOR UPDATE SKIP LOCKED` (zero GHL native AI, `$0` VPS).

**Tech Stack:** Astro 5.1+ SSR (`@astrojs/vercel`), TypeScript 5.7, React 19 islands, Tailwind CSS v4, Bun 1.4.x (`bun test`), `postgres` (Postgres.js), `zod`, `gsap` (`@gsap/react`), `@assistant-ui/react`, PostgreSQL 15 (`pg_trgm` + `tsvector`), Gemini 2.5 Flash REST API (Groq fallback), GoHighLevel Inbound Webhook / API v2.

**Spec:** [2026-12-12-miranteusa-v2-1-design.md](../specs/2026-12-12-miranteusa-v2-1-design.md)

## Global Constraints

- **Strict Isolation:** Dedicated Supabase `vbnnyuvcdqxqapbicqhj` (`aws-0-us-west-2.pooler.supabase.com:5432`) only; zero connections, credentials, or active calls to Agência Local Web, `espocrm`, `alw-paperclip`, or external agency databases. Keep legacy nullable `student_leads.espocrm_lead_id` untouched and `NULL` during V2.1 transition (superseded by `ghl_contact_id`).
- **Zero Restricted Competitor Names & Zero STT Artifacts:** Zero restricted competitor/reference platform names anywhere in code, migrations, scripts, tests, or docs; zero non-existent framework references or misattributed personnel.
- **Zero-Cost Production Search & Zero Mock Data:** Production uses native PostgreSQL (`pg_trgm` + `tsvector`) + edge-cached `GET /api/catalog.json` (`CDN-Cache-Control: public, s-maxage=3600, stale-while-revalidate=86400`). Every profile, directory card, ranking, match, and AI card must read from PostgreSQL.
- **No Scope Creep:** No Drizzle ORM, no GoHighLevel native AI layer, no 24/7 Cloud VPS or Playwright stealth portal bots (`$0` VPS for Launch/Base), no dark mode (Concept B rejected), no Agent-Marketer/REM, no student subscriptions.
- **F-1 Financial Integrity & Editorial Firewall:** Never fall back to U.S. domestic Pell Grant `avg_net_price_usd` for F-1 cost estimates; `editorial_firewall_partner_bonus === 0` invariant on all grading; `institution_partnerships.internal_contract_notes` never exposed in `v_institutions_v3`.
- **Copy, LGPD & Security:** Public web UI in `pt-BR`; AI Concierge auto-detects `pt-BR` ↔ `en-US` with zero manual toggle; public routes `index, follow`; `/admin`, `/api/*`, and `.vercel.app` strictly `X-Robots-Tag: noindex, nofollow`; explicit unchecked-by-default `lgpd_consent === true` required on all lead capture; zero `innerHTML` or `sql.unsafe` on user input; all JSON-LD escaped via `serializeJsonLd()`.

## Review Focus

1. **Domestic Pell Grant leak or missing HUD CoL in F-1 cost math:** `resolveEstimatedNetUsd()` and `buildF1BudgetSummary()` must never use `avg_net_price_usd`, must fall back cleanly to `out_of_state_tuition_usd + room_and_board_usd + books_supplies_usd` when `geo_cost_of_living` is null, and must never emit `NaN` or negative BRL/USD (pinned in **Task 4**).
2. **LGPD bypass or partial lead/outbox writes:** `POST /api/lead` must return `400` without touching PostgreSQL when `lgpd_consent !== true`, and valid submissions must insert `student_leads` + `crm_outbox` (`idempotency_key = "ghl:lead_created:<leadId>"`) in one atomic transaction with `espocrm_lead_id = null` (pinned in **Task 10**).
3. **AI Concierge abuse, missing keys, disk `.env` reads, or hallucinated schools:** `/api/chat-stream` must never read `chatbot/.env`, must enforce `15 req/min` IP rate limit (`429` + `Retry-After`) and `30`-message session circuit breaker before calling any LLM, must reject any Generative UI tool `unitid` not present in the retrieved Top-K `v_institutions_v3` set, and must fall back cleanly Gemini → Groq → deterministic SQL reply (pinned in **Tasks 8 & 9**).
4. **Concurrent GHL outbox dispatch, unconfigured GHL creds, and poison-pill exhaustion:** `dispatchCrmOutboxBatch()` must claim batches with `FOR UPDATE SKIP LOCKED`, remain a clean non-crashing no-op (`mode: "unconfigured"`) when GHL env vars are unset, record every attempt in `crm_webhook_deliveries`, apply `[60, 300, 900, 3600, 14400]`s backoff, and move exhausted items (`attempts >= 5`) to `dead_letter` (pinned in **Task 11**).
5. **Non-idempotent migration re-runs on live Supabase (`001`–`006` already applied) or `v_institutions_v3` column reorder:** `scripts/migrate.ts` must baseline-detect already-applied `001`–`006` in `schema_migrations` without triggering PG `42P16`, and migration `007` must append new columns strictly to the end of `v_institutions_v3` without exposing `internal_contract_notes` (pinned in **Task 2**).

---

## File Structure

| Responsibility | Action | Exact Path |
| :--- | :--- | :--- |
| **Subsystem 0: Reconciliation & Migrations** | Modify | `src/layouts/BaseLayout.astro`, `src/components/profile/ReportCardHeader.astro`, `package.json`, `.gitignore`, `docs/specs/01..03*.md`, `tests/workspace-isolation.test.ts` |
| | Delete / Park | Remove stray `package-lock.json`; create `chatbot/DEPRECATED.md` |
| | Modify / Create | `scripts/migrate.ts`, `supabase/migrations/007_v2_1_catalog_segments_and_diagnostic.sql`, `supabase/migrations/008_v2_1_chat_and_crm_outbox.sql` |
| **Subsystem 1: Catalog 51→100 & Unified Rating** | Create | `src/lib/catalog-tiers.ts`, `scripts/backfill-catalog-tiers.ts` |
| | Modify | `scripts/curated-unitids.ts`, `src/lib/grading-v3.ts`, `src/lib/matching.ts`, `src/lib/catalog.ts`, `src/pages/api/catalog.json.ts` |
| **Subsystem 2: Editorial UX & 3-Stage Wizard** | Modify | `src/styles/tokens.css`, `src/styles/global.css`, `src/lib/institution-profile.ts`, `src/components/motion/HeroShowcase.tsx`, `src/pages/index.astro`, `src/pages/universidade/[slug].astro`, `src/pages/universidades/index.astro`, `src/pages/comparar/index.astro`, `src/components/calculator/MatchWizard.astro`, `tests/ui-consistency.test.ts`, `tests/matching-and-lead.test.ts` |
| | Create | `src/lib/student-context.ts`, `src/components/ui/DualLensToggle.tsx`, `src/components/profile/ProfileHeroVerdict.astro`, `src/components/profile/ProfileChapterTabs.tsx`, `src/components/profile/AuditSourcesDrawer.tsx`, `src/pages/api/diagnostic-profile.ts`, `src/components/wizard/DiagnosticWizard.tsx`, `src/components/wizard/Stage1Academic.tsx`, `src/components/wizard/Stage2BudgetEnglish.tsx`, `src/components/wizard/Stage3ReciprocityResults.tsx` |
| **Subsystem 3: Unified AI Concierge** | Create | `src/lib/chat/locale.ts`, `src/lib/chat/rate-limit.ts`, `src/lib/chat/intent-router.ts`, `src/lib/chat/retrieval.ts`, `src/lib/chat/session-store.ts`, `src/lib/chat/tools.ts`, `src/lib/chat/llm-client.ts`, `src/components/chat/ConciergeDrawerShell.astro` |
| | Modify | `src/pages/api/chat-stream.ts`, `src/components/chat/MiranteAssistantChat.tsx`, `src/layouts/BaseLayout.astro` |
| **Subsystem 4: GHL Outbox, Admin & Auditor** | Create | `src/lib/crm/dossier-builder.ts`, `src/lib/crm/ghl-adapter.ts`, `src/lib/crm/ghl-outbox.ts`, `src/pages/api/cron/crm-outbox-dispatch.ts`, `src/pages/api/webhooks/ghl.ts`, `src/pages/api/admin/outbox/[id]/retry.ts`, `src/lib/admin/student-packet.ts`, `src/lib/compliance.ts`, `scripts/audit-repo.ts` |
| | Modify | `src/lib/matching-schema.ts`, `src/pages/api/lead.ts`, `src/pages/api/admin/leads/[id].ts`, `src/pages/admin/dashboard.astro`, `vercel.json`, `tests/ui-consistency.test.ts` |

---

## Subsystem 0 — Branch Reconciliation, Repo Hygiene & Idempotent Migrations

### Task 1: Worktree Reconciliation, Regression Fixes & Repo Hygiene

**Files:**
- Modify: `src/layouts/BaseLayout.astro`
- Modify: `src/components/profile/ReportCardHeader.astro`
- Modify: `package.json`
- Modify: `.gitignore`
- Modify: `docs/specs/01-prd-mvp-scope.md`
- Modify: `docs/specs/02-system-architecture.md`
- Modify: `docs/specs/03-database-and-etl-schema.md`
- Modify: `tests/workspace-isolation.test.ts`
- Create: `chatbot/DEPRECATED.md`
- Delete: `package-lock.json` (if present in root)
- Test: `tests/reconciliation-hygiene.test.ts`

**Interfaces:**
- Consumes: Uncommitted files from `H:\Miranteusa` (`main`: `005`, attribution/SEO/catalog/dashboard) and `H:\Miranteusa\.worktrees\v2-features` (`004`, `006`, `scripts/sync-{v2-enrichment,geo-col,open-doors,cds-h6}.ts`, `scripts/compute-grades-{v2,v3}.ts`, `src/lib/grading-{v2,v3}.ts`, `src/pages/api/admin/cds/[unitid].ts`).
- Produces: One canonical reconciled V2.1 working branch containing migrations `001`–`006` verbatim, zero `v2-features` SEO/nav regressions, pruned unused dependencies (`@astrojs/node`, `meilisearch`), deprecated `chatbot/` notice, and gitignored root brainstorm PDFs.

- [ ] **Step 1: Write the failing reconciliation & hygiene test**

```ts
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";

describe("Subsystem 0: worktree reconciliation and hygiene", () => {
  test("migrations 001 through 006 exist together in supabase/migrations", () => {
    for (const prefix of ["001_", "002_", "003_", "004_", "005_", "006_"]) {
      const files = new Bun.Glob(`${prefix}*.sql`).scanSync("supabase/migrations");
      expect(Array.from(files).length).toBe(1);
    }
  });

  test("BaseLayout and ReportCardHeader have zero v2-features regressions or dev leaks", () => {
    const layout = readFileSync("src/layouts/BaseLayout.astro", "utf-8");
    const header = readFileSync("src/components/profile/ReportCardHeader.astro", "utf-8");
    expect(layout).not.toContain('content="noindex, nofollow"');
    expect(layout.toLowerCase()).not.toContain("notebooklm");
    expect(layout).not.toContain("Apresentação V2");
    expect(layout).not.toMatch(/href="\/admin"/);
    expect(header).toContain("/r/");
  });

  test("stray lockfile/deps are cleaned and chatbot worker is explicitly parked", () => {
    expect(existsSync("package-lock.json")).toBe(false);
    expect(existsSync("chatbot/DEPRECATED.md")).toBe(true);
    const pkg = JSON.parse(readFileSync("package.json", "utf-8"));
    expect(pkg.dependencies["@astrojs/node"]).toBeUndefined();
    expect(pkg.dependencies.meilisearch).toBeUndefined();
    const gitignore = readFileSync(".gitignore", "utf-8");
    expect(gitignore).toContain("*.pdf");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/reconciliation-hygiene.test.ts`
Expected: FAIL because `004`/`006` are not yet reconciled into `main`, `chatbot/DEPRECATED.md` does not exist, and unused deps remain in `package.json`.

- [ ] **Step 3: Snapshot worktrees, unify `main` + `v2-features` onto branch `feat/v2-1-release`, fix regressions, and clean repo hygiene**

Before merging, commit backup snapshot refs in both `H:\Miranteusa` and `H:\Miranteusa\.worktrees\v2-features` (never touching `origin/main`), then create branch `feat/v2-1-release` from `main` keeping all `main` attribution/SEO/catalog/dashboard routes (`005`, `src/middleware.ts`, `src/pages/r/[slug].ts`, `src/pages/admin/dashboard.astro`, `src/pages/sitemap.xml.ts`) and copying `v2-features`'s additive data intelligence (`004`, `006`, `scripts/sync-{v2-enrichment,geo-col,open-doors,cds-h6}.ts`, `scripts/compute-grades-{v2,v3}.ts`, `scripts/openalex-client.ts`, `scripts/stem-cip.ts`, `src/lib/grading-{v2,v3}.ts`, `src/pages/api/admin/cds/[unitid].ts`, `src/components/profile/BrazilIntelligenceSection.astro`, and `v3` helpers in `src/lib/institution-profile.ts`).
Fix regressions in `src/layouts/BaseLayout.astro` (keep `resolvedRobots = robots ?? "index, follow, max-image-preview:large, max-snippet:-1"`, remove any NotebookLM link, `"Apresentação V2"`, and public `/admin` nav link) and ensure `ReportCardHeader.astro` links external university URLs strictly through `/r/${institution.slug}`.
Delete stray `package-lock.json`, add `*.pdf` to `.gitignore`, remove unused `@astrojs/node` and `meilisearch` from `package.json` (adding `v2-features`'s `sync:v2-enrichment`, `sync:geo-col`, `sync:open-doors`, `sync:cds-h6`, `compute:grades-v2`, `compute:grades-v3` scripts), update `tests/workspace-isolation.test.ts` line 26 to assert `pkg.dependencies.postgres` + `pkg.dependencies.zod` without requiring `meilisearch` npm dep in production, add a 5-line superseded banner on legacy EspoCRM sections in `docs/specs/01..03*.md`, create `chatbot/DEPRECATED.md` marking the Cloudflare Worker parked for Phase 3, run `git worktree prune`, and remove any leftover orphaned non-`v2-features` directory inside `.worktrees/`.

- [ ] **Step 4: Run test suite to verify reconciliation passes**

Run: `bun test tests/reconciliation-hygiene.test.ts tests/workspace-isolation.test.ts tests/ui-consistency.test.ts`
Expected: PASS (0 failures).

- [ ] **Step 5: Commit**

```powershell
git add -A
git commit -m "chore: reconcile main and v2-features into v2.1 baseline and fix regressions"
```

---

### Task 2: Idempotent `schema_migrations` Runner & Additive Migrations `007` + `008`

**Files:**
- Modify: `scripts/migrate.ts`
- Create: `supabase/migrations/007_v2_1_catalog_segments_and_diagnostic.sql`
- Create: `supabase/migrations/008_v2_1_chat_and_crm_outbox.sql`
- Test: `tests/migrations-v2-1.test.ts`

**Interfaces:**
- Consumes: `getDb()` from `src/lib/db.ts`, `v_institutions_v3` definition from `006_brazil_intelligence_and_two_tier_rating.sql`.
- Produces:
  - `computeMigrationChecksum(content: string): string` (SHA-256 hex) in `scripts/migrate.ts`
  - `detectAppliedBaseline(sql: postgres.Sql): Promise<string[]>` in `scripts/migrate.ts`
  - `runMigrations(options?: { migrationsDir?: string; sql?: postgres.Sql }): Promise<{ applied: string[]; skipped: string[]; baselined: string[] }>` in `scripts/migrate.ts`
  - Tables & views defined in Spec Section 5.4 (`schema_migrations`, `institutions` catalog tier columns, `v_institutions_v3` extended non-destructively, `student_diagnostic_profiles`, `student_leads` LGPD/GHL columns, `chat_sessions`, `chat_messages`, `crm_outbox`, `crm_webhook_deliveries`).

- [ ] **Step 1: Write the failing migration idempotency & DDL contract test (pins Review Focus #5)**

```ts
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { computeMigrationChecksum, runMigrations } from "../scripts/migrate";

describe("Idempotent schema_migrations runner and additive 007/008 DDL (Review Focus #5)", () => {
  test("007 appends catalog columns to end of v_institutions_v3 without exposing internal_contract_notes", () => {
    const sql006 = readFileSync("supabase/migrations/006_brazil_intelligence_and_two_tier_rating.sql", "utf-8");
    const sql007 = readFileSync("supabase/migrations/007_v2_1_catalog_segments_and_diagnostic.sql", "utf-8");
    expect(sql007).toContain("ADD COLUMN IF NOT EXISTS catalog_tier");
    expect(sql007).toContain("ADD COLUMN IF NOT EXISTS is_ivy_league");
    expect(sql007).toContain("CREATE TABLE IF NOT EXISTS student_diagnostic_profiles");
    expect(sql007).toContain("ADD COLUMN IF NOT EXISTS lgpd_consent");
    expect(sql007).toContain("ADD COLUMN IF NOT EXISTS ghl_contact_id");
    expect(sql007).toContain("CREATE OR REPLACE VIEW v_institutions_v3");
    expect(sql007).not.toContain("DROP VIEW");
    expect(sql007).not.toContain("internal_contract_notes");
    // New columns appear AFTER tier_breakdown (last column of 006 view)
    const idxTier = sql007.indexOf("g3.tier_breakdown");
    const idxCatalogTier = sql007.indexOf("i_ext.catalog_tier");
    expect(idxTier).toBeGreaterThan(-1);
    expect(idxCatalogTier).toBeGreaterThan(idxTier);
    expect(sql006).toContain("g3.tier_breakdown");
  });

  test("008 creates chat_sessions, chat_messages, crm_outbox partial index, and crm_webhook_deliveries", () => {
    const sql008 = readFileSync("supabase/migrations/008_v2_1_chat_and_crm_outbox.sql", "utf-8");
    expect(sql008).toContain("CREATE TABLE IF NOT EXISTS chat_sessions");
    expect(sql008).toContain("CREATE TABLE IF NOT EXISTS chat_messages");
    expect(sql008).toContain("CREATE TABLE IF NOT EXISTS crm_outbox");
    expect(sql008).toContain("CREATE TABLE IF NOT EXISTS crm_webhook_deliveries");
    expect(sql008).toContain("WHERE status IN ('pending', 'failed')");
    expect(sql008).toContain("idempotency_key TEXT NOT NULL UNIQUE");
  });

  test("runMigrations baselines pre-existing 001-006 on live DB and skips already-applied files without re-executing 001", async () => {
    const executedSql: string[] = [];
    const appliedSet = new Set<string>();
    const mockSql = Object.assign(
      async (strings: TemplateStringsArray, ...vals: unknown[]) => {
        const q = strings.join("?");
        if (q.includes("SELECT filename, checksum FROM schema_migrations")) {
          return Array.from(appliedSet).map((f) => ({ filename: f, checksum: "mock" }));
        }
        if (q.includes("to_regclass") || q.includes("information_schema.columns")) {
          return [{ exists: true }];
        }
        if (q.includes("INSERT INTO schema_migrations")) {
          appliedSet.add(String(vals[0]));
          return [];
        }
        return [];
      },
      {
        begin: async (fn: (tx: unknown) => Promise<void>) => fn(mockSql),
        unsafe: async (raw: string) => {
          executedSql.push(raw);
          return [];
        },
        end: async () => undefined,
      }
    );

    const first = await runMigrations({ sql: mockSql as never });
    expect(first.baselined.length).toBe(6);
    expect(first.applied).toEqual([
      "007_v2_1_catalog_segments_and_diagnostic.sql",
      "008_v2_1_chat_and_crm_outbox.sql",
    ]);
    expect(executedSql.some((s) => s.includes("CREATE TABLE IF NOT EXISTS institutions"))).toBe(false);

    const second = await runMigrations({ sql: mockSql as never });
    expect(second.applied).toEqual([]);
    expect(second.skipped.length).toBe(8);
    expect(computeMigrationChecksum("abc")).toHaveLength(64);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/migrations-v2-1.test.ts`
Expected: FAIL because `007`/`008` do not exist and `scripts/migrate.ts` does not export `runMigrations` or `computeMigrationChecksum`.

- [ ] **Step 3: Implement `scripts/migrate.ts`, `007`, and `008`**

- In `scripts/migrate.ts`, export `computeMigrationChecksum(content: string): string` (Node `crypto.createHash("sha256")`), `detectAppliedBaseline(sql: postgres.Sql): Promise<string[]>` (checks `to_regclass('public.institutions')` → `001`, `information_schema.columns` `graduation_rate_6yr` → `002`, `to_regclass('public.idx_institutions_name_trgm')` → `003`, `to_regclass('public.institution_grades_v2')` → `004`, `to_regclass('public.outbound_referral_clicks')` → `005`, `to_regclass('public.v_institutions_v3')` → `006`), and `runMigrations(options?)` which creates `schema_migrations`, baselines any already-present `001`–`006` when `schema_migrations` is empty, skips recorded filenames, and runs pending migrations inside `sql.begin(...)` + inserts their checksum. Only execute CLI runner when `import.meta.main` is true.
- Create `supabase/migrations/007_v2_1_catalog_segments_and_diagnostic.sql` with exact columns and constraints from Spec Section 5.4, copying `v_institutions_v3`'s SELECT list verbatim from `006` and appending `i_ext.catalog_tier`, `i_ext.is_ivy_league`, `i_ext.catalog_wave`, `i_ext.featured_priority` immediately after `g3.tier_breakdown`.
- Create `supabase/migrations/008_v2_1_chat_and_crm_outbox.sql` with exact DDL from Spec Section 5.4 including `CREATE INDEX IF NOT EXISTS idx_crm_outbox_pending ON crm_outbox (status, next_retry_at) WHERE status IN ('pending', 'failed');`.

- [ ] **Step 4: Run test and apply migrations to dedicated Supabase**

Run: `bun test tests/migrations-v2-1.test.ts; if ($LASTEXITCODE -eq 0) { bun run migrate }; if ($LASTEXITCODE -eq 0) { bun run migrate }`
Expected: Test PASS; first `bun run migrate` baselines `001`–`006` and applies `007` + `008`; second `bun run migrate` skips all 8 cleanly with exit code 0.

- [ ] **Step 5: Commit**

```powershell
git add scripts/migrate.ts supabase/migrations/007_v2_1_catalog_segments_and_diagnostic.sql supabase/migrations/008_v2_1_chat_and_crm_outbox.sql tests/migrations-v2-1.test.ts
git commit -m "feat(db): add idempotent schema_migrations tracker and additive v2.1 migrations 007-008"
```

---

## Subsystem 1 — Catalog 51 → 100, 3-Shelf Segmentation & Unified Rating

### Task 3: Wave-2 Catalog Expansion (`51 → 100` UNITIDs), 3-Shelf Classifier & Backfill ETL

**Files:**
- Create: `src/lib/catalog-tiers.ts`
- Modify: `scripts/curated-unitids.ts`
- Create: `scripts/backfill-catalog-tiers.ts`
- Modify: `package.json`
- Test: `tests/catalog-expansion.test.ts`

**Interfaces:**
- Consumes: `institutions` columns added in Task 2 (`catalog_tier`, `is_ivy_league`, `catalog_wave`, `featured_priority`), Urban Institute IPEDS API via `scripts/ipeds-client.ts`.
- Produces:
  - `export type CatalogTier = "ivy_league" | "flagship_public" | "private_research" | "affordable_pathway" | "community_college" | "core"` in `src/lib/catalog-tiers.ts`
  - `export type CatalogShelf = "ivy_plus" | "core_top_100" | "community_2plus2"` in `src/lib/catalog-tiers.ts`
  - `export const IVY_LEAGUE_UNITIDS: readonly number[]` (all 8: `166027, 190150, 190415, 215062, 186131, 130794, 217156, 182670`)
  - `export const IVY_PLUS_PEER_UNITIDS: readonly number[]` (MIT `166683`, Stanford `243744`, Caltech `110404`, Duke `198419`, UChicago `144050`, Northwestern, Johns Hopkins)
  - `export const ALABAMA_CLUSTER_UNITIDS: readonly number[]` (`[100751, 100858, 100663]`)
  - `export interface CatalogTierClassificationInput { unitid: number; inst_control: number; is_community_college: boolean; out_of_state_tuition_usd?: number | null; carnegie_tier?: string | null }`
  - `export function classifyCatalogTier(input: CatalogTierClassificationInput): CatalogTier` (deterministic priority from Spec Section 10.1: Ivies → `ivy_league`; 2-yr → `community_college`; curated affordable pathway or public tuition `<= 22000` → `affordable_pathway`; public R1 → `flagship_public`; private R1/R2 → `private_research`; else `core`)
  - `export function classifyCatalogShelf(input: { unitid: number; catalog_tier: CatalogTier; is_ivy_league: boolean }): CatalogShelf`
  - `export const CURATED_V2_1_UNITIDS: number[]` (length `100`, re-exporting `CURATED_MVP_UNITIDS` alias for backward compatibility) in `scripts/curated-unitids.ts`
  - `export async function backfillCatalogTiers(sql?: postgres.Sql): Promise<{ updated: number }>` in `scripts/backfill-catalog-tiers.ts`

- [ ] **Step 1: Write the failing catalog expansion & 3-shelf test**

```ts
import { describe, expect, test } from "bun:test";
import {
  ALABAMA_CLUSTER_UNITIDS,
  classifyCatalogShelf,
  classifyCatalogTier,
  IVY_LEAGUE_UNITIDS,
} from "../src/lib/catalog-tiers";
import { CURATED_MVP_UNITIDS, CURATED_V2_1_UNITIDS } from "../scripts/curated-unitids";

describe("Catalog 51 -> 100 expansion and 3-shelf classification", () => {
  test("contains exactly 100 unique curated UNITIDs including all 8 Ivies and Alabama cluster", () => {
    expect(CURATED_V2_1_UNITIDS.length).toBe(100);
    expect(new Set(CURATED_V2_1_UNITIDS).size).toBe(100);
    expect(CURATED_MVP_UNITIDS.length).toBe(100);
    for (const ivyId of [166027, 190150, 190415, 215062, 186131, 130794, 217156, 182670]) {
      expect(CURATED_V2_1_UNITIDS).toContain(ivyId);
      expect(IVY_LEAGUE_UNITIDS).toContain(ivyId);
    }
    for (const alId of ALABAMA_CLUSTER_UNITIDS) {
      expect(CURATED_V2_1_UNITIDS).toContain(alId);
    }
  });

  test("maps institutions deterministically into ivy_plus, core_top_100, and community_2plus2 shelves", () => {
    expect(
      classifyCatalogTier({ unitid: 186131, inst_control: 2, is_community_college: false })
    ).toBe("ivy_league");
    expect(
      classifyCatalogTier({
        unitid: 200800,
        inst_control: 1,
        is_community_college: false,
        out_of_state_tuition_usd: 17239,
      })
    ).toBe("affordable_pathway");
    expect(
      classifyCatalogShelf({ unitid: 186131, catalog_tier: "ivy_league", is_ivy_league: true })
    ).toBe("ivy_plus");
    expect(
      classifyCatalogShelf({ unitid: 166683, catalog_tier: "private_research", is_ivy_league: false })
    ).toBe("ivy_plus");
    expect(
      classifyCatalogShelf({ unitid: 100751, catalog_tier: "flagship_public", is_ivy_league: false })
    ).toBe("core_top_100");
    expect(
      classifyCatalogShelf({ unitid: 135717, catalog_tier: "community_college", is_ivy_league: false })
    ).toBe("community_2plus2");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/catalog-expansion.test.ts`
Expected: FAIL because `src/lib/catalog-tiers.ts` does not exist and `scripts/curated-unitids.ts` has 51 entries.

- [ ] **Step 3: Implement `src/lib/catalog-tiers.ts`, expand `scripts/curated-unitids.ts` to 100 IPEDS-verified UNITIDs, and add `scripts/backfill-catalog-tiers.ts`**

- Implement `src/lib/catalog-tiers.ts` with the exact exported constants, tier lookup maps, `classifyCatalogTier`, and `classifyCatalogShelf` (assigning `ivy_plus` for `is_ivy_league || IVY_PLUS_PEER_UNITIDS.includes(unitid)`, `community_2plus2` for `catalog_tier === "community_college"`, and `core_top_100` for all other 4-year institutions).
- Expand `scripts/curated-unitids.ts` from 51 → **100** unique UNITIDs adding the 4 missing Ivies (`186131`, `130794`, `217156`, `182670`), Alabama cluster (`100751`, `100858`, `100663`), and 42 Urban-Institute-verified Wave-2 institutions matching Spec Section 6.1 quotas (`+2` Ivy+, `+24` flagship/merit publics, `+9` private research/STEM hubs, `+7` 2+2 community colleges). Verify each Wave-2 `unitid` against Urban Institute IPEDS API before saving so zero mis-keyed IDs enter the list. Export `CURATED_V2_1_UNITIDS` and alias `CURATED_MVP_UNITIDS = CURATED_V2_1_UNITIDS`.
- Create `scripts/backfill-catalog-tiers.ts` updating `institutions.catalog_tier`, `is_ivy_league`, `catalog_wave` (`1` for original 51, `2` for new 49), and `featured_priority`; add `"backfill:catalog-tiers": "bun run scripts/backfill-catalog-tiers.ts"` to `package.json`.

- [ ] **Step 4: Run unit tests and execute deterministic Wave-2 ETL chain against Supabase**

Run: `bun test tests/catalog-expansion.test.ts`
Expected: PASS.
Then run the deterministic ETL sequence against `DATABASE_URL` (`sync:ipeds`, `sync:scorecard`, `sync:v2-enrichment`, `sync:geo-col`, `sync:cds-h6`, `sync:open-doors`, `backfill:catalog-tiers`, `compute:grades`, `compute:grades-v2`, `compute:grades-v3`, `seed:guides`) and verify `SELECT COUNT(*) FROM v_institutions_v3` returns `100` (with 8 `is_ivy_league = true` rows and 10 `catalog_tier = 'community_college'` rows).

- [ ] **Step 5: Commit**

```powershell
git add src/lib/catalog-tiers.ts scripts/curated-unitids.ts scripts/backfill-catalog-tiers.ts package.json tests/catalog-expansion.test.ts
git commit -m "feat(catalog): expand curated catalog to 100 schools with 3-shelf classification"
```

---

### Task 4: Unified Mirante Grade, Pell-Free F-1 Net Cost & `v_institutions_v3` Compact Catalog API

**Files:**
- Modify: `src/lib/grading-v3.ts`
- Modify: `src/lib/matching.ts`
- Modify: `src/lib/matching-server.ts`
- Modify: `src/lib/catalog.ts`
- Modify: `src/pages/api/catalog.json.ts`
- Test: `tests/f1-cost-and-unified-grade.test.ts`

**Interfaces:**
- Consumes: `TwoTierGradingResult`, `computeTwoTierGrades` (`src/lib/grading-v3.ts`), `CatalogTier`, `CatalogShelf`, `classifyCatalogShelf` (`src/lib/catalog-tiers.ts`), `v_institutions_v3` columns from Task 2.
- Produces:
  - `export interface UnifiedMiranteGradeResult { unified_mirante_score: number; unified_mirante_grade: string; floor_gated: boolean; editorial_firewall_partner_bonus: 0 }` and `export function computeUnifiedMiranteGrade(twoTier: TwoTierGradingResult): UnifiedMiranteGradeResult` in `src/lib/grading-v3.ts`
  - Extended `MatchCandidate` in `src/lib/matching.ts` with optional `v_institutions_v3` fields (`estimated_annual_living_usd?: number | null`, `avg_intl_aid_award_usd?: number | null`, `pct_intl_ug_awarded?: number | null`, `cds_verification_status?: "cds_verified" | "official_site_verified" | "federal_estimate" | null`, `merit_aid_available_intl?: boolean | null`, `catalog_tier?: CatalogTier`, `is_ivy_league?: boolean`, `us_objective_score?: number | null`, `br_access_score?: number | null`, `stem_awards_share_pct?: number | null`)
  - `export interface TranscriptSubject { label: string; gradeBrazil: number; weight?: number }` and `export function convertTranscriptToBrazilGpa(subjects: TranscriptSubject[]): number` in `src/lib/matching.ts`
  - `export interface F1BudgetInput { out_of_state_tuition_usd: number | null; estimated_annual_living_usd?: number | null; room_and_board_usd?: number | null; books_supplies_usd?: number | null; effective_f1_net_annual_usd?: number | null; intl_aid_estimates_usd?: IntlAidEstimatesUsd | null; intl_scholarships_available?: boolean; avg_intl_aid_award_usd?: number | null; pct_intl_ug_awarded?: number | null; cds_verification_status?: "cds_verified" | "official_site_verified" | "federal_estimate" | null; merit_aid_available_intl?: boolean | null; fxRate: number }` and `export interface F1BudgetSummary { annualNetUsd: number | null; annualNetBrl: number | null; monthlyNetBrl: number | null; i20LiquidProofUsd: number | null; i20LiquidProofBrl: number | null; fxStress15MonthlyBrl: number | null; spPrivateAnchorMonthlyBrl: { min: 4500; max: 12000 }; livingCostSource: "hud_bea" | "ipeds_room_board" | "unavailable" }` and `export function buildF1BudgetSummary(input: F1BudgetInput): F1BudgetSummary` in `src/lib/matching.ts`
  - Extended `CatalogInstitution` & `CatalogFilterInput` (`shelf?: CatalogShelf`, `includeIvy?: boolean`) in `src/lib/catalog.ts` + `loadCompactCatalog()` querying `v_institutions_v3` in `src/pages/api/catalog.json.ts` (computing `unified_mirante_grade` and `effective_f1_net_annual_usd` in TypeScript inside `toCatalogInstitution()` from selected `v_institutions_v3` columns).

- [ ] **Step 1: Write the failing unified grade, Pell-free F-1 cost & `v3` catalog test (pins Review Focus #1)**

```ts
import { describe, expect, test } from "bun:test";
import { computeTwoTierGrades, computeUnifiedMiranteGrade } from "../src/lib/grading-v3";
import {
  buildF1BudgetSummary,
  convertTranscriptToBrazilGpa,
  resolveEstimatedNetUsd,
  type MatchCandidate,
} from "../src/lib/matching";
import { filterCatalogInMemory, toCatalogInstitution } from "../src/lib/catalog";

describe("Unified Mirante Grade, Pell-free F-1 net cost, and v3 catalog projection (Review Focus #1)", () => {
  test("computeUnifiedMiranteGrade enforces floor gate and 0.00 editorial firewall partner delta", () => {
    const baseInput = {
      unitid: 200800,
      inst_control: 1,
      acceptance_rate: 71,
      sat_75th_total: 1230,
      act_75th_composite: 26,
      student_faculty_ratio: 16,
      retention_rate: 73,
      graduation_rate_150: 53,
      median_earnings_10yr_usd: 51221,
      out_of_state_tuition_usd: 17239,
      estimated_annual_living_usd: 12400,
      cds_verification_status: "official_site_verified" as const,
      cds_avg_intl_aid_award_usd: 7500,
      cds_pct_intl_ug_awarded: 65,
      duolingo_accepted: true,
    };
    const nonPartner = computeUnifiedMiranteGrade(
      computeTwoTierGrades({ ...baseInput, is_verified_partner: false, partner_tier: "none" })
    );
    const partner = computeUnifiedMiranteGrade(
      computeTwoTierGrades({ ...baseInput, is_verified_partner: true, partner_tier: "premier" })
    );
    expect(partner).toEqual(nonPartner);
    expect(partner.editorial_firewall_partner_bonus).toBe(0);

    // Floor gate triggers when us < 60 or br < 55: 0.5*98 + 0.5*54 = 76.0 -> capped at 74.9 (max "B-" per scoreToLetterGrade)
    const gated = computeUnifiedMiranteGrade({
      ...computeTwoTierGrades(baseInput),
      us_objective_score: 98,
      br_access_score: 54,
    });
    expect(gated.floor_gated).toBe(true);
    expect(gated.unified_mirante_score).toBe(74.9);
    expect(gated.unified_mirante_grade).toBe("B-");
  });

  test("resolveEstimatedNetUsd NEVER uses domestic avg_net_price_usd and buildF1BudgetSummary applies verified CDS aid & null HUD CoL fallback", () => {
    const cand: MatchCandidate = {
      unitid: 134130,
      slug: "uf",
      inst_name: "University of Florida",
      state_abbr: "FL",
      acceptance_rate: 23,
      recommended_gpa_us: 3.6,
      avg_net_price_usd: 11500, // domestic Pell-subsidized trap — MUST BE IGNORED
      out_of_state_tuition_usd: 28658,
      room_and_board_usd: 11600,
      books_supplies_usd: 1200,
      duolingo_accepted: true,
      english_waiver_available: false,
      intl_scholarships_available: false,
      overall_grade: "A",
    };
    expect(resolveEstimatedNetUsd(cand)).toBe(41458);

    const summary = buildF1BudgetSummary({
      out_of_state_tuition_usd: 28658,
      estimated_annual_living_usd: null,
      room_and_board_usd: 11600,
      books_supplies_usd: 1200,
      fxRate: 5.8,
    });
    expect(summary.livingCostSource).toBe("ipeds_room_board");
    expect(summary.annualNetUsd).toBe(41458);
    expect(summary.monthlyNetBrl).toBe(Math.round((41458 * 5.8) / 12));
    expect(summary.fxStress15MonthlyBrl).toBe(Math.round((41458 * 5.8 * 1.15) / 12));
    expect(summary.i20LiquidProofUsd).toBe(41458);

    const cdsVerified = buildF1BudgetSummary({
      out_of_state_tuition_usd: 17239,
      estimated_annual_living_usd: 12400,
      avg_intl_aid_award_usd: 7500,
      pct_intl_ug_awarded: 65,
      cds_verification_status: "official_site_verified",
      fxRate: 5.8,
    });
    // expectedAid = Math.round(7500 * Math.min(1, 0.65 * 1.15)) = 5606 -> 17239 + 12400 - 5606 = 24033
    expect(cdsVerified.livingCostSource).toBe("hud_bea");
    expect(cdsVerified.annualNetUsd).toBe(24033);
  });

  test("convertTranscriptToBrazilGpa computes weighted average and rejects invalid grades", () => {
    expect(
      convertTranscriptToBrazilGpa([
        { label: "Matemática", gradeBrazil: 9.0, weight: 2 },
        { label: "Português", gradeBrazil: 7.5, weight: 1 },
      ])
    ).toBe(8.5);
    expect(() => convertTranscriptToBrazilGpa([])).toThrow();
  });

  test("filterCatalogInMemory filters cleanly by 3-shelf catalog_shelf and computes unified_mirante_grade in TypeScript", () => {
    const ivy = toCatalogInstitution({
      unitid: 186131,
      slug: "princeton",
      inst_name: "Princeton University",
      city: "Princeton",
      state_abbr: "NJ",
      inst_control: 2,
      catalog_tier: "ivy_league",
      is_ivy_league: true,
      us_objective_score: 96,
      us_objective_grade: "A+",
      br_access_score: 76,
      br_access_grade: "B",
    });
    const core = toCatalogInstitution({
      unitid: 100751,
      slug: "alabama",
      inst_name: "The University of Alabama",
      city: "Tuscaloosa",
      state_abbr: "AL",
      inst_control: 1,
      catalog_tier: "flagship_public",
      is_ivy_league: false,
      us_objective_score: 82,
      us_objective_grade: "B+",
      br_access_score: 86,
      br_access_grade: "A-",
    });
    expect(ivy.unified_mirante_grade).toBe("A-");
    expect(core.unified_mirante_grade).toBe("A-");
    expect(filterCatalogInMemory([ivy, core], { shelf: "ivy_plus" }).hits.map((h) => h.unitid)).toEqual([186131]);
    expect(filterCatalogInMemory([ivy, core], { shelf: "core_top_100" }).hits.map((h) => h.unitid)).toEqual([100751]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/f1-cost-and-unified-grade.test.ts`
Expected: FAIL because `computeUnifiedMiranteGrade`, `buildF1BudgetSummary`, and `convertTranscriptToBrazilGpa` do not exist and `resolveEstimatedNetUsd` still returns `avg_net_price_usd`.

- [ ] **Step 3: Implement unified grade, Pell-free F-1 cost math, transcript GPA Mode B, and `v_institutions_v3` catalog projection**

- In `src/lib/grading-v3.ts`, add `computeUnifiedMiranteGrade(twoTier: TwoTierGradingResult): UnifiedMiranteGradeResult` implementing Spec Section 6.3 (`0.5 * us_objective_score + 0.5 * br_access_score`, floor-gated to `Math.min(raw, 74.9)` when `us_objective_score < 60 || br_access_score < 55` so the cap maps to `"B-"` under `scoreToLetterGrade`, `editorial_firewall_partner_bonus: 0`).
- In `src/lib/matching.ts`, extend `MatchCandidate` with the optional `v_institutions_v3` fields above, remove lines 167–170 (`avg_net_price_usd` domestic Pell fallback) from `resolveEstimatedNetUsd()`, and compute F-1 net cost prioritizing: (1) explicit `effective_f1_net_annual_usd`, (2) verified CDS H6 / official international aid (`Math.max(6000, tuition + livingCost - Math.round(avgAward * Math.min(1, pctAwarded * 1.15)))` matching `src/lib/grading-v3.ts:224-238`), (3) `intl_aid_estimates_usd.avg_grant`, (4) F-1 sticker (using `estimated_annual_living_usd` before `room_and_board_usd + books_supplies_usd`) minus conservative 15% tuition offset when `intl_scholarships_available`. Add `buildF1BudgetSummary()` (using the exact `v_institutions_v3` column names `avg_intl_aid_award_usd`, `pct_intl_ug_awarded`, `cds_verification_status`, `merit_aid_available_intl`) and `convertTranscriptToBrazilGpa()`. Update `src/lib/matching-server.ts` to query `v_institutions_v3` selecting those `v3` columns.
- In `src/lib/catalog.ts` and `src/pages/api/catalog.json.ts`, switch `loadCompactCatalog()` to select existing `v_institutions_v3` columns (`catalog_tier`, `is_ivy_league`, `us_objective_score`, `us_objective_grade`, `br_access_score`, `br_access_grade`, `estimated_annual_living_usd`, `avg_intl_aid_award_usd`, `pct_intl_ug_awarded`, `cds_verification_status`, `merit_aid_available_intl`, `stem_awards_share_pct`, `brasa_chapter_active`) and compute `catalog_shelf`, `unified_mirante_grade`, and `effective_f1_net_annual_usd` in TypeScript inside `toCatalogInstitution()` (never querying non-existent SQL columns), plus add `shelf` + `includeIvy` filtering in `filterCatalogInMemory()`.

- [ ] **Step 4: Run tests to verify pass**

Run: `bun test tests/f1-cost-and-unified-grade.test.ts tests/matching-and-lead.test.ts tests/catalog-and-cache.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/lib/grading-v3.ts src/lib/matching.ts src/lib/matching-server.ts src/lib/catalog.ts src/pages/api/catalog.json.ts tests/f1-cost-and-unified-grade.test.ts
git commit -m "feat(rating): add unified floor-gated Mirante grade, Pell-free F-1 cost math, and v3 catalog API"
```

---

## Subsystem 2 — Editorial Atelier UX, Dual-Lens Profile & 3-Stage Diagnostic Wizard

### Task 5: Editorial Atelier Tokens, `MiranteStudentContext` Store & Dual-Lens Switcher

**Files:**
- Modify: `src/styles/tokens.css`
- Modify: `src/styles/global.css`
- Create: `src/lib/student-context.ts`
- Create: `src/components/ui/DualLensToggle.tsx`
- Test: `tests/student-context.test.ts`

**Interfaces:**
- Consumes: `@fontsource-variable/geist`, `gsap/Flip` (using safe ESM/CJS guard pattern verified in `tests/ui-consistency.test.ts:72-77`).
- Produces:
  - Editorial Atelier CSS custom properties (`--bg-canvas: #F7F5F0`, `--bg-surface: #FFFFFF`, `--ink-navy: #0B1F3A`, `--accent-gold: #B8860B`, `--border-hairline: #E2DDD3`) in `src/styles/tokens.css`
  - `export type AudienceLens = "student" | "parent"` in `src/lib/student-context.ts`
  - `export interface MiranteStudentContext { lens: AudienceLens; diagnosticProfileId: string | null; targetDegree: "undergrad" | "grad" | "english"; gpaBrazil: number | null; gpaUs: number | null; gpaMode: "quick" | "transcript"; annualBudgetBrl: number | null; englishLevel: "beginner" | "intermediate" | "advanced" | "fluent" | null; englishTestType: "DET" | "TOEFL" | "IELTS" | "none" | null; englishScore: number | null; desiredMajorLabel: string | null; wantsStemOpt: boolean; includeIvyLeague: boolean; currentPageUnitid: number | null; currentPageSlug: string | null; matchedUnitids: { safety: number[]; target: number[]; reach: number[] } }`
  - `export const STUDENT_CONTEXT_STORAGE_KEY = "mirante:student_context:v2_1"`
  - `export const STUDENT_CONTEXT_EVENT = "mirante:context-change"`
  - `export function readStudentContext(storage?: Pick<Storage, "getItem">): MiranteStudentContext`
  - `export function writeStudentContext(patch: Partial<MiranteStudentContext>, storage?: Pick<Storage, "getItem" | "setItem">): MiranteStudentContext`
  - `export function subscribeStudentContext(listener: (ctx: MiranteStudentContext) => void): () => void`
  - `export function DualLensToggle(props: { initialLens?: AudienceLens; onChange?: (lens: AudienceLens) => void }): JSX.Element` in `src/components/ui/DualLensToggle.tsx`

- [ ] **Step 1: Write the failing Editorial Atelier & `MiranteStudentContext` test**

```ts
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  readStudentContext,
  STUDENT_CONTEXT_STORAGE_KEY,
  writeStudentContext,
} from "../src/lib/student-context";

describe("Editorial Atelier tokens and MiranteStudentContext store", () => {
  test("tokens.css defines warm Editorial Atelier palette and forbids dark-mode theme overrides", () => {
    const tokens = readFileSync("src/styles/tokens.css", "utf-8");
    expect(tokens).toContain("#F7F5F0");
    expect(tokens).toContain("#0B1F3A");
    expect(tokens).not.toContain("obsidian-observatory");
  });

  test("readStudentContext and writeStudentContext merge patches safely and sanitize corrupt JSON", () => {
    const bag = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => bag.get(k) ?? null,
      setItem: (k: string, v: string) => void bag.set(k, v),
    };

    const initial = readStudentContext(mockStorage);
    expect(initial.lens).toBe("student");
    expect(initial.includeIvyLeague).toBe(false);

    const updated = writeStudentContext(
      { lens: "parent", gpaBrazil: 8.5, annualBudgetBrl: 180000 },
      mockStorage
    );
    expect(updated.lens).toBe("parent");
    expect(updated.gpaBrazil).toBe(8.5);
    expect(readStudentContext(mockStorage).annualBudgetBrl).toBe(180000);

    bag.set(STUDENT_CONTEXT_STORAGE_KEY, "{corrupt-json");
    expect(readStudentContext(mockStorage).lens).toBe("student");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/student-context.test.ts`
Expected: FAIL because `src/lib/student-context.ts` does not exist and `tokens.css` does not define `#F7F5F0` / `#0B1F3A`.

- [ ] **Step 3: Update Editorial Atelier tokens and implement `MiranteStudentContext` + `DualLensToggle`**

- Update `src/styles/tokens.css` and `src/styles/global.css` to Editorial Atelier warm light tokens (`#F7F5F0`, `#FFFFFF`, `#0B1F3A`, `#B8860B`, `#E2DDD3`, `Fraunces` + `Geist` + `JetBrains Mono`), keeping `@media (max-width: 1399px)` mobile drawer contract required by `tests/ui-consistency.test.ts:64`.
- Implement `src/lib/student-context.ts` with safe JSON parsing, `sessionStorage` persistence, SSR-safe fallback when `window` is undefined, and `CustomEvent(STUDENT_CONTEXT_EVENT)` dispatch.
- Implement `src/components/ui/DualLensToggle.tsx` rendering accessible `role="tablist"` buttons (`Sou Estudante` | `Sou Pai / Mãe`) that call `writeStudentContext({ lens })` and animate state indicator using safe GSAP Flip resolution with `prefers-reduced-motion` guard.

- [ ] **Step 4: Run tests to verify pass**

Run: `bun test tests/student-context.test.ts tests/ui-consistency.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/styles/tokens.css src/styles/global.css src/lib/student-context.ts src/components/ui/DualLensToggle.tsx tests/student-context.test.ts
git commit -m "feat(ux): add Editorial Atelier tokens, MiranteStudentContext store, and DualLensToggle"
```

---

### Task 6: Single-Query 3-Layer University Profile (`/universidade/[slug]`) & 3-Shelf Directory/Comparator

**Files:**
- Modify: `src/lib/institution-profile.ts`
- Create: `src/components/profile/ProfileHeroVerdict.astro`
- Create: `src/components/profile/ProfileChapterTabs.tsx`
- Create: `src/components/profile/AuditSourcesDrawer.tsx`
- Modify: `src/components/motion/HeroShowcase.tsx`
- Modify: `src/pages/index.astro`
- Modify: `src/pages/universidade/[slug].astro`
- Modify: `src/pages/universidades/index.astro`
- Modify: `src/pages/comparar/index.astro`
- Modify: `tests/ui-consistency.test.ts`
- Test: `tests/profile-v3-progressive.test.ts`

**Interfaces:**
- Consumes: `computeUnifiedMiranteGrade` (`src/lib/grading-v3.ts`), `buildF1BudgetSummary` (`src/lib/matching.ts`), `classifyCatalogShelf` (`src/lib/catalog-tiers.ts`), `DualLensToggle` (`src/components/ui/DualLensToggle.tsx`), `subscribeStudentContext` (`src/lib/student-context.ts`), `readEnv` (`src/lib/db.ts`).
- Produces:
  - `export interface InstitutionProfileV3 extends InstitutionProfileData` (includes `v3` HUD/BEA, CDS H6, Open Doors, BRASA, `catalog_tier`, `catalog_shelf`, `is_ivy_league`, `us_objective_grade`, `br_access_grade`, `unified_mirante_grade`, `unified_mirante_score`, `stories`, `reviews`)
  - `export async function getInstitutionProfileV3(slug: string, sql?: postgres.Sql): Promise<InstitutionProfileV3 | null>` (single query against `v_institutions_v3` + parallel `institution_majors`, `institution_media_stories`, and approved `institution_brazil_reviews` — zero redundant `v_institutions_v2` call) in `src/lib/institution-profile.ts`
  - Optional `showMiranteGrade?: boolean` prop on `HeroShowcase` (`src/components/motion/HeroShowcase.tsx`, wired in `src/pages/index.astro` from `readEnv("PUBLIC_SHOW_HERO_MIRANTE_GRADE") === "true"`, default `false`, rendering `featuredCard.grade` only when `true`).

- [ ] **Step 1: Write the failing single-query profile & 3-shelf UI contract test**

```ts
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { getInstitutionProfileV3 } from "../src/lib/institution-profile";

describe("Single-query 3-Layer University Profile and 3-Shelf Directory", () => {
  test("getInstitutionProfileV3 executes exactly one v_institutions_v3 lookup (no redundant v_institutions_v2)", async () => {
    const queries: string[] = [];
    const mockSql = (async (strings: TemplateStringsArray) => {
      const q = strings.join("?");
      queries.push(q);
      if (q.includes("FROM v_institutions_v3")) {
        return [
          {
            unitid: 200800,
            slug: "university-of-akron-main-campus",
            inst_name: "University of Akron Main Campus",
            city: "Akron",
            state_abbr: "OH",
            inst_control: 1,
            catalog_tier: "affordable_pathway",
            is_ivy_league: false,
            us_objective_score: 74,
            us_objective_grade: "B-",
            br_access_score: 88,
            br_access_grade: "A",
            out_of_state_tuition_usd: 17239,
            estimated_annual_living_usd: 12400,
          },
        ];
      }
      return [];
    }) as never;

    const profile = await getInstitutionProfileV3("university-of-akron-main-campus", mockSql);
    expect(profile).not.toBeNull();
    expect(profile?.catalog_shelf).toBe("core_top_100");
    expect(profile?.unified_mirante_grade).toBeDefined();
    expect(queries.filter((q) => q.includes("v_institutions_v3")).length).toBe(1);
    expect(queries.some((q) => q.includes("v_institutions_v2"))).toBe(false);
  });

  test("universidade/[slug].astro uses 3-layer components, zero opacity-0 FOUC, hero grade flag, and zero raw IPEDS in AuditSourcesDrawer", () => {
    const page = readFileSync("src/pages/universidade/[slug].astro", "utf-8");
    expect(page).toContain("getInstitutionProfileV3");
    expect(page).toContain("ProfileHeroVerdict");
    expect(page).toContain("ProfileChapterTabs");
    expect(page).toContain("AuditSourcesDrawer");
    expect(page).not.toContain("getInstitutionV3Intelligence");
    expect(page).not.toMatch(/gsap\.from\([^)]*opacity:\s*0/s);
    const drawer = readFileSync("src/components/profile/AuditSourcesDrawer.tsx", "utf-8");
    expect(drawer).not.toContain("IPEDS");
    const hero = readFileSync("src/components/motion/HeroShowcase.tsx", "utf-8");
    expect(hero).toContain("showMiranteGrade");
    const indexPage = readFileSync("src/pages/index.astro", "utf-8");
    expect(indexPage).toContain("PUBLIC_SHOW_HERO_MIRANTE_GRADE");
    const dir = readFileSync("src/pages/universidades/index.astro", "utf-8");
    expect(dir).toContain("ivy_plus");
    expect(dir).toContain("community_2plus2");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/profile-v3-progressive.test.ts`
Expected: FAIL because `getInstitutionProfileV3` and the 3-layer profile components do not exist.

- [ ] **Step 3: Implement single-query `getInstitutionProfileV3`, 3-layer profile components, and 3-shelf directory/comparator tabs**

- Add `getInstitutionProfileV3(slug, sql)` in `src/lib/institution-profile.ts` querying `v_institutions_v3` once by `slug`, then fetching `institution_majors`, `institution_media_stories` (`is_published = TRUE`), and `institution_brazil_reviews` (`moderation_status = 'approved'`) in `Promise.all`, computing `catalog_shelf` and `unified_mirante_grade` via `computeUnifiedMiranteGrade`.
- Build `ProfileHeroVerdict.astro` (Layer 1: 1 unified Mirante Grade, Dual-Lens `[ Sou Estudante | Sou Pai / Mãe ]` switcher, 3 lens-adaptive numbers, 1 primary CTA `/calculadora?unitid=...`, secondary `+ Comparar`, official site link via `/r/[slug]`), `ProfileChapterTabs.tsx` (Layer 2: 4 pinned tabs — `Resumo & Nota`, `Custos & Bolsas para Pais` with single unified F-1 Budget Card + I-20 Thermometer + `+15%` FX stress-test + SP private anchor + 2+2 savings, `Admissão & Visto F-1`, `Comunidade & Carreira`), and `AuditSourcesDrawer.tsx` (Layer 3 collapsed `"Auditoria & Fontes Oficiais"` slide-over using natural Portuguese official source labels such as `"Departamento de Educação dos EUA"`, `"Common Data Set (Seção H6)"`, `"HUD / BEA (Custo de Vida)"`, and `"OpenAlex"` — strictly never emitting the raw `"IPEDS"` acronym so `tests/ui-consistency.test.ts:38` and Anti-Goal #5 stay green).
- Refactor `src/pages/universidade/[slug].astro` to mount the 3 layers and write `{ currentPageUnitid, currentPageSlug }` into `MiranteStudentContext`. Keep `src/components/profile/ReportCardHeader.astro` and `MiranteGradesGrid.astro` present and extend `tests/ui-consistency.test.ts:23-34` to also scan `ProfileHeroVerdict.astro`, `ProfileChapterTabs.tsx`, and `AuditSourcesDrawer.tsx`. Add optional `showMiranteGrade?: boolean` (default `false`) to `src/components/motion/HeroShowcase.tsx` (rendering the unified Mirante Grade badge next to `featuredCard.name` only when `showMiranteGrade === true`) and pass `showMiranteGrade={readEnv("PUBLIC_SHOW_HERO_MIRANTE_GRADE") === "true"}` from `src/pages/index.astro`.
- Add 3-Shelf tabs (`Ivy & Ivy+`, `Top 100 Universidades`, `Rota 2+2`) to `src/pages/universidades/index.astro` and `src/pages/comparar/index.astro` (preserving `tests/ui-consistency.test.ts` comparator sticky/flex assertions).

- [ ] **Step 4: Run profile, comparator & UI tests**

Run: `bun test tests/profile-v3-progressive.test.ts tests/institution-profile.test.ts tests/comparator.test.ts tests/ui-consistency.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/lib/institution-profile.ts src/components/profile/ProfileHeroVerdict.astro src/components/profile/ProfileChapterTabs.tsx src/components/profile/AuditSourcesDrawer.tsx src/components/motion/HeroShowcase.tsx src/pages/index.astro src/pages/universidade/[slug].astro src/pages/universidades/index.astro src/pages/comparar/index.astro tests/ui-consistency.test.ts tests/profile-v3-progressive.test.ts
git commit -m "feat(profile): ship single-query 3-layer Editorial Family Dossier and 3-shelf directory"
```

---

### Task 7: Modular 3-Stage Diagnostic Wizard & Anonymous Profile Persistence (`POST /api/diagnostic-profile`)

**Files:**
- Create: `src/pages/api/diagnostic-profile.ts`
- Create: `src/components/wizard/Stage1Academic.tsx`
- Create: `src/components/wizard/Stage2BudgetEnglish.tsx`
- Create: `src/components/wizard/Stage3ReciprocityResults.tsx`
- Create: `src/components/wizard/DiagnosticWizard.tsx`
- Modify: `src/components/calculator/MatchWizard.astro`
- Modify: `src/pages/index.astro`
- Modify: `tests/matching-and-lead.test.ts`
- Test: `tests/diagnostic-wizard.test.ts`

**Interfaces:**
- Consumes: `computeUniversityMatches`, `convertBrazilGpaToUs`, `convertTranscriptToBrazilGpa`, `buildF1BudgetSummary` (`src/lib/matching.ts`), `loadMatchCandidates` (`src/lib/matching-server.ts`), `writeStudentContext` (`src/lib/student-context.ts`), `student_diagnostic_profiles` table from Task 2.
- Produces:
  - `export const diagnosticProfileSchema` (Zod schema) in `src/pages/api/diagnostic-profile.ts`
  - `export async function handleDiagnosticProfilePost(request: Request, deps?: DiagnosticRouteDeps): Promise<Response>` returning `201` with `{ ok: true, profileId, mode, gpaUs, fxRate, previewMatches: UniversityMatchResult[] /* max 4 */, totalMatchCount, show2Plus2Suggestion: boolean, i20Summary }`
  - Modular React islands under `src/components/wizard/` mounted via thin `src/components/calculator/MatchWizard.astro` (eliminating the 1,655-line monolith while keeping `Pell Grant` disclaimer, `id="wizard-gpa-input"` `step="0.01"`, empty-GPA guard, and zero `innerHTML`).

- [ ] **Step 1: Write the failing diagnostic profile API & 3-stage wizard contract test**

```ts
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { handleDiagnosticProfilePost } from "../src/pages/api/diagnostic-profile";

describe("POST /api/diagnostic-profile and 3-Stage Diagnostic Wizard", () => {
  test("persists anonymous profile and returns reciprocity preview capped at 4 schools plus 2+2 trigger", async () => {
    let savedBudget: number | null = null;
    const req = new Request("http://localhost/api/diagnostic-profile", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: "mirante_vid=vis-123" },
      body: JSON.stringify({
        target_degree: "undergrad",
        gpa_mode: "quick",
        gpa_brazil: 8.5,
        english_level: "intermediate",
        english_test_type: "DET",
        english_score: 110,
        annual_budget_brl: 130000,
        wants_stem_opt: true,
        include_ivy_league: false,
      }),
    });

    const res = await handleDiagnosticProfilePost(req, {
      getFxRate: async () => ({ rate: 5.8, fetchedAt: new Date(), source: "fallback" }),
      loadCandidates: async () =>
        Array.from({ length: 8 }, (_, i) => ({
          unitid: 100 + i,
          slug: `school-${i}`,
          inst_name: `School ${i}`,
          state_abbr: "FL",
          acceptance_rate: 70,
          recommended_gpa_us: 3.0,
          est_net_usd: 22000 + i * 2000,
          duolingo_accepted: true,
          english_waiver_available: false,
          overall_grade: "B+",
          numeric_score: 80 - i,
        })),
      insertProfile: async (rec) => {
        savedBudget = rec.annual_budget_brl;
        return { id: "diag-uuid-1" };
      },
    });

    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.profileId).toBe("diag-uuid-1");
    expect(body.previewMatches.length).toBe(4);
    expect(body.totalMatchCount).toBe(8);
    expect(body.show2Plus2Suggestion).toBe(true);
    expect(savedBudget).toBe(130000);
  });

  test("Stage3ReciprocityResults enforces unchecked-by-default LGPD checkbox and zero innerHTML", () => {
    const s3 = readFileSync("src/components/wizard/Stage3ReciprocityResults.tsx", "utf-8");
    expect(s3).toContain("lgpdConsent");
    expect(s3).toContain("useState(false)");
    expect(s3).toContain("whatsapp_parent_share");
    expect(s3).not.toContain("innerHTML");
    const wrapper = readFileSync("src/components/calculator/MatchWizard.astro", "utf-8");
    expect(wrapper.split("\n").length).toBeLessThan(200);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/diagnostic-wizard.test.ts`
Expected: FAIL because `src/pages/api/diagnostic-profile.ts` and `src/components/wizard/*` do not exist.

- [ ] **Step 3: Implement `/api/diagnostic-profile`, modular 3-Stage Wizard islands, and thin `MatchWizard.astro` shell**

- Create `src/pages/api/diagnostic-profile.ts` validating inputs via Zod (supporting both `gpa_mode: "quick"` with `gpa_brazil` and `gpa_mode: "transcript"` computing `convertTranscriptToBrazilGpa(transcript_subjects)`; when `target_degree` is `"grad"` or `"english"`, bypass GPA requirement and return `201` with `mode: "advisor_routing"`, `previewMatches: []`, `totalMatchCount: 0`, `show2Plus2Suggestion: false`), filtering out `ivy_plus` schools when `include_ivy_league === false`, running `computeUniversityMatches`, persisting `student_diagnostic_profiles` with `safety_unitids`/`target_unitids`/`reach_unitids`, and returning `previewMatches` (Top 4) + `show2Plus2Suggestion: annual_budget_brl < 150000`.
- Build `Stage1Academic.tsx` (degree selector, Quick GPA `0–10` with `id="wizard-gpa-input"` `step="0.01"` + optional Mode B *Histórico Escolar* subject table, STEM OPT preference), `Stage2BudgetEnglish.tsx` (annual/monthly BRL slider with Top SP private anchor `R$ 4.500–R$ 12.000/mês`, English level + optional DET/TOEFL/IELTS score, `include_ivy_league` opt-in toggle default `false`), `Stage3ReciprocityResults.tsx` (instant Top 3–4 cards, I-20 liquid bank proof thermometer, `+15%` FX stress-test, 36-mo STEM OPT ROI, 2+2 transfer banner when triggered, unchecked-by-default LGPD consent form submitting to `POST /api/lead` with `diagnostic_profile_id`, post-unlock full 15–20 list + printable view + 1-tap WhatsApp parent summary), and `DiagnosticWizard.tsx` syncing every step to `MiranteStudentContext`.
- Replace the 1,655-line `src/components/calculator/MatchWizard.astro` monolith with a thin Astro shell (<150 lines) mounting `<DiagnosticWizard client:visible />` and update `src/pages/index.astro` so it stops serializing the full 100-school catalog inline into HTML (fetch `/api/catalog.json` on demand instead). Update `tests/matching-and-lead.test.ts:434-447` to inspect `src/components/wizard/Stage1Academic.tsx` and `src/components/wizard/Stage3ReciprocityResults.tsx` for zero `innerHTML`, zero `partner_affiliate_url`, `Pell Grant` disclaimer, `id="wizard-gpa-input"` with `step="0.01"`, and replace line 445 (`raw === "" || !gpaInput.checkValidity()`) with the controlled React empty/out-of-range GPA guard (`gpaInputRaw.trim() === "" || !Number.isFinite(parsedGpa)`).

- [ ] **Step 4: Run wizard & matching tests**

Run: `bun test tests/diagnostic-wizard.test.ts tests/matching-and-lead.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/pages/api/diagnostic-profile.ts src/components/wizard/ src/components/calculator/MatchWizard.astro src/pages/index.astro tests/diagnostic-wizard.test.ts tests/matching-and-lead.test.ts
git commit -m "feat(wizard): replace MatchWizard monolith with modular 3-Stage Diagnostic Wizard and reciprocity preview"
```

---

## Subsystem 3 — Unified AI Concierge ("Irmão Mais Velho")

### Task 8: Chat Cost Gate (Tier 0/1), Bilingual Detector, Rate Limiter, Top-K `v_institutions_v3` Retrieval & Session Store

**Files:**
- Create: `src/lib/chat/locale.ts`
- Create: `src/lib/chat/rate-limit.ts`
- Create: `src/lib/chat/intent-router.ts`
- Create: `src/lib/chat/retrieval.ts`
- Create: `src/lib/chat/session-store.ts`
- Test: `tests/chat-core.test.ts`

**Interfaces:**
- Consumes: `chat_sessions` & `chat_messages` (Task 2), `v_institutions_v3` (Task 2), `MiranteStudentContext` (Task 5). Reference port source: `chatbot/src/services/router.ts` & `chatbot/src/middleware/rateLimit.ts`.
- Produces:
  - `export type ChatLocale = "pt-BR" | "en-US"` and `export function detectLocale(text: string, fallback?: ChatLocale): ChatLocale` in `src/lib/chat/locale.ts`
  - `export const CHAT_RATE_LIMIT_PER_MIN = 15` and `export function checkChatRateLimit(request: Request, maxPerMinute?: number, nowMs?: number): { allowed: boolean; remaining: number; resetAfterSec: number }` in `src/lib/chat/rate-limit.ts`
  - `export const CHAT_MAX_USER_MESSAGES = 30` and `export function evaluateTier0AndTier1(input: { message: string; payload?: string; locale: ChatLocale; messageCount: number }): { handled: boolean; tier: "quota_blocked" | "tier0_deterministic" | "tier1_greeting" | "tier2_llm"; reply?: string; suggestedQuery?: string; triggerHandoff?: boolean }` in `src/lib/chat/intent-router.ts`
  - `export interface GroundedInstitutionRow` and `export async function retrieveTopKInstitutions(input: { query: string; context?: Partial<MiranteStudentContext>; limit?: number }, sql?: postgres.Sql): Promise<GroundedInstitutionRow[]>` (parameterized SQL over `v_institutions_v3` using `pg_trgm` `similarity()` + budget/shelf filters, default `limit = 8`) in `src/lib/chat/retrieval.ts`
  - `export async function getOrCreateChatSession(input: { sessionKey: string; visitorId?: string | null; diagnosticProfileId?: string | null; locale: ChatLocale }, sql?: postgres.Sql): Promise<ChatSessionRecord>`, `export async function appendChatMessage(input: AppendChatMessageInput, sql?: postgres.Sql): Promise<void>`, `export async function updateSessionSummary(sessionId: string, summaryPt: string, leadId?: string | null, sql?: postgres.Sql): Promise<void>` in `src/lib/chat/session-store.ts`

- [ ] **Step 1: Write the failing chat gate, locale, rate-limit & Top-K retrieval test (pins Review Focus #3 part A)**

```ts
import { describe, expect, test } from "bun:test";
import { detectLocale } from "../src/lib/chat/locale";
import { checkChatRateLimit, resetChatRateLimitBuckets } from "../src/lib/chat/rate-limit";
import { CHAT_MAX_USER_MESSAGES, evaluateTier0AndTier1 } from "../src/lib/chat/intent-router";
import { retrieveTopKInstitutions } from "../src/lib/chat/retrieval";

describe("AI Concierge cost gate, bilingual detection, rate limit, and Top-K SQL retrieval (Review Focus #3A)", () => {
  test("detectLocale switches automatically between pt-BR and en-US without a manual toggle", () => {
    expect(detectLocale("Quais universidades na Flórida aceitam Duolingo?")).toBe("pt-BR");
    expect(detectLocale("What are the most affordable STEM universities in Alabama?")).toBe("en-US");
    expect(detectLocale("Please answer in English")).toBe("en-US");
  });

  test("checkChatRateLimit enforces 15 req/min sliding window per IP", () => {
    resetChatRateLimitBuckets();
    const req = new Request("http://localhost/api/chat-stream", {
      headers: { "CF-Connecting-IP": "203.0.113.10" },
    });
    for (let i = 0; i < 15; i++) {
      expect(checkChatRateLimit(req, 15, 1_000_000).allowed).toBe(true);
    }
    const blocked = checkChatRateLimit(req, 15, 1_000_500);
    expect(blocked.allowed).toBe(false);
    expect(blocked.resetAfterSec).toBeGreaterThan(0);
  });

  test("evaluateTier0AndTier1 enforces 30-msg circuit breaker and $0 deterministic quick cards", () => {
    const blocked = evaluateTier0AndTier1({
      message: "Oi",
      locale: "pt-BR",
      messageCount: CHAT_MAX_USER_MESSAGES,
    });
    expect(blocked.handled).toBe(true);
    expect(blocked.tier).toBe("quota_blocked");
    expect(blocked.triggerHandoff).toBe(true);

    const tier0 = evaluateTier0AndTier1({
      message: "",
      payload: "INTENT_2PLUS2",
      locale: "pt-BR",
      messageCount: 1,
    });
    expect(tier0.handled).toBe(true);
    expect(tier0.tier).toBe("tier0_deterministic");

    const tier1 = evaluateTier0AndTier1({
      message: "Olá, boa tarde!",
      locale: "pt-BR",
      messageCount: 0,
    });
    expect(tier1.handled).toBe(true);
    expect(tier1.tier).toBe("tier1_greeting");
  });

  test("retrieveTopKInstitutions queries v_institutions_v3 with bounded LIMIT <= 8 (never full dump)", async () => {
    let capturedSql = "";
    let capturedValues: unknown[] = [];
    const mockSql = (async (strings: TemplateStringsArray, ...vals: unknown[]) => {
      capturedSql = strings.join("?");
      capturedValues = vals;
      return [];
    }) as never;

    await retrieveTopKInstitutions(
      { query: "Alabama STEM bolsas", context: { annualBudgetBrl: 180000, includeIvyLeague: false }, limit: 8 },
      mockSql
    );
    expect(capturedSql).toContain("FROM v_institutions_v3");
    expect(capturedSql).toContain("LIMIT");
    expect(capturedValues).toContain(8);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/chat-core.test.ts`
Expected: FAIL because `src/lib/chat/*` modules do not exist.

- [ ] **Step 3: Implement `src/lib/chat/{locale,rate-limit,intent-router,retrieval,session-store}.ts`**

- `locale.ts`: Lightweight deterministic heuristic inspecting English stopwords/phrases (`"in english"`, `"what are"`, `"how much"`, `"tuition"`, `"scholarships"`) vs. Portuguese diacritics/tokens (`"bolsa"`, `"faculdade"`, `"quanto"`, `"média"`, `"reais"`), defaulting to `"pt-BR"`.
- `rate-limit.ts`: Port sliding-window IP limiter from `chatbot/src/middleware/rateLimit.ts` reading `CF-Connecting-IP` → `X-Forwarded-For`, exporting `resetChatRateLimitBuckets()` for unit tests.
- `intent-router.ts`: Port hard 30-message circuit breaker + Tier-0 quick-action cards (`INTENT_SCHOLARSHIPS`, `INTENT_COSTS`, `INTENT_2PLUS2`, `INTENT_HUMAN_HANDOFF`) + Tier-1 bilingual greeting triage in both `pt-BR` and `en-US`.
- `retrieval.ts`: Parameterized SQL Top-K (`K = 8` max `12`) against `v_institutions_v3` combining `pg_trgm` similarity on `inst_name`/`city`/`state_abbr`/`top_majors_pt`, current-page `unitid` pinning (`currentPageUnitid`), shelf/budget prioritization, and excluding `is_ivy_league` unless `includeIvyLeague === true` or query explicitly mentions an Ivy name. Hydrate `unified_mirante_grade` and `effective_f1_net_annual_usd` in TypeScript from the returned `v_institutions_v3` columns via `computeUnifiedMiranteGrade` & `buildF1BudgetSummary` (never selecting non-existent SQL columns). Never uses `sql.unsafe`.
- `session-store.ts`: Parameterized CRUD against `chat_sessions` & `chat_messages` (`INSERT ... ON CONFLICT (session_key) DO UPDATE`).

- [ ] **Step 4: Run test to verify pass**

Run: `bun test tests/chat-core.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/lib/chat/locale.ts src/lib/chat/rate-limit.ts src/lib/chat/intent-router.ts src/lib/chat/retrieval.ts src/lib/chat/session-store.ts tests/chat-core.test.ts
git commit -m "feat(chat): port Tier-0/1 gate, IP rate limiter, bilingual detector, Top-K v3 retrieval, and session store"
```

---

### Task 9: Streaming AI Concierge (`/api/chat-stream`), 5 Generative UI Tools & Lazy Right-Side Drawer

**Files:**
- Create: `src/lib/chat/tools.ts`
- Create: `src/lib/chat/llm-client.ts`
- Modify: `src/pages/api/chat-stream.ts`
- Create: `src/components/chat/ConciergeDrawerShell.astro`
- Modify: `src/components/chat/MiranteAssistantChat.tsx`
- Modify: `src/layouts/BaseLayout.astro`
- Test: `tests/chat-stream.test.ts`

**Interfaces:**
- Consumes: `src/lib/chat/{locale,rate-limit,intent-router,retrieval,session-store}.ts` (Task 8), `buildF1BudgetSummary` (Task 4), `getUsdBrlRate` (`src/lib/currency.ts`), `MiranteStudentContext` (Task 5).
- Produces:
  - `export type GenerativeUiToolName = "show_universities" | "compare_universities" | "show_parent_roi_card" | "show_us_map" | "request_human_handoff"` and `export function validateToolEvent(raw: unknown, allowedRows: readonly GroundedInstitutionRow[], fxRate: number): ValidatedToolEvent | null` in `src/lib/chat/tools.ts`
  - `export function buildOlderBrotherSystemPrompt(locale: ChatLocale, groundedRows: readonly GroundedInstitutionRow[], ctx?: Partial<MiranteStudentContext>): string` and `export async function streamConciergeTurn(input: LlmStreamInput): Promise<LlmStreamResult>` (Gemini 2.5 Flash primary → Groq fallback → deterministic SQL fallback) in `src/lib/chat/llm-client.ts`
  - `export async function handleChatStreamPost(request: Request, deps?: ChatStreamDeps): Promise<Response>` in `src/pages/api/chat-stream.ts` (SSE events: `delta`, `tool_event`, `meta`, `done`)
  - Lazy-mounted `ConciergeDrawerShell.astro` (collapsed `<1536px`, zero eager React load, zero manual language toggle, zero `CompareDrawer` overlap) mounted in `BaseLayout.astro`.

- [ ] **Step 1: Write the failing streaming Concierge, tool-grounding & fallback test (pins Review Focus #3 part B)**

```ts
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { validateToolEvent } from "../src/lib/chat/tools";
import { buildOlderBrotherSystemPrompt } from "../src/lib/chat/llm-client";
import { handleChatStreamPost } from "../src/pages/api/chat-stream";
import { resetChatRateLimitBuckets } from "../src/lib/chat/rate-limit";

describe("Unified /api/chat-stream, 5 Generative UI tools, and drawer safety (Review Focus #3B)", () => {
  test("validateToolEvent strips hallucinated unitids not present in retrieved Top-K set", () => {
    const allowed = [
      {
        unitid: 100751,
        slug: "university-of-alabama",
        inst_name: "The University of Alabama",
        city: "Tuscaloosa",
        state_abbr: "AL",
        out_of_state_tuition_usd: 33200,
        estimated_annual_living_usd: 13500,
        acceptance_rate: 76,
        duolingo_accepted: true,
        duolingo_min_score: 110,
        intl_scholarships_available: true,
        unified_mirante_grade: "A-",
      },
    ];
    const valid = validateToolEvent(
      { tool: "show_universities", unitids: [100751, 999999] },
      allowed as never,
      5.8
    );
    expect(valid?.tool).toBe("show_universities");
    expect(valid?.payload.universities.map((u: { unitid: number }) => u.unitid)).toEqual([100751]);
    expect(
      validateToolEvent({ tool: "show_universities", unitids: [999999] }, allowed as never, 5.8)
    ).toBeNull();
  });

  test("Older Brother prompt encodes all 5 Brazilian pivot playbooks and zero hardcoded 51-school copy", () => {
    const prompt = buildOlderBrotherSystemPrompt("pt-BR", []);
    expect(prompt).toContain("Irmão Mais Velho");
    expect(prompt).toContain("2+2");
    expect(prompt).toContain("Duolingo");
    expect(prompt).toContain("3-2-1");
    expect(prompt).not.toContain("51 UNIVERSIDADES");
  });

  test("handleChatStreamPost degrades cleanly to deterministic SQL reply when LLM keys are unset and never reads chatbot/.env", async () => {
    resetChatRateLimitBuckets();
    const src = readFileSync("src/pages/api/chat-stream.ts", "utf-8");
    expect(src).not.toContain("chatbot/.env");
    expect(src).not.toContain("51 UNIVERSIDADES");

    const req = new Request("http://localhost/api/chat-stream", {
      method: "POST",
      headers: { "Content-Type": "application/json", "CF-Connecting-IP": "198.51.100.7" },
      body: JSON.stringify({
        session_key: "sess-test-1",
        messages: [{ role: "user", content: "Qual universidade boa no Alabama com bolsa?" }],
      }),
    });

    const res = await handleChatStreamPost(req, {
      retrieveTopK: async () => [
        {
          unitid: 100751,
          slug: "university-of-alabama",
          inst_name: "The University of Alabama",
          city: "Tuscaloosa",
          state_abbr: "AL",
          out_of_state_tuition_usd: 33200,
          estimated_annual_living_usd: 13500,
          acceptance_rate: 76,
          duolingo_accepted: true,
          duolingo_min_score: 110,
          intl_scholarships_available: true,
          unified_mirante_grade: "A-",
        } as never,
      ],
      getFxRate: async () => ({ rate: 5.8, fetchedAt: new Date(), source: "fallback" }),
      streamLlm: async () => ({
        provider: "deterministic_fallback",
        text: "A University of Alabama oferece fortes bolsas de mérito para brasileiros.",
        toolEvents: [{ tool: "show_universities", unitids: [100751] }],
        promptTokens: 0,
        completionTokens: 0,
      }),
      persistTurn: async () => undefined,
    });

    expect(res.status).toBe(200);
    const sse = await res.text();
    expect(sse).toContain('"type":"delta"');
    expect(sse).toContain('"tool":"show_universities"');
    expect(sse).toContain('"type":"done"');
  });

  test("drawer and chat UI omit dev badges, manual language toggle, and hardcoded FX fallback", () => {
    const chatUi = readFileSync("src/components/chat/MiranteAssistantChat.tsx", "utf-8");
    const shell = readFileSync("src/components/chat/ConciergeDrawerShell.astro", "utf-8");
    expect(chatUi).not.toContain("assistant-ui + Groq");
    expect(chatUi).not.toContain("Streaming + Rich UI");
    expect(chatUi).not.toContain("const FX_FALLBACK");
    expect(chatUi).not.toMatch(/PT\s*\/\s*EN|toggleLanguage/i);
    expect(shell).toContain("1536");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/chat-stream.test.ts`
Expected: FAIL because `src/lib/chat/tools.ts`, `llm-client.ts`, and `ConciergeDrawerShell.astro` do not exist and `chat-stream.ts` still reads `chatbot/.env`.

- [ ] **Step 3: Implement `tools.ts`, `llm-client.ts`, upgraded `/api/chat-stream`, and lazy `ConciergeDrawerShell.astro` + `MiranteAssistantChat.tsx`**

- In `src/lib/chat/tools.ts`, define Zod schemas for all 5 tools (`show_universities`, `compare_universities`, `show_parent_roi_card`, `show_us_map`, `request_human_handoff`) and `validateToolEvent()` hydrating every card strictly from `allowedRows` + `buildF1BudgetSummary()` with live `fxRate` (dropping any unknown `unitid`).
- In `src/lib/chat/llm-client.ts`, implement `buildOlderBrotherSystemPrompt()` encoding the "Irmão Mais Velho" mentor voice and all 5 Brazilian pivot playbooks from Spec Section 8.1, and `streamConciergeTurn()` calling **Gemini 2.5 Flash** (`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse` using `readEnv("GEMINI_API_KEY")`) with Gemini function-calling declarations for the 5 tools, automatically falling back to **Groq** (`readEnv("GROQ_API_KEY")`), then deterministic SQL-grounded fallback if neither key responds.
- Upgrade `src/pages/api/chat-stream.ts` (`handleChatStreamPost`) removing `chatbot/.env` file reads, minting a UUID `session_key` when omitted and emitting it in the opening SSE `meta` event (`{ type: "meta", session_key, locale }`), running `checkChatRateLimit` → `detectLocale` → `getOrCreateChatSession` → `evaluateTier0AndTier1` → `retrieveTopKInstitutions` → `streamConciergeTurn` → `validateToolEvent` → SSE stream → `appendChatMessage` + `updateSessionSummary`.
- Upgrade `src/components/chat/MiranteAssistantChat.tsx` to accept live `fxRate` prop (from `body[data-fx-rate]`), subscribe to `MiranteStudentContext`, strip all dev/framework labels and manual language toggles, and render all 5 Generative UI inline widgets (including inline unchecked-by-default LGPD opt-in form for `request_human_handoff` posting to `/api/lead` with `lead_source: "chat_handoff"` and `chat_session_key`).
- Create `src/components/chat/ConciergeDrawerShell.astro` mounted in `src/layouts/BaseLayout.astro`: collapsed by default `<1536px`, lazy-loading `MiranteAssistantChat` only when the user opens the drawer (`client:idle` / dynamic mount on click — never `client:load`), persisting `session_key` across navigation, and anchoring `CompareDrawer` bottom-left so zero bottom-right collision occurs.

- [ ] **Step 4: Run chat & UI consistency tests**

Run: `bun test tests/chat-stream.test.ts tests/chat-core.test.ts tests/ui-consistency.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/lib/chat/tools.ts src/lib/chat/llm-client.ts src/pages/api/chat-stream.ts src/components/chat/ConciergeDrawerShell.astro src/components/chat/MiranteAssistantChat.tsx src/layouts/BaseLayout.astro tests/chat-stream.test.ts
git commit -m "feat(chat): ship unified Astro SSR Irmao Mais Velho AI Concierge with 5 Generative UI tools"
```

---

## Subsystem 4 — GoHighLevel Outbox Mirror, Admin Lead Detail & Compliance Auditor

### Task 10: Atomic LGPD Lead Capture & `crm_outbox` Enqueue (`/api/lead` + Chat Handoff)

**Files:**
- Modify: `src/lib/matching-schema.ts`
- Create: `src/lib/crm/dossier-builder.ts`
- Modify: `src/pages/api/lead.ts`
- Modify: `tests/matching-and-lead.test.ts`
- Test: `tests/lead-outbox-atomic.test.ts`

**Interfaces:**
- Consumes: `student_leads` & `crm_outbox` (Task 2), `chat_sessions` (Task 8), `computeUniversityMatches` (`src/lib/matching.ts`), `dispatchCrmOutboxBatch` (Task 11, injected/optional lazy hook for `waitUntil`).
- Produces:
  - `export const LGPD_CONSENT_VERSION = "2026-12-v2.1"` and updated `leadPayloadSchema` requiring `lgpd_consent: z.literal(true)` plus optional `lgpd_consent_version`, `diagnostic_profile_id`, `lead_source: z.enum(["calculator", "chat_handoff", "profile_cta"])`, `chat_session_key` in `src/lib/matching-schema.ts`
  - `export interface FamilyDossierPayload` and `export function buildFamilyDossierPayload(input: DossierBuildInput): FamilyDossierPayload` in `src/lib/crm/dossier-builder.ts`
  - `export async function insertStudentLeadWithOutboxTx(record: StudentLeadInsertInput, dossier: FamilyDossierPayload, sql?: postgres.Sql): Promise<{ id: string; created_at: Date | string; outboxId: number }>` in `src/pages/api/lead.ts`

- [ ] **Step 1: Write the failing atomic LGPD lead + `crm_outbox` test (pins Review Focus #2)**

```ts
import { describe, expect, test } from "bun:test";
import { handleLeadPost, insertStudentLeadWithOutboxTx } from "../src/pages/api/lead";
import { buildFamilyDossierPayload } from "../src/lib/crm/dossier-builder";

describe("Atomic LGPD lead capture and crm_outbox enqueue (Review Focus #2)", () => {
  test("POST /api/lead fails closed with 400 when lgpd_consent is false or omitted", async () => {
    let dbTouched = false;
    for (const lgpdVal of [undefined, false]) {
      const req = new Request("http://localhost/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: "Ana Paula",
          whatsapp: "+55 11 99999-8888",
          email: "ana@example.com",
          target_degree: "undergrad",
          gpa_brazil: 8.5,
          lgpd_consent: lgpdVal,
        }),
      });
      const res = await handleLeadPost(req, {
        insertLead: async () => {
          dbTouched = true;
          return { id: "never", created_at: new Date() };
        },
      });
      expect(res.status).toBe(400);
      expect(dbTouched).toBe(false);
    }
  });

  test("insertStudentLeadWithOutboxTx writes student_leads and crm_outbox in one transaction with deterministic idempotency_key, stamped leadId, and espocrm_lead_id = null", async () => {
    let insideTx = false;
    const txCalls: Array<{ q: string; vals: unknown[] }> = [];
    const mockTx = Object.assign(
      async (strings: TemplateStringsArray, ...vals: unknown[]) => {
        expect(insideTx).toBe(true);
        const q = strings.join("?");
        txCalls.push({ q, vals });
        if (q.includes("INSERT INTO student_leads")) {
          return [{ id: "lead-uuid-99", created_at: "2026-12-12T15:00:00Z" }];
        }
        if (q.includes("INSERT INTO crm_outbox")) {
          return [{ id: 501 }];
        }
        return [];
      },
      {
        array: (v: unknown, t?: unknown) => ({ v, t }),
        json: (v: unknown) => v,
      }
    );
    const mockSql = {
      begin: async <T>(fn: (tx: unknown) => Promise<T>) => {
        insideTx = true;
        try {
          return await fn(mockTx);
        } finally {
          insideTx = false;
        }
      },
    };

    const dossier = buildFamilyDossierPayload({
      leadId: "pending",
      fullName: "Lucas Lima",
      email: "lucas@example.com",
      whatsapp: "+55 11 98765-4321",
      targetDegree: "undergrad",
      gpaBrazil: 8.5,
      gpaUs: 3.58,
      annualBudgetBrl: 180000,
      fxRate: 5.8,
      lgpdConsentAt: "2026-12-12T15:00:00Z",
      lgpdConsentVersion: "2026-12-v2.1",
      matches: [],
      utmParams: { utm_source: "youtube" },
    });

    const out = await insertStudentLeadWithOutboxTx(
      {
        full_name: "Lucas Lima",
        whatsapp: "+55 11 98765-4321",
        email: "lucas@example.com",
        gpa_brazil: 8.5,
        gpa_us_converted: 3.58,
        english_level: "intermediate",
        annual_budget_brl: 180000,
        target_degree: "undergrad",
        matched_unitids: [100751],
        utm_params: { utm_source: "youtube" },
        espocrm_lead_id: null,
        lgpd_consent: true,
        lgpd_consent_version: "2026-12-v2.1",
        lead_source: "calculator",
      },
      dossier,
      mockSql as never
    );

    expect(out.id).toBe("lead-uuid-99");
    expect(out.outboxId).toBe(501);
    const leadCall = txCalls.find((c) => c.q.includes("INSERT INTO student_leads"));
    const outboxCall = txCalls.find((c) => c.q.includes("INSERT INTO crm_outbox"));
    expect(leadCall).toBeDefined();
    expect(leadCall?.q).toContain("espocrm_lead_id");
    expect(leadCall?.vals).toContain(null);
    expect(outboxCall).toBeDefined();
    expect(outboxCall?.vals).toContain("ghl:lead_created:lead-uuid-99");
    expect(outboxCall?.vals).toContain("lead-uuid-99");
    const outboxPayload = outboxCall?.vals.find(
      (v): v is Record<string, unknown> => Boolean(v) && typeof v === "object" && "leadId" in (v as object)
    );
    expect(outboxPayload?.leadId).toBe("lead-uuid-99");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/lead-outbox-atomic.test.ts`
Expected: FAIL because `lgpd_consent` is not enforced in `leadPayloadSchema` and `insertStudentLeadWithOutboxTx` / `dossier-builder.ts` do not exist.

- [ ] **Step 3: Implement LGPD validation, `dossier-builder.ts`, and atomic `student_leads` + `crm_outbox` transaction in `/api/lead`**

- Update `src/lib/matching-schema.ts` to require `lgpd_consent: z.literal(true, { errorMap: () => ({ message: "Aceite o termo LGPD para receber seu dossiê." }) })` and accept `lgpd_consent_version`, `diagnostic_profile_id`, `lead_source`, `chat_session_key`.
- Create `src/lib/crm/dossier-builder.ts` producing a clean, PII-complete Family Dossier JSON object (contact, GPA BR/US, English, annual/monthly BRL budget, Safety/Target/Reach school names & UNITIDs, `aiSummaryPt`, UTMs, `visitorId`, `clickedSlugs`, `lgpdConsentAt`, `lgpdConsentVersion`).
- Update `src/pages/api/lead.ts` to add `insertStudentLeadWithOutboxTx()` using `db.begin(async (tx) => ...)` to insert `student_leads` (with `espocrm_lead_id = null`, `lgpd_consent = true`, `lgpd_consent_at = NOW()`), stamp `{ ...dossier, leadId: created.id }`, link `student_diagnostic_profiles.lead_id` and `chat_sessions.lead_id` when provided, and insert `crm_outbox` (`idempotency_key = "ghl:lead_created:" + created.id`, `event_type = "lead.created"`, `aggregate_id = created.id`, `destination = "ghl"`, `status = "pending"`). Keep `LeadRouteDeps.insertLead` honored in `handleLeadPost` when injected by unit tests (defaulting to `insertStudentLeadWithOutboxTx` when omitted) and keep new fields optional on `StudentLeadInsertInput` so existing `insertStudentLeadDb` unit tests (`tests/matching-and-lead.test.ts:373-432`) stay intact. Update `tests/matching-and-lead.test.ts:203-213` (`leadPayloadSchema.safeParse` valid case) and all valid `handleLeadPost` test bodies in `tests/matching-and-lead.test.ts` to pass `lgpd_consent: true`.

- [ ] **Step 4: Run lead & outbox tests**

Run: `bun test tests/lead-outbox-atomic.test.ts tests/matching-and-lead.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/lib/matching-schema.ts src/lib/crm/dossier-builder.ts src/pages/api/lead.ts tests/lead-outbox-atomic.test.ts tests/matching-and-lead.test.ts
git commit -m "feat(crm): enforce explicit LGPD consent and atomic student_leads + crm_outbox transaction"
```

---

### Task 11: GoHighLevel Outbox Dispatcher (`SKIP LOCKED`), Exponential Backoff, Cron & Optional Status Webhook

**Files:**
- Create: `src/lib/crm/ghl-adapter.ts`
- Create: `src/lib/crm/ghl-outbox.ts`
- Create: `src/pages/api/cron/crm-outbox-dispatch.ts`
- Create: `src/pages/api/webhooks/ghl.ts`
- Modify: `src/pages/api/lead.ts` (trigger non-blocking `waitUntil` opportunistic dispatch when available)
- Modify: `vercel.json`
- Test: `tests/ghl-outbox-dispatch.test.ts`

**Interfaces:**
- Consumes: `crm_outbox`, `crm_webhook_deliveries`, `student_leads` (Task 2), `FamilyDossierPayload` (Task 10), `isAdminRequest` (`src/lib/admin-auth.ts`).
- Produces:
  - `export type GhlAdapterMode = "webhook" | "api_v2" | "unconfigured"` and `export function resolveGhlAdapterMode(env?: Record<string, string | undefined>): GhlAdapterMode` and `export async function deliverToGhl(payload: FamilyDossierPayload, env?: Record<string, string | undefined>, fetchImpl?: typeof fetch): Promise<{ ok: boolean; mode: GhlAdapterMode; httpStatus: number | null; externalId: string | null; responseExcerpt: string; durationMs: number }>` in `src/lib/crm/ghl-adapter.ts`
  - `export const OUTBOX_BACKOFF_SECONDS = [60, 300, 900, 3600, 14400] as const`, `export function computeBackoffSeconds(attemptNumber: number): number`, and `export async function dispatchCrmOutboxBatch(opts?: { limit?: number; sql?: postgres.Sql; env?: Record<string, string | undefined>; fetchImpl?: typeof fetch }): Promise<{ mode: GhlAdapterMode; claimed: number; delivered: number; failed: number; deadLettered: number }>` in `src/lib/crm/ghl-outbox.ts`
  - `GET /api/cron/crm-outbox-dispatch` (`handleOutboxCronGet`, `CRON_SECRET` Bearer or admin cookie) and `POST /api/webhooks/ghl` (`handleGhlWebhookPost`, timing-safe `GHL_WEBHOOK_SECRET` verification updating `student_leads.lead_status`).

- [ ] **Step 1: Write the failing outbox concurrency, unconfigured no-op, backoff & dead-letter test (pins Review Focus #4)**

```ts
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolveGhlAdapterMode } from "../src/lib/crm/ghl-adapter";
import { computeBackoffSeconds, dispatchCrmOutboxBatch } from "../src/lib/crm/ghl-outbox";
import { handleOutboxCronGet } from "../src/pages/api/cron/crm-outbox-dispatch";

describe("GoHighLevel crm_outbox dispatcher, SKIP LOCKED, backoff, and cron auth (Review Focus #4)", () => {
  test("computeBackoffSeconds follows 1m -> 5m -> 15m -> 1h -> 4h schedule", () => {
    expect([1, 2, 3, 4, 5, 9].map(computeBackoffSeconds)).toEqual([60, 300, 900, 3600, 14400, 14400]);
  });

  test("dispatchCrmOutboxBatch no-ops safely when GHL env vars are unset", async () => {
    expect(resolveGhlAdapterMode({})).toBe("unconfigured");
    let dbQueried = false;
    const res = await dispatchCrmOutboxBatch({
      env: {},
      sql: (async () => {
        dbQueried = true;
        return [];
      }) as never,
    });
    expect(res).toEqual({ mode: "unconfigured", claimed: 0, delivered: 0, failed: 0, deadLettered: 0 });
    expect(dbQueried).toBe(false);
  });

  test("dispatchCrmOutboxBatch claims with FOR UPDATE SKIP LOCKED, logs delivery, and transitions exhausted row to dead_letter", async () => {
    const queries: string[] = [];
    const mockSql = Object.assign(
      async (strings: TemplateStringsArray) => {
        const q = strings.join("?");
        queries.push(q);
        if (q.includes("FOR UPDATE SKIP LOCKED")) {
          return [
            {
              id: 77,
              aggregate_id: "lead-uuid-77",
              payload: { fullName: "Carlos", email: "c@example.com", whatsapp: "+5511999990000" },
              attempts: 4,
              max_attempts: 5,
            },
          ];
        }
        return [];
      },
      { begin: async <T>(fn: (tx: unknown) => Promise<T>) => fn(mockSql) }
    );

    const summary = await dispatchCrmOutboxBatch({
      env: { GHL_INBOUND_WEBHOOK_URL: "https://services.leadconnectorhq.com/hooks/test" },
      sql: mockSql as never,
      fetchImpl: (async () => new Response("upstream timeout", { status: 502 })) as never,
    });

    expect(summary.claimed).toBe(1);
    expect(summary.deadLettered).toBe(1);
    expect(queries.some((q) => q.includes("FOR UPDATE SKIP LOCKED"))).toBe(true);
    expect(queries.some((q) => q.includes("INSERT INTO crm_webhook_deliveries"))).toBe(true);
    expect(queries.some((q) => q.includes("dead_letter"))).toBe(true);
  });

  test("cron endpoint rejects unauthorized requests with 401 and vercel.json schedules 5-min cron", async () => {
    const res = await handleOutboxCronGet(new Request("http://localhost/api/cron/crm-outbox-dispatch"));
    expect(res.status).toBe(401);
    const vercelCfg = JSON.parse(readFileSync("vercel.json", "utf-8"));
    expect(vercelCfg.crons.some((c: { path: string }) => c.path === "/api/cron/crm-outbox-dispatch")).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/ghl-outbox-dispatch.test.ts`
Expected: FAIL because `src/lib/crm/ghl-adapter.ts`, `ghl-outbox.ts`, and `/api/cron/crm-outbox-dispatch.ts` do not exist.

- [ ] **Step 3: Implement `ghl-adapter.ts`, `ghl-outbox.ts`, cron + webhook routes, `waitUntil` hook, and `vercel.json` crons**

- `src/lib/crm/ghl-adapter.ts`: Auto-detect Mode B (`GHL_API_TOKEN` + `GHL_LOCATION_ID` → `POST https://services.leadconnectorhq.com/contacts/upsert` with `Version: 2021-07-28` + `POST /contacts/{id}/notes` containing formatted Family Dossier & AI summary), Mode A (`GHL_INBOUND_WEBHOOK_URL` → `POST` full JSON dossier), or `"unconfigured"`. Enforce 8s `AbortController` timeout and truncate `responseExcerpt` to 500 chars.
- `src/lib/crm/ghl-outbox.ts`: Claim up to `limit` (default `20`) rows inside a transaction using `SELECT ... FROM crm_outbox WHERE status IN ('pending', 'failed') AND next_retry_at <= NOW() ORDER BY created_at ASC LIMIT ${limit} FOR UPDATE SKIP LOCKED` and mark `status = 'processing', locked_at = NOW()`. Dispatch each row via `deliverToGhl()`, insert audit record into `crm_webhook_deliveries`, update `crm_outbox` + `student_leads.{ghl_contact_id, ghl_sync_status}` on 2xx, or increment `attempts` + set `next_retry_at = NOW() + make_interval(secs => backoff)` (or `status = 'dead_letter'` when `nextAttempts >= row.max_attempts`).
- Create `src/pages/api/cron/crm-outbox-dispatch.ts` (matching `weekly-digest.ts` Bearer `CRON_SECRET` / admin cookie auth) and `src/pages/api/webhooks/ghl.ts` (timing-safe shared secret check updating `student_leads.lead_status` for allowlisted stages). Add `waitUntil` opportunistic call inside `src/pages/api/lead.ts` (wrapped in non-fatal `try/catch`). Add `"crons"` array to `vercel.json` (`*/5 * * * *` for `/api/cron/crm-outbox-dispatch` and `0 11 * * 1` for `/api/cron/weekly-digest`).

- [ ] **Step 4: Run outbox & cron tests**

Run: `bun test tests/ghl-outbox-dispatch.test.ts tests/lead-outbox-atomic.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/lib/crm/ghl-adapter.ts src/lib/crm/ghl-outbox.ts src/pages/api/cron/crm-outbox-dispatch.ts src/pages/api/webhooks/ghl.ts src/pages/api/lead.ts vercel.json tests/ghl-outbox-dispatch.test.ts
git commit -m "feat(crm): add decoupled GoHighLevel outbox dispatcher with SKIP LOCKED, backoff, and Vercel Cron"
```

---

### Task 12: Executive Admin Upgrade — Clickable Lead Detail Drawer, Transcript, Dead-Letter Retry & 1-Click "Copiar Pacote do Aluno"

**Files:**
- Create: `src/lib/admin/student-packet.ts`
- Modify: `src/pages/api/admin/leads/[id].ts`
- Create: `src/pages/api/admin/outbox/[id]/retry.ts`
- Modify: `src/pages/admin/dashboard.astro`
- Test: `tests/admin-lead-detail.test.ts`

**Interfaces:**
- Consumes: `isAdminRequest` (`src/lib/admin-auth.ts`), `student_leads`, `student_diagnostic_profiles`, `chat_sessions`, `chat_messages`, `crm_outbox`, `crm_webhook_deliveries` (Task 2).
- Produces:
  - `export interface AdminLeadDetail` and `export function formatStudentPacketText(detail: AdminLeadDetail): string` in `src/lib/admin/student-packet.ts`
  - `GET /api/admin/leads/[id]` (`handleAdminLeadGet`, admin-auth fail-closed, returns lead + diagnostic profile + AI brief + complete `chat_messages` transcript + `crm_outbox` deliveries) in `src/pages/api/admin/leads/[id].ts`
  - `POST /api/admin/outbox/[id]/retry` (`handleAdminOutboxRetryPost`, admin-auth fail-closed, resets `dead_letter`/`failed` outbox row to `status = 'pending', attempts = 0, next_retry_at = NOW()`) in `src/pages/api/admin/outbox/[id]/retry.ts`
  - Clickable Lead Detail slide-over drawer (profile + AI brief + full transcript + 1-click **"Copiar Pacote do Aluno"** button) and **Fila CRM / Dead-Letter** panel with Retry button in `src/pages/admin/dashboard.astro`.

- [ ] **Step 1: Write the failing admin lead detail, transcript, retry & copy-packet test**

```ts
import { describe, expect, test } from "bun:test";
import { formatStudentPacketText } from "../src/lib/admin/student-packet";
import { handleAdminLeadGet } from "../src/pages/api/admin/leads/[id]";
import { handleAdminOutboxRetryPost } from "../src/pages/api/admin/outbox/[id]/retry";

describe("Admin Lead Detail API, dead-letter retry, and 1-click Copy Student Packet", () => {
  test("GET /api/admin/leads/[id] and POST /api/admin/outbox/[id]/retry fail closed with 401 without admin cookie", async () => {
    const r1 = await handleAdminLeadGet(
      "11111111-1111-4111-8111-111111111111",
      new Request("http://localhost/api/admin/leads/11111111-1111-4111-8111-111111111111")
    );
    const r2 = await handleAdminOutboxRetryPost(
      "42",
      new Request("http://localhost/api/admin/outbox/42/retry", { method: "POST" })
    );
    expect(r1.status).toBe(401);
    expect(r2.status).toBe(401);
  });

  test("formatStudentPacketText outputs clean admissions-ready student packet with LGPD audit and AI brief", () => {
    const packet = formatStudentPacketText({
      id: "lead-1",
      full_name: "Beatriz Souza",
      email: "beatriz@example.com",
      whatsapp: "+55 11 98888-7777",
      target_degree: "undergrad",
      gpa_brazil: 8.8,
      gpa_us_converted: 3.71,
      english_level: "advanced",
      annual_budget_brl: 190000,
      lgpd_consent: true,
      lgpd_consent_at: "2026-12-12T14:00:00Z",
      ghl_sync_status: "synced",
      matched_schools: ["The University of Alabama (AL)", "University of Akron (OH)"],
      ai_summary_pt: "Busca Engenharia com STEM OPT e bolsa de mérito.",
      transcript: [],
    });
    expect(packet).toContain("Beatriz Souza");
    expect(packet).toContain("GPA BR: 8.8 / US: 3.71");
    expect(packet).toContain("The University of Alabama (AL)");
    expect(packet).toContain("LGPD Consent: SIM (2026-12-12T14:00:00Z)");
    expect(packet).toContain("Busca Engenharia com STEM OPT");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/admin-lead-detail.test.ts`
Expected: FAIL because `src/lib/admin/student-packet.ts`, `handleAdminLeadGet`, and `src/pages/api/admin/outbox/[id]/retry.ts` do not exist.

- [ ] **Step 3: Implement `student-packet.ts`, admin detail & retry APIs, and `/admin/dashboard` drawer + Dead-Letter panel**

- Create `src/lib/admin/student-packet.ts` formatting a clean clipboard-ready admissions packet (contact, academic profile, English, BRL/USD budget, matched schools, UTMs, LGPD consent timestamp, AI brief) for counselor portal entry (zero VPS/bot needed).
- Add `GET` (`handleAdminLeadGet`) to `src/pages/api/admin/leads/[id].ts` returning full lead record + linked `student_diagnostic_profiles` + `chat_sessions` + ordered `chat_messages` + `crm_outbox` deliveries, fail-closed via `isAdminRequest`.
- Create `src/pages/api/admin/outbox/[id]/retry.ts` (`POST`, admin-auth fail-closed, validates positive integer ID) resetting `status = 'pending'`, `attempts = 0`, `next_retry_at = NOW()`, `last_error = NULL`.
- Upgrade `src/pages/admin/dashboard.astro` to make every lead row clickable (opening a clean slide-over drawer displaying profile, AI summary, scrollable chat transcript, and 1-click **"Copiar Pacote do Aluno"** button) and add a **CRM Sync / Dead-Letter Queue** card showing pending/failed/dead-letter counts with per-row Retry actions. Zero `innerHTML` (use `textContent` / DOM builders).

- [ ] **Step 4: Run admin tests**

Run: `bun test tests/admin-lead-detail.test.ts tests/admin-auth-and-guides.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/lib/admin/student-packet.ts src/pages/api/admin/leads/[id].ts src/pages/api/admin/outbox/[id]/retry.ts src/pages/admin/dashboard.astro tests/admin-lead-detail.test.ts
git commit -m "feat(admin): add Lead Detail transcript drawer, dead-letter retry, and 1-click Copy Student Packet"
```

---

### Task 13: Automated Repo & Compliance Auditor (`scripts/audit-repo.ts` → `bun run audit`)

**Files:**
- Create: `src/lib/compliance.ts`
- Modify: `tests/ui-consistency.test.ts` (import `FORBIDDEN_COMPETITOR_TERMS` from `src/lib/compliance.ts`)
- Create: `scripts/audit-repo.ts`
- Modify: `package.json` (register `"audit": "bun run scripts/audit-repo.ts"`)
- Test: `tests/audit-repo.test.ts`

**Interfaces:**
- Consumes: `FORBIDDEN_COMPETITOR_TERMS` moved from `tests/ui-consistency.test.ts:19`, `supabase/migrations/001..008*.sql`, `.agents/rules/project-isolation.md`.
- Produces:
  - `export const FORBIDDEN_COMPETITOR_TERMS`, `export const FORBIDDEN_ALW_ACTIVE_PATTERNS`, `export const FORBIDDEN_PUBLIC_DEV_LABELS`, `export function scanRepoCompliance(rootDir?: string): ComplianceFinding[]` in `src/lib/compliance.ts`
  - `export interface AuditReport { ok: boolean; checks: Array<{ name: string; ok: boolean; details: string }> }` and `export async function runRepoAudit(opts?: { rootDir?: string; skipCommands?: boolean }): Promise<AuditReport>` in `scripts/audit-repo.ts`
  - `"audit": "bun run scripts/audit-repo.ts"` in `package.json` verifying: (1) sequential migrations `001`–`008` + no `DROP VIEW` on `v_institutions_v3`, (2) `FORBIDDEN_COMPETITOR_TERMS` zero hits across `src/`, `scripts/`, `supabase/`, `public/`, `docs/specs/`, `docs/superpowers/`, `AGENTS.md` (excluding `src/lib/compliance.ts` and never traversing `.worktrees/` or `node_modules/`), (3) `FORBIDDEN_ALW_ACTIVE_PATTERNS` zero hits strictly in active code (`src/`, `scripts/`, `supabase/`, `public/`, excluding `src/lib/compliance.ts`) plus `.env` `DATABASE_URL` host check for `vbnnyuvcdqxqapbicqhj` when `.env` exists, (4) `FORBIDDEN_PUBLIC_DEV_LABELS` zero hits strictly in public UI/API (`src/pages/`, `src/components/`, `src/layouts/`, `public/`, excluding `src/pages/admin/` and `src/lib/compliance.ts`), (5) `bun run check`, `bun test`, and `bun run build`.

- [ ] **Step 1: Write the failing repo compliance & audit runner test**

```ts
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { scanRepoCompliance } from "../src/lib/compliance";
import { runRepoAudit } from "../scripts/audit-repo";

describe("Automated repo compliance auditor (bun run audit)", () => {
  test("scanRepoCompliance passes cleanly on repository with zero violations", () => {
    const findings = scanRepoCompliance(process.cwd());
    expect(findings).toEqual([]);
  });

  test("runRepoAudit verifies migrations 001-008, isolation, and compliance checks", async () => {
    const report = await runRepoAudit({ rootDir: process.cwd(), skipCommands: true });
    expect(report.ok).toBe(true);
    expect(report.checks.map((c) => c.name)).toEqual(
      expect.arrayContaining([
        "migrations_integrity",
        "zero_competitor_brands",
        "alw_isolation",
        "public_ui_hygiene",
      ])
    );
    const pkg = JSON.parse(readFileSync("package.json", "utf-8"));
    expect(pkg.scripts.audit).toBe("bun run scripts/audit-repo.ts");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/audit-repo.test.ts`
Expected: FAIL because `src/lib/compliance.ts`, `scripts/audit-repo.ts`, and `package.json#scripts.audit` do not exist.

- [ ] **Step 3: Implement `src/lib/compliance.ts`, `scripts/audit-repo.ts`, and register `bun run audit`**

- Move the existing `FORBIDDEN_COMPETITOR_TERMS` array from `tests/ui-consistency.test.ts:19` into `src/lib/compliance.ts` (re-importing it in `tests/ui-consistency.test.ts` so there is a single source of truth). Add `FORBIDDEN_ALW_ACTIVE_PATTERNS` (`ghdserklsfjkacscumbh`, `alw-paperclip`, `espocrm-whatsapp`, `espocrm.`), `FORBIDDEN_PUBLIC_DEV_LABELS` (`"assistant-ui + Groq"`, `"Streaming + Rich UI"`, `"Apresentação V2"`, `"chatbot/.env"`, `"51 UNIVERSIDADES"`), and `scanRepoCompliance(rootDir)` applying per-rule scopes so isolation/plan docs never false-positive:
  - `FORBIDDEN_COMPETITOR_TERMS`: scan `src/`, `scripts/`, `supabase/`, `public/`, `docs/specs/`, `docs/superpowers/`, `AGENTS.md` (excluding `src/lib/compliance.ts`, skipping `.worktrees/` and `node_modules/`).
  - `FORBIDDEN_ALW_ACTIVE_PATTERNS`: scan ONLY active code (`src/`, `scripts/`, `supabase/`, `public/`, excluding `src/lib/compliance.ts`).
  - `FORBIDDEN_PUBLIC_DEV_LABELS`: scan ONLY public UI/API (`src/pages/`, `src/components/`, `src/layouts/`, `public/`, excluding `src/pages/admin/` and `src/lib/compliance.ts`).
- Implement `scripts/audit-repo.ts` running all static checks (`migrations_integrity`, `zero_competitor_brands`, `alw_isolation`, `public_ui_hygiene`) plus, when `!opts?.skipCommands`, spawning `bun run check`, `bun test`, and `bun run build` sequentially, printing a clean PASS/FAIL summary table, and exiting `1` on any failure. Register `"audit": "bun run scripts/audit-repo.ts"` in `package.json`.

- [ ] **Step 4: Run full end-to-end audit gate (`bun run audit`)**

Run: `bun run audit`
Expected: All static compliance checks PASS, `astro check` PASS (0 errors), `bun test` PASS (100% green), and `bun run build` PASS (exit code 0).

- [ ] **Step 5: Commit**

```powershell
git add src/lib/compliance.ts scripts/audit-repo.ts tests/ui-consistency.test.ts tests/audit-repo.test.ts package.json
git commit -m "feat(audit): add automated bun run audit compliance, isolation, and build verification gate"
```

---

## Final Release Verification Gate (Before Production Cutover)

- [ ] Run `bun run audit` on `feat/v2-1-release` → confirm 100% green (`migrations_integrity`, `zero_competitor_brands`, `alw_isolation`, `public_ui_hygiene`, `astro check`, `bun test`, `bun run build`).
- [ ] Run live smoke check against local preview (`bun run dev --port 4323`, checking port availability first per `astro-port-check.md`): verify `/`, `/universidades` (3 shelves, 100 schools including Princeton/Yale/Brown/Dartmouth/Alabama), `/universidade/university-of-akron-main-campus` (single `v_institutions_v3` query, Dual-Lens toggle, 4 chapter tabs, Audit drawer), `/calculadora` (3-stage wizard + LGPD gate), Right-Side AI Concierge drawer (collapsed at `1440px`, opens cleanly without `CompareDrawer` overlap, bilingual auto-switch), and `/admin/dashboard` (Lead Detail transcript + Copy Student Packet + Dead-Letter panel).
- [ ] Confirm `origin/main` (`miranteusa.com.br` V1) remains untouched until Diego & Nate approve final merge/cutover.
