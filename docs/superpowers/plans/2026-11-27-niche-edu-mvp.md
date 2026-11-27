# Niche-Style US Higher-Ed Discovery Platform (Brazil MVP) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an isolated, clean-room Niche.com-style US higher-education discovery, comparison, and student-matching MVP for Brazilian students inside `H:\niche agency`, backed by a dedicated Supabase PostgreSQL project and a local isolated Meilisearch container.

**Architecture:** Astro 5 SSR (`@astrojs/node` standalone) + TypeScript + Vanilla CSS frontend served against a dedicated Supabase PostgreSQL database (`postgres` driver via `DATABASE_URL`) and an isolated Kiri/Docker Meilisearch instance (`institutions_index`). Bun scripts ingest federal IPEDS data from the Urban Institute API, compute proprietary `A+`–`D-` grades, seed Brazil admissions guides, and sync Meilisearch; a password-protected `/admin` console manages Brazil guides (auto-syncing Meilisearch on save) and exports captured leads without touching Agência Local Web's infrastructure.

**Tech Stack:** Astro 5, TypeScript, Vanilla CSS, Bun 1.4.5 (`bun test` + script runner), `postgres` (Postgres.js), `meilisearch`, `zod`, `@astrojs/node`, Docker Compose (Kiri engine).

**Spec:** [2026-11-27-niche-edu-mvp-design.md](../../specs/2026-11-27-niche-edu-mvp-design.md)

## Global Constraints

- **Strict Isolation:** Never connect to Agência Local Web's running `espocrm`, `espocrm-db`, `espocrm-whatsapp`, `alw-paperclip`, or shared Supabase project. All containers use Compose project `niche-edu` with dedicated network/volumes; all agent rules/skills/docs live strictly inside `H:\niche agency`.
- **No Hardcoded Mock Data in UI:** `/universidades`, `/universidade/[slug]`, `/comparar`, `/rankings/[category]`, and the Calculator must render dynamically from PostgreSQL / Meilisearch.
- **No Phase 1 CRM or Affiliate UI:** No EspoCRM webhook calls and no outbound `partner_affiliate_url` links rendered in Phase 1 UI.
- **IPEDS & International Accuracy:** Label approximated international net-price tiers clearly as estimates (`out_of_state_tuition_usd` minus institutional grant estimates, never US domestic Pell Grant figures). Bypass undergrad probability/cost scoring when `target_degree` is `'grad'` or `'english'`.
- **Portuguese UX & Clean-Room Boundary:** User-facing copy in Brazilian Portuguese (`pt-BR`), clean-room Astro/Vanilla CSS components implementing Niche UX patterns without external UI frameworks.

## Review Focus

1. **Missing/null IPEDS fields (`sat_75th_total`, `retention_rate`, `room_and_board_usd`):** `compute-grades.ts`, `<CostBreakdownCard/>`, and `<AdmissionsScatterGauge/>` must re-normalize weights or render `"Não informado"` instead of producing `NaN` or dividing by zero (pinned in Tasks 4 & 7).
2. **Meilisearch unavailable on startup:** `src/lib/search.ts` must fall back cleanly to a parameterized SQL query against `v_institutions_current` when Meilisearch is unreachable so `/universidades` never crashes with `ECONNREFUSED` (pinned in Task 5).
3. **Calculator invalid GPA or `'grad'`/`'english'` inputs:** `src/lib/matching.ts` and `/api/lead` must reject out-of-range GPAs (`< 0` or `> 10`), convert valid `0–10` to `0.00–4.00`, and route `'grad'`/`'english'` directly to advisor lead capture without undergrad probability math (pinned in Task 10).
4. **Admin auth fail-closed & timing-safe verification:** `src/lib/admin-auth.ts` must reject all `/admin` writes and `/api/admin/*` endpoints (`401`/`503`) when `ADMIN_PASSWORD` is missing or the HMAC-SHA256 cookie signature is tampered with (pinned in Task 11).
5. **Comparator malformed/missing `?ids=` query params:** `src/lib/comparator.ts` must sanitize non-numeric tokens, cap selection at 4 unique `unitid`s, and render an empty-state prompt when 0 valid schools match (pinned in Task 8).

---

### Task 1: Workspace Isolation, Compose Setup, and Astro Project Scaffold

**Files:**
- Create: `H:\niche agency\AGENTS.md`
- Create: `H:\niche agency\.agents\rules\project-isolation.md`
- Create: `H:\niche agency\docs\specs\01-prd-mvp-scope.md`
- Create: `H:\niche agency\docs\specs\02-system-architecture.md`
- Create: `H:\niche agency\docs\specs\03-database-and-etl-schema.md`
- Create: `H:\niche agency\docs\specs\04-niche-clean-room-spec.md`
- Create: `H:\niche agency\docker-compose.yml`
- Create: `H:\niche agency\.env.example`
- Create: `H:\niche agency\.gitignore`
- Create: `H:\niche agency\package.json`
- Create: `H:\niche agency\tsconfig.json`
- Create: `H:\niche agency\astro.config.mjs`
- Create: `H:\niche agency\src\styles\tokens.css`
- Create: `H:\niche agency\src\styles\global.css`
- Create: `H:\niche agency\src\layouts\BaseLayout.astro`
- Test: `H:\niche agency\tests\workspace-isolation.test.ts`

**Interfaces:**
- Consumes: Existing 4 root spec files (`prd_and_mvp_scope.md`, `system_architecture_blueprint.md`, `database_and_ipeds_etl_schema.md`, `niche_clean_room_ui_spec.md`).
- Produces: Project-isolated workspace rules, `docker-compose.yml` (`niche-edu-meilisearch` on port `7700`), Astro 5 SSR config (`@astrojs/node` standalone), and `BaseLayout.astro` + CSS design tokens.

- [ ] **Step 1: Write the failing workspace & config smoke test**

