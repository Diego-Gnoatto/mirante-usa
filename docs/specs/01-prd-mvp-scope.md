# 01. Product Requirements Document (PRD) & MVP Scope

## 1. Product Vision & Positioning
Build a **data-driven US higher-education discovery and matching platform** tailored exclusively for Brazilian students, modeled on **Niche.com’s** programmatic directory and student-matching architecture. The platform replaces opaque agency brochures with transparent US institutional metrics, localized cost-of-attendance calculators (USD to BRL), and automated profile-to-university matching.

## 2. Core User Personas
* **Prospective Brazilian Student / Parent (B2C):** Filters US universities by real out-of-state tuition, scholarships, TOEFL/IELTS minimums, and admission probability before sharing contact information.
* **Internal Curators (Nate & Sister):** Enrich federal US institutional records with Brazil-specific admissions rules, scholarship notes, and partner/affiliate links.

## 3. MVP Feature Scope (Phase 1 — Strict Boundaries)

| Feature Module | Functional Requirements | Acceptance Criteria (Antigravity QA) |
| :--- | :--- | :--- |
| **1. Faceted Search Directory** (`/universidades`) | Real-time filtering across 200–300 curated US universities by State, Control (Public/Private), Max Annual Out-of-State Tuition (USD/BRL), Acceptance Rate, and English Proficiency Waiver. | Sub-50ms filter response via Meilisearch; URL query parameters sync bidirectionally with filter state for shareability and SEO. |
| **2. Programmatic Institution Profile** (`/universidade/[slug]`) | Dynamic SSR/SSG page displaying Header (Name, City/State, Control, Website), Proprietary Grades (`A+` to `D-`), Tuition & Living Costs (USD + BRL), Admissions Metrics (Acceptance Rate, SAT/ACT 75th percentile), Retention Rate, and Brazil Admissions Tab. | All data rendered dynamically from PostgreSQL via `unitid`; zero hardcoded mock data; valid Schema.org `CollegeOrUniversity` JSON-LD. |
| **3. Side-by-Side Comparator** (`/comparar`) | Select 2 to 4 universities from directory cards or profile headers to compare costs, acceptance rates, test scores, and Brazil requirements in a sticky comparison matrix. | Persists selected `unitid`s in URL query params (`?ids=123,456`) and `localStorage`. |
| **4. Net Price & Admission Probability Calculator** | Interactive wizard where students input GPA (0–10 Brazilian scale auto-converted to 4.0 US scale), English level, and annual budget (BRL/USD) to estimate net tuition and admission odds (*Safety / Target / Reach*). | Unlocks summary match results immediately; gates full downloadable PDF/report and advisor matching behind WhatsApp + Email capture (synced to EspoCRM). |
| **5. Programmatic Ranking Pages** (`/rankings/[category]`) | Auto-generated SEO landing pages (e.g., `/rankings/melhores-universidades-florida`, `/rankings/mais-acessiveis-eua`) driven by SQL views and proprietary grade sorting. | Server-rendered meta tags, dynamic OpenGraph titles, and canonical URLs. |

## 4. Explicitly Out of Scope for Phase 1
* User-generated student reviews and sweepstakes engine (defer to Phase 2).
* Self-serve B2B university login portal ("Claim your school") (defer to Phase 3).
* K-12 high schools and neighborhood/real-estate rankings.