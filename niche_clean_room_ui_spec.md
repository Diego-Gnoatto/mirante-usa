# 04. Niche.com Clean-Room UI & REA Extraction Spec

## 1. Purpose & Clean-Room Boundary
This document translates **Niche.com’s** frontend interaction patterns (analyzed via `morluto/rea`) into clean-room specifications for our Astro/TypeScript codebase. Developers must replicate the **UX mechanics and component hierarchy** while binding strictly to our PostgreSQL/Meilisearch schema.

## 2. Core UI Component Hierarchy

1. **Report Card Hero (`<ReportCardHeader/>`)**
   * **Layout:** Full-width banner with institution name, `City, State` badge, `Public` / `Private` pill, **Overall Grade Badge** (prominent colored square `A+` to `D-` on the left), and two CTAs: `"Calcular Minhas Chances"` (primary) and `"+ Comparar"` (secondary toggle).
2. **Grades Grid (`<NicheGradesGrid/>`)**
   * **Layout:** 2x2 or 3x2 card grid breaking down sub-grades (`Acadêmico`, `Custo-Benefício`, `Suporte Internacional`, `Retenção`) with a 1-line explanation tooltip on each metric.
3. **Cost & BRL Conversion Card (`<CostBreakdownCard/>`)**
   * **Layout:** Displays `Anuidade (Out-of-State)`, `Moradia & Alimentação`, and `Custo Líquido Médio Estimado` side-by-side in **USD** and **BRL** (using cached exchange rate + timestamp), plus a toggle to input household income tier for an instant net-price adjustment.
4. **Admissions Gauge (`<AdmissionsScatterGauge/>`)**
   * **Layout:** Visual horizontal bar showing `Taxa de Aceitação (%)` alongside `SAT / ACT 75º Percentil` and a Brazilian GPA equivalence badge (`Nota Média Recomendada: 8.0+ / 10`).
5. **Brazil Admissions & Scholarships Drawer (`<BrazilRequirementsSection/>`)**
   * **Layout:** Structured checklist rendering `institution_brazil_guides` fields: TOEFL/IELTS/Duolingo badges, WES transcript requirement indicator, ENEM acceptance flag, and Fall application deadline countdown.

## 3. Meilisearch Facet & Sorting Contract (`institutions_index`)
* **Searchable Attributes:** `inst_name`, `city`, `state_abbr`, `top_majors_pt`
* **Filterable Attributes:** `state_abbr`, `inst_control`, `out_of_state_tuition_usd`, `acceptance_rate`, `duolingo_accepted`, `intl_scholarships_available`, `overall_grade`
* **Sortable Attributes:** `numeric_score:desc`, `out_of_state_tuition_usd:asc`, `acceptance_rate:desc`

## 4. Antigravity Execution Prompt
> "Read `docs/specs/01-prd-mvp-scope.md` through `docs/specs/04-niche-clean-room-spec.md`. Initialize the Astro + TypeScript project structure, generate the PostgreSQL migration file from Spec 03, build `scripts/sync-ipeds.ts` to ingest a test batch of 50 US universities from the Urban Institute API, and scaffold the `/universidades` faceted directory and `/universidade/[slug]` profile page following Spec 04."