```ts
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";

describe("workspace isolation and project scaffold", () => {
  test("project isolation rules forbid Agência Local Web resources", () => {
    expect(existsSync("AGENTS.md")).toBe(true);
    expect(existsSync(".agents/rules/project-isolation.md")).toBe(true);
    const rules = readFileSync(".agents/rules/project-isolation.md", "utf-8");
    expect(rules).toContain("espocrm");
    expect(rules).toContain("alw-paperclip");
  });

  test("docker-compose defines isolated niche-edu meilisearch service", () => {
    const compose = readFileSync("docker-compose.yml", "utf-8");
    expect(compose).toContain("name: niche-edu");
    expect(compose).toContain("niche-edu-meilisearch");
    expect(compose).toContain("getmeili/meilisearch");
  });

  test("normalized specs exist in docs/specs and package.json has astro + deps", () => {
    expect(existsSync("docs/specs/01-prd-mvp-scope.md")).toBe(true);
    expect(existsSync("docs/specs/04-niche-clean-room-spec.md")).toBe(true);
    const pkg = JSON.parse(readFileSync("package.json", "utf-8"));
    expect(pkg.dependencies.astro).toBeDefined();
    expect(pkg.dependencies.postgres).toBeDefined();
    expect(pkg.dependencies.meilisearch).toBeDefined();
    expect(pkg.dependencies.zod).toBeDefined();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/workspace-isolation.test.ts`
Expected: FAIL because `AGENTS.md`, `docker-compose.yml`, and `package.json` do not exist yet.

- [ ] **Step 3: Initialize git repo (if absent), create isolation rules, copy specs into `docs/specs/`, and scaffold Astro + `docker-compose.yml`**

Create `AGENTS.md` and `.agents/rules/project-isolation.md` (strictly forbidding connection to Agência Local Web's `espocrm*`, `alw-paperclip`, or shared Supabase/MCPs). Copy the 4 root specs into `docs/specs/01-prd-mvp-scope.md` through `04-niche-clean-room-spec.md`. Create `docker-compose.yml` (`name: niche-edu`, service `meilisearch`, container `niche-edu-meilisearch`, image `getmeili/meilisearch:v1.12`, port `${MEILISEARCH_PORT:-7700}:7700`, volume `niche_edu_meili_data`, isolated network `niche_edu_net`), `.env.example` (`DATABASE_URL`, `MEILISEARCH_HOST`, `MEILISEARCH_API_KEY`, `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`), `.gitignore` (ignoring `node_modules/`, `.env`, `dist/`, `.astro/`), `package.json`, `tsconfig.json`, `astro.config.mjs` (`output: 'server'`, `adapter: node({ mode: 'standalone' })`), `src/styles/tokens.css` (Niche-inspired clean editorial palette, typography, grade badge colors `A+`..`D-`), `src/styles/global.css`, and `src/layouts/BaseLayout.astro`. Install dependencies with `bun install`.

- [ ] **Step 4: Run test and Astro check to verify scaffold passes**

Run: `bun test tests/workspace-isolation.test.ts && bunx astro check`
Expected: 3 tests PASS, `astro check` reports 0 errors.

- [ ] **Step 5: Commit**

```bash
git init && git add .gitignore AGENTS.md .agents docs/specs docker-compose.yml .env.example package.json tsconfig.json astro.config.mjs src/styles src/layouts tests/workspace-isolation.test.ts && git commit -m "chore: scaffold isolated astro project, specs, and meilisearch compose"
```

---

### Task 2: Database Migration, SQL Views, and Core DB/Currency Helpers

**Files:**
- Create: `H:\niche agency\supabase\migrations\001_initial_schema.sql`
- Create: `H:\niche agency\scripts\migrate.ts`
- Create: `H:\niche agency\src\lib\db.ts`
- Create: `H:\niche agency\src\lib\currency.ts`
- Test: `H:\niche agency\tests\schema-and-currency.test.ts`

**Interfaces:**
- Consumes: `DATABASE_URL` from `.env` (pointing to dedicated Supabase project).
- Produces:
  - `supabase/migrations/001_initial_schema.sql`: Tables `institutions` (with `top_majors_pt TEXT[]`), `institution_metrics` (with `unitid NOT NULL`, `intl_aid_estimates_usd JSONB`), `institution_majors`, `institution_grades` (with `retention_grade`), `institution_brazil_guides` (with `english_waiver_available`, `recommended_gpa_us`), `fx_rates`, `student_leads` (with `utm_params JSONB`), plus views `v_institutions_current`, `v_ranking_best_overall`, `v_ranking_most_affordable`, `v_ranking_florida`, `v_ranking_english_waiver`.
  - `src/lib/db.ts`: `getDb(): postgres.Sql`, `InstitutionRow`, `InstitutionFull`, `BrazilGuideRow`, `StudentLeadRow`.
  - `src/lib/currency.ts`: `DEFAULT_USD_BRL_RATE = 5.80`, `getUsdBrlRate(sql?): Promise<{ rate: number; fetchedAt: Date; source: 'db' | 'api' | 'fallback' }>`, `usdToBrl(usd: number, rate: number): number`, `formatUsd(amount: number | null): string`, `formatBrl(amount: number | null): string`.

- [ ] **Step 1: Write the failing migration & currency unit tests**

```ts
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { usdToBrl, formatUsd, formatBrl, DEFAULT_USD_BRL_RATE } from "../src/lib/currency";

describe("001_initial_schema.sql and currency helpers", () => {
  test("schema defines all spec tables, fixes, and ranking views", () => {
    const sql = readFileSync("supabase/migrations/001_initial_schema.sql", "utf-8");
    for (const token of [
      "CREATE TABLE IF NOT EXISTS institutions",
      "top_majors_pt TEXT[]",
      "unitid INTEGER NOT NULL REFERENCES institutions(unitid)",
      "intl_aid_estimates_usd JSONB",
      "CREATE TABLE IF NOT EXISTS institution_majors",
      "retention_grade VARCHAR(2) NOT NULL",
      "english_waiver_available BOOLEAN DEFAULT FALSE",
      "recommended_gpa_us NUMERIC(3,2)",
      "CREATE TABLE IF NOT EXISTS fx_rates",
      "utm_params JSONB",
      "CREATE OR REPLACE VIEW v_institutions_current",
      "CREATE OR REPLACE VIEW v_ranking_best_overall",
      "CREATE OR REPLACE VIEW v_ranking_most_affordable",
      "CREATE OR REPLACE VIEW v_ranking_florida",
      "CREATE OR REPLACE VIEW v_ranking_english_waiver",
    ]) {
      expect(sql).toContain(token);
    }
  });

  test("currency helpers convert and format USD and BRL deterministically", () => {
    expect(DEFAULT_USD_BRL_RATE).toBeGreaterThan(0);
    expect(usdToBrl(10000, 5.5)).toBe(55000);
    expect(formatUsd(42500)).toContain("42");
    expect(formatBrl(246500)).toContain("R$");
    expect(formatUsd(null)).toBe("Não informado");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/schema-and-currency.test.ts`
Expected: FAIL with missing `src/lib/currency.ts` and `supabase/migrations/001_initial_schema.sql`.

- [ ] **Step 3: Write `001_initial_schema.sql`, `scripts/migrate.ts`, `src/lib/db.ts`, and `src/lib/currency.ts`**

Implement `supabase/migrations/001_initial_schema.sql` cleanly with `IF NOT EXISTS` and `CREATE OR REPLACE VIEW` so `scripts/migrate.ts` can run idempotently against any fresh Supabase or Postgres 16 database. Implement `src/lib/db.ts` (throw clear error if `DATABASE_URL` is missing, configure SSL cleanly for Supabase URLs while allowing local connections) and `src/lib/currency.ts` (cache `USD_BRL` in `fx_rates` for 24h, fetch `https://economia.awesomeapi.com.br/json/last/USD-BRL` with a 3s timeout, and fall back gracefully to `DEFAULT_USD_BRL_RATE`).

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test tests/schema-and-currency.test.ts`
Expected: PASS (all assertions green).

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations/001_initial_schema.sql scripts/migrate.ts src/lib/db.ts src/lib/currency.ts tests/schema-and-currency.test.ts && git commit -m "feat: add initial postgres schema, views, migration runner, and currency helper"
```

---

### Task 3: Urban Institute IPEDS Ingestion Pipeline (`scripts/sync-ipeds.ts`)

**Files:**
- Create: `H:\niche agency\scripts\ipeds-client.ts`
- Create: `H:\niche agency\scripts\curated-unitids.ts`
- Create: `H:\niche agency\scripts\sync-ipeds.ts`
- Test: `H:\niche agency\tests\ipeds-normalization.test.ts`

**Interfaces:**
- Consumes: `getDb()` from `src/lib/db.ts`.
- Produces:
  - `CURATED_MVP_UNITIDS: number[]` (50 diverse US institutions popular with Brazilian students across FL, CA, TX, MA, NY, etc. — public, private nonprofit, community/state).
  - `slugifyInstitution(name: string, unitid: number): string`
  - `normalizeIpedsBundle(raw: RawIpedsRecords): NormalizedInstitutionBundle` (computes `acceptance_rate`, `sat_75th_total`, `intl_aid_estimates_usd` as `{ no_aid, avg_grant, merit_scholarship }` derived from `out_of_state_tuition_usd + room_and_board_usd + books_supplies_usd` and IPEDS `finance` grant ratio, and maps top CIP-6 codes to Portuguese `top_majors_pt`).
  - CLI `bun run scripts/sync-ipeds.ts [--limit=50]`.

- [ ] **Step 1: Write the failing IPEDS normalization unit tests**

```ts
import { describe, expect, test } from "bun:test";
import { CURATED_MVP_UNITIDS } from "../scripts/curated-unitids";
import { normalizeIpedsBundle, slugifyInstitution, mapCipToPortuguese } from "../scripts/ipeds-client";

describe("IPEDS ingestion normalization", () => {
  test("curated MVP batch contains 50 unique valid UNITIDs", () => {
    expect(CURATED_MVP_UNITIDS.length).toBe(50);
    expect(new Set(CURATED_MVP_UNITIDS).size).toBe(50);
  });

  test("slugifyInstitution produces clean URL-safe lowercase slug", () => {
    expect(slugifyInstitution("University of Florida", 134130)).toBe("university-of-florida");
    expect(slugifyInstitution("St. John's University - New York", 195809)).toBe("st-johns-university-new-york");
  });

  test("normalizeIpedsBundle computes acceptance rate, SAT total, and intl net-price estimates safely when partial fields are null", () => {
    const normalized = normalizeIpedsBundle({
      unitid: 134130,
      directory: { inst_name: "University of Florida", city: "Gainesville", state_abbr: "FL", inst_control: 1, url_school: "https://www.ufl.edu", latitude: 29.64, longitude: -82.35 },
      tuition: { tuition_fees_ft: 28658, room_board: 11500, books_supplies: 840 },
      admissions: { number_applied: 66000, number_admitted: 15840, sat_crit_read_75: 720, sat_math_75: 750, act_composite_75: 33 },
      retention: { retention_rate: 97, full_time_enrollment: 34000 },
      financeGrantRatio: 0.2,
      completions: [{ cipcode: 110701, award_level: 5, awards: 650 }],
    });

    expect(normalized.metrics.acceptance_rate).toBe(24);
    expect(normalized.metrics.sat_75th_total).toBe(1470);
    expect(normalized.metrics.intl_aid_estimates_usd.no_aid).toBe(40998);
    expect(normalized.metrics.intl_aid_estimates_usd.avg_grant).toBeLessThan(40998);
    expect(normalized.topMajorsPt.length).toBe(1);
    expect(mapCipToPortuguese(110701)).toBe("Ciência da Computação");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/ipeds-normalization.test.ts`
Expected: FAIL with missing modules `scripts/curated-unitids.ts` and `scripts/ipeds-client.ts`.

- [ ] **Step 3: Implement `scripts/curated-unitids.ts`, `scripts/ipeds-client.ts`, and `scripts/sync-ipeds.ts`**

Implement `ipeds-client.ts` with latest-year probing against `https://educationdata.urban.org/api/v1/college-university/ipeds/{endpoint}/{year}/` (checking `2023`, `2022`, `2021` fallback per endpoint so missing newest-year endpoints don't abort ETL), `slugifyInstitution` (with duplicate-slug collision suffix fallback `-unitid`), CIP-2/CIP-6 Portuguese lookup dictionary, and null-safe `normalizeIpedsBundle`. Implement `scripts/sync-ipeds.ts` to batch-upsert `institutions`, `institution_metrics`, and `institution_majors` in PostgreSQL.

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test tests/ipeds-normalization.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/curated-unitids.ts scripts/ipeds-client.ts scripts/sync-ipeds.ts tests/ipeds-normalization.test.ts && git commit -m "feat: implement Urban Institute IPEDS ingestion pipeline for 50 curated schools"
```

---

### Task 4: Proprietary Grading Algorithm & Sample Brazil Guides Seeder

**Files:**
- Create: `H:\niche agency\src\lib\grading.ts`
- Create: `H:\niche agency\scripts\compute-grades.ts`
- Create: `H:\niche agency\scripts\seed-sample-guides.ts`
- Test: `H:\niche agency\tests\grading.test.ts`

**Interfaces:**
- Consumes: `getDb()` from `src/lib/db.ts`.
- Produces:
  - `scoreToLetterGrade(score: number): string` (`A+` >= 93, `A` >= 88, `A-` >= 84, `B+` >= 80, `B` >= 75, `B-` >= 70, `C+` >= 65, `C` >= 60, `C-` >= 55, `D+` >= 50, `D` >= 45, `D-` < 45).
  - `computeInstitutionGrades(input: GradeInput): ComputedGrades` returning `{ overall_grade, academics_grade, value_grade, intl_friendliness_grade, retention_grade, numeric_score }` with null-safe weight re-normalization (**Review Focus #1**).
  - CLI `bun run scripts/compute-grades.ts` and `bun run scripts/seed-sample-guides.ts` (seeds `institution_brazil_guides` defaults for all ingested schools + detailed sample notes for top 10).

- [ ] **Step 1: Write the failing grading tests (including null IPEDS edge cases)**

```ts
import { describe, expect, test } from "bun:test";
import { computeInstitutionGrades, scoreToLetterGrade } from "../src/lib/grading";

describe("proprietary A+ to D- grading engine", () => {
  test("maps numeric scores to Niche letter grades", () => {
    expect(scoreToLetterGrade(95)).toBe("A+");
    expect(scoreToLetterGrade(85)).toBe("A-");
    expect(scoreToLetterGrade(72)).toBe("B-");
    expect(scoreToLetterGrade(40)).toBe("D-");
  });

  test("handles missing SAT, ACT, and retention without NaN (Review Focus #1)", () => {
    const result = computeInstitutionGrades({
      acceptance_rate: 45,
      sat_75th_total: null,
      act_75th_composite: null,
      retention_rate: null,
      avg_net_price_usd: 22000,
      out_of_state_tuition_usd: 28000,
      duolingo_accepted: true,
      english_waiver_available: false,
      intl_scholarships_available: true,
      accepts_enem: false,
    });

    expect(Number.isFinite(result.numeric_score)).toBe(true);
    expect(result.numeric_score).toBeGreaterThanOrEqual(0);
    expect(result.numeric_score).toBeLessThanOrEqual(100);
    expect(result.retention_grade).toBe("C");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/grading.test.ts`
Expected: FAIL with missing `src/lib/grading.ts`.

- [ ] **Step 3: Implement `src/lib/grading.ts`, `scripts/compute-grades.ts`, and `scripts/seed-sample-guides.ts`**

Implement deterministic scoring for `academics_grade` (acceptance selectivity + SAT/ACT 75th when present), `value_grade` (inverse out-of-state net price + scholarship boost), `intl_friendliness_grade` (Duolingo, English waiver, ENEM, scholarships), `retention_grade` (IPEDS retention rate with neutral fallback when null), and weighted `numeric_score` -> `overall_grade`. Write `scripts/compute-grades.ts` to upsert `institution_grades` and `scripts/seed-sample-guides.ts` to populate `institution_brazil_guides` (`ON CONFLICT (unitid) DO NOTHING`).

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test tests/grading.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/grading.ts scripts/compute-grades.ts scripts/seed-sample-guides.ts tests/grading.test.ts && git commit -m "feat: add null-safe A+ to D- grading engine and sample Brazil guide seeder"
```

---

### Task 5: Meilisearch Indexing Contract & Sync (`src/lib/search.ts`, `scripts/sync-meilisearch.ts`)

**Files:**
- Create: `H:\niche agency\src\lib\search.ts`
- Create: `H:\niche agency\scripts\sync-meilisearch.ts`
- Test: `H:\niche agency\tests\search-contract.test.ts`

**Interfaces:**
- Consumes: `getDb()` from `src/lib/db.ts`, `MEILISEARCH_HOST` and `MEILISEARCH_API_KEY` from env.
- Produces:
  - `INSTITUTIONS_INDEX = "institutions_index"`
  - `INDEX_SETTINGS` matching Spec 04 (`searchableAttributes: ['inst_name', 'city', 'state_abbr', 'top_majors_pt']`, `filterableAttributes: ['state_abbr', 'inst_control', 'out_of_state_tuition_usd', 'acceptance_rate', 'duolingo_accepted', 'english_waiver_available', 'intl_scholarships_available', 'overall_grade']`, `sortableAttributes: ['numeric_score', 'out_of_state_tuition_usd', 'acceptance_rate']`)
  - `buildMeiliFilterArray(query: DirectoryFilterParams): string[]`
  - `searchInstitutions(params: DirectoryFilterParams): Promise<DirectorySearchResult>` (queries Meilisearch with facets, and automatically falls back to parameterized PostgreSQL query on `v_institutions_current` if Meilisearch is unreachable — **Review Focus #2**)
  - `syncInstitutionToSearch(unitid: number): Promise<void>` (re-indexes a single institution after `/admin` edit)
  - CLI `bun run scripts/sync-meilisearch.ts`.

- [ ] **Step 1: Write the failing search filter & fallback tests**

```ts
import { describe, expect, test } from "bun:test";
import { buildMeiliFilterArray, INDEX_SETTINGS, parseDirectoryQuery, searchInstitutions } from "../src/lib/search";

describe("Meilisearch contract and SQL fallback", () => {
  test("INDEX_SETTINGS matches Spec 04 searchable, filterable, and sortable attributes", () => {
    expect(INDEX_SETTINGS.searchableAttributes).toEqual(["inst_name", "city", "state_abbr", "top_majors_pt"]);
    expect(INDEX_SETTINGS.filterableAttributes).toContain("duolingo_accepted");
    expect(INDEX_SETTINGS.filterableAttributes).toContain("english_waiver_available");
    expect(INDEX_SETTINGS.sortableAttributes).toContain("numeric_score");
  });

  test("buildMeiliFilterArray builds safe filter clauses from URL params", () => {
    const params = parseDirectoryQuery(new URLSearchParams("state=FL&control=1&maxTuition=35000&duolingo=true&waiver=1&grade=A%2B"));
    const filters = buildMeiliFilterArray(params);
    expect(filters).toContain('state_abbr = "FL"');
    expect(filters).toContain("inst_control = 1");
    expect(filters).toContain("out_of_state_tuition_usd <= 35000");
    expect(filters).toContain("duolingo_accepted = true");
    expect(filters).toContain("english_waiver_available = true");
    expect(filters).toContain('overall_grade = "A+"');
  });

  test("searchInstitutions handles unreachable Meilisearch cleanly without throwing ECONNREFUSED (Review Focus #2)", async () => {
    const result = await searchInstitutions(
      { q: "Florida", page: 1, limit: 12 },
      { meiliHost: "http://127.0.0.1:59999", sqlFallback: async () => ({ hits: [], totalHits: 0, facetDistribution: {} }) }
    );
    expect(result.engine).toBe("postgres-fallback");
    expect(result.hits).toEqual([]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/search-contract.test.ts`
Expected: FAIL with missing `src/lib/search.ts`.

- [ ] **Step 3: Implement `src/lib/search.ts` and `scripts/sync-meilisearch.ts`**

Implement `parseDirectoryQuery`, `buildMeiliFilterArray`, `searchInstitutions` (with dependency-injectable fallback / live Postgres `v_institutions_current` fallback), and `syncInstitutionToSearch(unitid)`. Write `scripts/sync-meilisearch.ts` to configure `INDEX_SETTINGS` and push all rows from `v_institutions_current`.

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test tests/search-contract.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/search.ts scripts/sync-meilisearch.ts tests/search-contract.test.ts && git commit -m "feat: add Meilisearch index sync and resilient directory search client"
```

---

### Task 6: Faceted Search Directory (`/universidades`) & Home Entry (`/`)

**Files:**
- Create: `H:\niche agency\src\components\directory\FilterSidebar.astro`
- Create: `H:\niche agency\src\components\directory\UniversityCard.astro`
- Create: `H:\niche agency\src\components\directory\CompareDrawer.astro`
- Create: `H:\niche agency\src\pages\api\search.ts`
- Create: `H:\niche agency\src\pages\universidades\index.astro`
- Create: `H:\niche agency\src\pages\index.astro`
- Test: `H:\niche agency\tests\api-search.test.ts`

**Interfaces:**
- Consumes: `searchInstitutions`, `parseDirectoryQuery` from `src/lib/search.ts`; `getUsdBrlRate`, `formatUsd`, `formatBrl` from `src/lib/currency.ts`.
- Produces: `GET /api/search` JSON endpoint (for instant client-side filter updates), `/universidades` SSR page with bidirectional URL query-param sync and `localStorage` compare drawer (`niche_compare_ids`), and `/` homepage entry.

- [ ] **Step 1: Write the failing `/api/search` handler test**

```ts
import { describe, expect, test } from "bun:test";
import { handleSearchRequest } from "../src/pages/api/search";

describe("GET /api/search", () => {
  test("returns JSON search payload and clamps invalid pagination", async () => {
    const req = new Request("http://localhost/api/search?q=Miami&page=-5&sort=out_of_state_tuition_usd:asc");
    const res = await handleSearchRequest(req, async (params) => ({
      hits: [],
      totalHits: 0,
      facetDistribution: {},
      engine: "meilisearch",
      appliedPage: params.page,
    }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.engine).toBe("meilisearch");
    expect(body.appliedPage).toBe(1);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/api-search.test.ts`
Expected: FAIL with missing `src/pages/api/search.ts`.

- [ ] **Step 3: Implement `/api/search.ts`, directory components, `/universidades/index.astro`, and `/index.astro`**

Build clean-room Niche-style `FilterSidebar.astro` (state, control, max tuition slider/input in USD/BRL, acceptance rate, Duolingo, English waiver, scholarships, grade), `UniversityCard.astro` (Overall Grade badge, location, control pill, USD/BRL tuition, acceptance rate, `"+ Comparar"` button), and sticky `CompareDrawer.astro` (syncing up to 4 IDs via `localStorage` + linking to `/comparar?ids=...`). Wire client-side progressive enhancement on `/universidades` so filter changes update `history.replaceState` URL params and fetch `/api/search` without full reloads while remaining 100% SSR-rendered on initial load.

- [ ] **Step 4: Run test and Astro typecheck to verify**

Run: `bun test tests/api-search.test.ts && bunx astro check`
Expected: PASS, 0 Astro check errors.

- [ ] **Step 5: Commit**

```bash
git add src/components/directory src/pages/api/search.ts src/pages/universidades src/pages/index.astro tests/api-search.test.ts && git commit -m "feat: implement faceted /universidades directory, compare drawer, and landing page"
```

---

### Task 7: Programmatic Institution Profile (`/universidade/[slug]`) & Clean-Room Components

**Files:**
- Create: `H:\niche agency\src\lib\institution-profile.ts`
- Create: `H:\niche agency\src\components\profile\ReportCardHeader.astro`
- Create: `H:\niche agency\src\components\profile\NicheGradesGrid.astro`
- Create: `H:\niche agency\src\components\profile\CostBreakdownCard.astro`
- Create: `H:\niche agency\src\components\profile\AdmissionsScatterGauge.astro`
- Create: `H:\niche agency\src\components\profile\BrazilRequirementsSection.astro`
- Create: `H:\niche agency\src\pages\universidade\[slug].astro`
- Test: `H:\niche agency\tests\institution-profile.test.ts`

**Interfaces:**
- Consumes: `getDb()` from `src/lib/db.ts`, `getUsdBrlRate`, `formatUsd`, `formatBrl` from `src/lib/currency.ts`.
- Produces:
  - `getInstitutionBySlug(slug: string): Promise<InstitutionProfileData | null>`
  - `buildCollegeJsonLd(inst: InstitutionProfileData): Record<string, unknown>` (valid Schema.org `CollegeOrUniversity` JSON-LD)
  - SSR route `/universidade/[slug]` returning `404` for unknown slugs and rendering all 5 Spec 04 components cleanly when metrics or Brazil guides have partial/null fields (**Review Focus #1**).

- [ ] **Step 1: Write the failing profile & Schema.org JSON-LD tests**

```ts
import { describe, expect, test } from "bun:test";
import { buildCollegeJsonLd, formatBrazilianGpaEquivalent } from "../src/lib/institution-profile";

describe("institution profile helper and Schema.org JSON-LD", () => {
  test("builds valid CollegeOrUniversity Schema.org JSON-LD", () => {
    const jsonLd = buildCollegeJsonLd({
      unitid: 134130,
      slug: "university-of-florida",
      inst_name: "University of Florida",
      city: "Gainesville",
      state_abbr: "FL",
      inst_control: 1,
      website_url: "https://www.ufl.edu",
    });

    expect(jsonLd["@type"]).toBe("CollegeOrUniversity");
    expect(jsonLd.name).toBe("University of Florida");
    expect((jsonLd.address as Record<string, string>).addressLocality).toBe("Gainesville");
  });

  test("formats Brazilian GPA equivalence safely when recommended_gpa_us is null (Review Focus #1)", () => {
    expect(formatBrazilianGpaEquivalent(3.4)).toContain("8.5");
    expect(formatBrazilianGpaEquivalent(null)).toBe("Não informado");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/institution-profile.test.ts`
Expected: FAIL with missing `src/lib/institution-profile.ts`.

- [ ] **Step 3: Implement `src/lib/institution-profile.ts`, the 5 profile components, and `/universidade/[slug].astro`**

Implement all 5 Spec 04 components in Vanilla CSS:
1. `<ReportCardHeader/>`: Name, `City, State`, `Pública`/`Privada`, Overall Grade badge, `"Calcular Minhas Chances"` CTA (linking to `/calculadora?unitid=...`), and `"+ Comparar"` toggle.
2. `<NicheGradesGrid/>`: 2x2 grid (`Acadêmico`, `Custo-Benefício`, `Suporte Internacional`, `Retenção`) with 1-line tooltip explanations.
3. `<CostBreakdownCard/>`: Out-of-State Tuition, Room & Board, Books, and approximated International Net Cost tiers (`Sem bolsa`, `Bolsa média estimada`, `Mérito competitivo`) in **USD** and **BRL** with exchange-rate timestamp + clear F-1 estimate disclaimer.
4. `<AdmissionsScatterGauge/>`: Acceptance rate bar, SAT/ACT 75th percentile (with `"Não informado"` fallback), and Brazilian GPA equivalence badge.
5. `<BrazilRequirementsSection/>`: TOEFL/IELTS/Duolingo badges, English waiver flag, WES evaluation indicator, ENEM acceptance flag, Fall deadline countdown, and scholarship/curator notes (`pt-BR`). No `partner_affiliate_url` rendered.

- [ ] **Step 4: Run test and Astro check to verify**

Run: `bun test tests/institution-profile.test.ts && bunx astro check`
Expected: PASS, 0 Astro check errors.

- [ ] **Step 5: Commit**

```bash
git add src/lib/institution-profile.ts src/components/profile src/pages/universidade tests/institution-profile.test.ts && git commit -m "feat: add programmatic /universidade/[slug] profile page and Niche clean-room components"
```

---

### Task 8: Side-by-Side Comparator (`/comparar`)

**Files:**
- Create: `H:\niche agency\src\lib\comparator.ts`
- Create: `H:\niche agency\src\pages\comparar\index.astro`
- Test: `H:\niche agency\tests\comparator.test.ts`

**Interfaces:**
- Consumes: `getDb()` from `src/lib/db.ts`, `formatUsd`/`formatBrl`/`getUsdBrlRate` from `src/lib/currency.ts`.
- Produces: `parseCompareIds(rawIds: string | null): number[]` (sanitizes, deduplicates, caps at 4), `getComparedInstitutions(ids: number[]): Promise<InstitutionFull[]>`, and `/comparar` SSR page persisting `?ids=` and `localStorage` (`niche_compare_ids`).

- [ ] **Step 1: Write the failing comparator ID parsing test**

```ts
import { describe, expect, test } from "bun:test";
import { parseCompareIds } from "../src/lib/comparator";

describe("comparator query sanitization (Review Focus #5)", () => {
  test("sanitizes non-numeric IDs, deduplicates, and caps at 4", () => {
    expect(parseCompareIds("134130,abc,134130,135726,110635,166027,190150")).toEqual([
      134130, 135726, 110635, 166027,
    ]);
    expect(parseCompareIds(null)).toEqual([]);
    expect(parseCompareIds("foo,bar,-1")).toEqual([]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/comparator.test.ts`
Expected: FAIL with missing `src/lib/comparator.ts`.

- [ ] **Step 3: Implement `src/lib/comparator.ts` and `src/pages/comparar/index.astro`**

Render sticky comparison matrix for 2–4 universities (grades, USD/BRL out-of-state tuition, estimated net cost, acceptance rate, SAT/ACT, TOEFL/IELTS/Duolingo, WES, ENEM, scholarships, top majors) with remove buttons that update `?ids=` and `localStorage`, plus a clean empty/prompt state when `< 2` schools are selected.

- [ ] **Step 4: Run test and Astro check to verify**

Run: `bun test tests/comparator.test.ts && bunx astro check`
Expected: PASS, 0 Astro check errors.

- [ ] **Step 5: Commit**

```bash
git add src/lib/comparator.ts src/pages/comparar tests/comparator.test.ts && git commit -m "feat: implement side-by-side university comparator at /comparar"
```

---

### Task 9: Programmatic SEO Ranking Pages (`/rankings/[category]`)

**Files:**
- Create: `H:\niche agency\src\lib\rankings.ts`
- Create: `H:\niche agency\src\pages\rankings\[category].astro`
- Test: `H:\niche agency\tests\rankings.test.ts`

**Interfaces:**
- Consumes: SQL views (`v_ranking_best_overall`, `v_ranking_most_affordable`, `v_ranking_florida`, `v_ranking_english_waiver`) via `getDb()`.
- Produces: `RANKING_CATEGORIES` registry (mapping slug -> view name, `pt-BR` title, meta description, H1, canonical path), `getRankingPageData(category: string)`, and `/rankings/[category]` SSR route with `404` on unknown categories, canonical `<link>`, OpenGraph tags, and JSON-LD `ItemList`.

- [ ] **Step 1: Write the failing rankings metadata & lookup tests**

```ts
import { describe, expect, test } from "bun:test";
import { getRankingDefinition, RANKING_CATEGORIES } from "../src/lib/rankings";

describe("programmatic SEO rankings registry", () => {
  test("includes core MVP ranking categories and rejects unknown slugs", () => {
    expect(Object.keys(RANKING_CATEGORIES)).toContain("melhores-universidades-eua");
    expect(Object.keys(RANKING_CATEGORIES)).toContain("mais-acessiveis-eua");
    expect(Object.keys(RANKING_CATEGORIES)).toContain("melhores-universidades-florida");
    expect(Object.keys(RANKING_CATEGORIES)).toContain("sem-toefl-ou-com-duolingo");
    expect(getRankingDefinition("melhores-universidades-florida")?.viewName).toBe("v_ranking_florida");
    expect(getRankingDefinition("non-existent-slug")).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/rankings.test.ts`
Expected: FAIL with missing `src/lib/rankings.ts`.

- [ ] **Step 3: Implement `src/lib/rankings.ts` and `src/pages/rankings/[category].astro`**

Bind each category strictly via an allowlisted map (never interpolating raw URL slugs into SQL identifiers) to its SQL view, render ranked cards linking to `/universidade/[slug]`, and output SEO `<title>`, `<meta name="description">`, OpenGraph meta tags, and `<link rel="canonical">`.

- [ ] **Step 4: Run test and Astro check to verify**

Run: `bun test tests/rankings.test.ts && bunx astro check`
Expected: PASS, 0 Astro check errors.

- [ ] **Step 5: Commit**

```bash
git add src/lib/rankings.ts src/pages/rankings tests/rankings.test.ts && git commit -m "feat: add programmatic SEO ranking pages at /rankings/[category]"
```

---

### Task 10: Net Price & Admission Probability Calculator (`/calculadora` + `/api/lead`)

**Files:**
- Create: `H:\niche agency\src\lib\matching.ts`
- Create: `H:\niche agency\src\components\calculator\MatchWizard.astro`
- Create: `H:\niche agency\src\pages\calculadora\index.astro`
- Create: `H:\niche agency\src\pages\api\lead.ts`
- Test: `H:\niche agency\tests\matching-and-lead.test.ts`

**Interfaces:**
- Consumes: `getDb()` from `src/lib/db.ts`, `getUsdBrlRate`, `usdToBrl` from `src/lib/currency.ts`.
- Produces:
  - `convertBrazilGpaToUs(gpaBrazil: number): number` (validates `0–10`, returns `0.00–4.00` rounded to 2 decimals; throws on out-of-range).
  - `computeUniversityMatches(input: MatchQueryInput, candidates: MatchCandidate[]): MatchResponse` (`'undergrad'` scores *Safety / Target / Reach* + approximated net cost vs budget; `'grad'` and `'english'` return `{ mode: 'advisor_routing', matches: [] }` without undergrad probability math — **Review Focus #3**).
  - `POST /api/lead` (Zod-validated payload, inserts into `student_leads` with `espocrm_lead_id = NULL`, returns unlocked top matched universities or advisor confirmation).
  - `/calculadora` SSR page + `MatchWizard.astro` (shows summary preview before lead gate, unlocks full university list + printable report on submission).

- [ ] **Step 1: Write the failing matching & `/api/lead` validation tests**

```ts
import { describe, expect, test } from "bun:test";
import { convertBrazilGpaToUs, computeUniversityMatches, leadPayloadSchema } from "../src/lib/matching";

describe("GPA conversion, Safety/Target/Reach matching, and lead validation (Review Focus #3)", () => {
  test("converts valid 0-10 Brazil GPA to 4.0 US scale and rejects out-of-range", () => {
    expect(convertBrazilGpaToUs(10)).toBe(4);
    expect(convertBrazilGpaToUs(8.5)).toBe(3.4);
    expect(() => convertBrazilGpaToUs(10.5)).toThrow();
    expect(() => convertBrazilGpaToUs(-1)).toThrow();
  });

  test("classifies undergrad candidates into Safety, Target, Reach and routes grad/english to advisor", () => {
    const undergrad = computeUniversityMatches(
      { target_degree: "undergrad", gpa_brazil: 8.5, english_level: "intermediate", annual_budget_brl: 200000 },
      [
        { unitid: 1, slug: "a", inst_name: "State U", state_abbr: "FL", acceptance_rate: 75, recommended_gpa_us: 2.8, est_net_usd: 25000, duolingo_accepted: true, english_waiver_available: false, overall_grade: "B+" },
        { unitid: 2, slug: "b", inst_name: "Elite U", state_abbr: "MA", acceptance_rate: 10, recommended_gpa_us: 3.9, est_net_usd: 60000, duolingo_accepted: false, english_waiver_available: false, overall_grade: "A+" },
      ],
      5.5
    );
    expect(undergrad.mode).toBe("undergrad_matches");
    expect(undergrad.matches[0].tier).toBe("Safety");
    expect(undergrad.matches[1].tier).toBe("Reach");

    const grad = computeUniversityMatches(
      { target_degree: "grad", gpa_brazil: 8.5, english_level: "advanced", annual_budget_brl: 150000 },
      [],
      5.5
    );
    expect(grad.mode).toBe("advisor_routing");
    expect(grad.matches).toEqual([]);
  });

  test("Zod schema rejects invalid email or empty WhatsApp", () => {
    expect(leadPayloadSchema.safeParse({ full_name: "Ana", whatsapp: "", email: "bad", target_degree: "undergrad" }).success).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/matching-and-lead.test.ts`
Expected: FAIL with missing `src/lib/matching.ts`.

- [ ] **Step 3: Implement `src/lib/matching.ts`, `MatchWizard.astro`, `/calculadora/index.astro`, and `/api/lead.ts`**

Build the 3-step calculator wizard (Profile & GPA -> English & Budget -> Preview Summary -> WhatsApp/Email Gate -> Unlocked Printable Report). For `'grad'` and `'english'`, automatically pivot to the advisor capture message explaining that IPEDS metrics cover undergraduate programs and saving their inquiry cleanly in `student_leads`.

- [ ] **Step 4: Run test and Astro check to verify**

Run: `bun test tests/matching-and-lead.test.ts && bunx astro check`
Expected: PASS, 0 Astro check errors.

- [ ] **Step 5: Commit**

```bash
git add src/lib/matching.ts src/components/calculator src/pages/calculadora src/pages/api/lead.ts tests/matching-and-lead.test.ts && git commit -m "feat: add Net Price & Match Calculator with Zod /api/lead capture"
```

---

### Task 11: Password-Protected Admin Console (`/admin` + `/api/admin/*`)

**Files:**
- Create: `H:\niche agency\src\lib\admin-auth.ts`
- Create: `H:\niche agency\src\pages\api\admin\login.ts`
- Create: `H:\niche agency\src\pages\api\admin\logout.ts`
- Create: `H:\niche agency\src\pages\api\admin\guides\[unitid].ts`
- Create: `H:\niche agency\src\pages\api\admin\leads.ts`
- Create: `H:\niche agency\src\pages\api\admin\leads.csv.ts`
- Create: `H:\niche agency\src\pages\admin\index.astro`
- Test: `H:\niche agency\tests\admin-auth-and-guides.test.ts`

**Interfaces:**
- Consumes: `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET` from env; `getDb()` from `src/lib/db.ts`; `syncInstitutionToSearch(unitid)` from `src/lib/search.ts`.
- Produces:
  - `createAdminToken(secret: string): string`, `verifyAdminToken(token: string | null, secret: string): boolean`, `verifyPasswordTimingSafe(input: string, expected: string): boolean`, and `isAdminRequest(req: Request): boolean` (fail-closed when secret/password missing, timing-safe HMAC-SHA256 verification — **Review Focus #4**).
  - `handleGuideUpdate` + `PUT /api/admin/guides/[unitid]`: Zod-validates Brazil guide fields, upserts `institution_brazil_guides`, and invokes `syncInstitutionToSearch(unitid)` so Meilisearch stays fresh.
  - `GET /api/admin/leads` & `GET /api/admin/leads.csv`: Protected lead viewer & RFC-4180 CSV export.
  - `/admin` SSR page with login gate and 2 tabs (*Guias Brasil* editor + *Leads Capturados* table & CSV download).

- [ ] **Step 1: Write the failing admin auth & guide update tests**

```ts
import { describe, expect, test } from "bun:test";
import { createAdminToken, verifyAdminToken, verifyPasswordTimingSafe } from "../src/lib/admin-auth";
import { handleGuideUpdate } from "../src/pages/api/admin/guides/[unitid]";

describe("admin auth fail-closed checks and guide sync (Review Focus #4)", () => {
  test("fails closed when secret is unset or token is tampered", () => {
    const token = createAdminToken("super-secret-key");
    expect(verifyAdminToken(token, "super-secret-key")).toBe(true);
    expect(verifyAdminToken(`${token}x`, "super-secret-key")).toBe(false);
    expect(verifyAdminToken(token, "")).toBe(false);
    expect(verifyPasswordTimingSafe("pass123", "pass123")).toBe(true);
    expect(verifyPasswordTimingSafe("wrong", "pass123")).toBe(false);
  });

  test("PUT /api/admin/guides/[unitid] rejects unauthenticated requests with 401", async () => {
    const req = new Request("http://localhost/api/admin/guides/134130", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ duolingo_accepted: true }),
    });
    const res = await handleGuideUpdate(req, "134130", { isAuthed: () => false, upsertGuide: async () => {}, syncSearch: async () => {} });
    expect(res.status).toBe(401);
  });

  test("PUT /api/admin/guides/[unitid] updates guide and triggers Meilisearch single-doc sync", async () => {
    let syncedUnitid: number | null = null;
    const req = new Request("http://localhost/api/admin/guides/134130", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ duolingo_accepted: true, duolingo_min_score: 115, accepts_enem: false }),
    });
    const res = await handleGuideUpdate(req, "134130", {
      isAuthed: () => true,
      upsertGuide: async () => {},
      syncSearch: async (id) => { syncedUnitid = id; },
    });
    expect(res.status).toBe(200);
    expect(syncedUnitid).toBe(134130);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/admin-auth-and-guides.test.ts`
Expected: FAIL with missing `src/lib/admin-auth.ts` and `src/pages/api/admin/guides/[unitid].ts`.

- [ ] **Step 3: Implement `admin-auth.ts`, all `/api/admin/*` endpoints, and `/admin/index.astro`**

Implement HMAC-SHA256 signed HTTP-only cookies (`SameSite=Lax`, `HttpOnly`, `Path=/`), CSV formula-injection escaping (`'`, `=`, `+`, `-`, `@` prefix guard) in `leads.csv.ts`, and `/admin/index.astro` UI with institution selector, form fields for `institution_brazil_guides`, and leads table + CSV download button.

- [ ] **Step 4: Run test and full verification suite**

Run: `bun test && bunx astro check && bun run build`
Expected: All unit tests PASS, 0 Astro check errors, production Node SSR bundle compiles cleanly into `dist/`.

- [ ] **Step 5: Commit**

```bash
git add src/lib/admin-auth.ts src/pages/admin src/pages/api/admin tests/admin-auth-and-guides.test.ts && git commit -m "feat: add protected /admin console for Brazil guides, Meilisearch sync, and lead CSV export"
```

---

### Task 12: End-to-End Local Runtime Verification Runbook

**Files:**
- Modify: `H:\niche agency\package.json` (verify scripts `migrate`, `sync:ipeds`, `compute:grades`, `seed:guides`, `sync:search`, `test`, `build`)

**Interfaces:**
- Consumes: User-supplied `.env` (`DATABASE_URL` from dedicated Supabase project, `MEILISEARCH_HOST`, `MEILISEARCH_API_KEY`, `ADMIN_PASSWORD`), Kiri Docker daemon (`tcp://localhost:2375`).
- Produces: Live running Meilisearch container, migrated Supabase tables & views, 50 ingested US universities, computed grades, synced Meilisearch index, and verified SSR routes.

- [ ] **Step 1: Verify `package.json` exposes clean Bun scripts**

Ensure `package.json` includes `dev`, `build`, `check`, `test`, `migrate`, `sync:ipeds`, `compute:grades`, `seed:guides`, and `sync:search`.

- [ ] **Step 2: Boot isolated Meilisearch container and verify health**

Run: `docker compose up -d && Invoke-RestMethod http://localhost:7700/health`
Expected: `{ "status": "available" }`.

- [ ] **Step 3: Run migrations, IPEDS 50-school batch ETL, grading, guide seeding, and Meilisearch sync**

Run: `bun run migrate && bun run sync:ipeds && bun run seed:guides && bun run compute:grades && bun run sync:search`
Expected: 50 institutions ingested, grades computed (`A+`..`D-`), Brazil guide defaults seeded, and 50 documents indexed in `institutions_index`.

- [ ] **Step 4: Smoke-test live SSR server routes**

Start `bun run dev` (or `node dist/server/entry.mjs`) and verify HTTP 200 on `/`, `/universidades`, `/universidade/<slug>`, `/comparar`, `/rankings/melhores-universidades-eua`, `/calculadora`, and `/admin`, plus `POST /api/lead` and `PUT /api/admin/guides/<unitid>`.

- [ ] **Step 5: Final Commit**

```bash
git add package.json && git commit -m "chore: finalize runtime scripts and verification runbook"
```
