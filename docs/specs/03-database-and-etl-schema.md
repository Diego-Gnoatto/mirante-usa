# 03. IPEDS Data Ingestion & Database Schema Specification

## 1. External Data Sources (Zero Cost / No API Key)
* **Base URL:** `https://educationdata.urban.org/api/v1/college-university/ipeds/`
* **Endpoints Consumed by `scripts/sync-ipeds.ts`:**
  1. `directory/{year}/` -> Basic profile (`unitid`, `inst_name`, `city`, `state_abbr`, `inst_control`, `url`, `latitude`, `longitude`).
  2. `academic-year-tuition/{year}/` -> Costs (`tuition_fees_ft` for out-of-state students, `books_supplies`, `room_board`).
  3. `finance/{year}/` -> Institutional grant discounts used to estimate average net price.
  4. `admissions-requirements/{year}/` -> Selectivity (`number_applied`, `number_admitted`, `sat_crit_read_75`, `sat_math_75`, `act_composite_75`).
  5. `fall-retention/{year}/` -> Student outcomes (`retention_rate`, `full_time_enrollment`).
  6. `completions-cip-6/{year}/` -> Top programs/majors (`cipcode`, `award_level`, `awards`).

## 2. PostgreSQL Schema (`supabase/migrations/001_initial_schema.sql`)

```sql
-- 1. Core US Institutions (Populated via IPEDS ETL)
CREATE TABLE institutions (
  unitid INTEGER PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  inst_name TEXT NOT NULL,
  city TEXT NOT NULL,
  state_abbr CHAR(2) NOT NULL,
  inst_control SMALLINT NOT NULL, -- 1: Public, 2: Private nonprofit, 3: Private for-profit
  website_url TEXT,
  latitude NUMERIC(9,6),
  longitude NUMERIC(9,6),
  is_curated_mvp BOOLEAN DEFAULT FALSE,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Annual Cost, Admissions & Outcomes Metrics (IPEDS)
CREATE TABLE institution_metrics (
  id SERIAL PRIMARY KEY,
  unitid INTEGER REFERENCES institutions(unitid) ON DELETE CASCADE,
  academic_year INTEGER NOT NULL,
  out_of_state_tuition_usd INTEGER,
  room_and_board_usd INTEGER,
  books_supplies_usd INTEGER,
  avg_net_price_usd INTEGER,
  acceptance_rate NUMERIC(5,2),
  sat_75th_total INTEGER,
  act_75th_composite INTEGER,
  retention_rate NUMERIC(5,2),
  total_enrollment INTEGER,
  UNIQUE(unitid, academic_year)
);

-- 3. Proprietary Mirante Report-Card Grades (Computed via scripts/compute-grades.ts)
CREATE TABLE institution_grades (
  unitid INTEGER PRIMARY KEY REFERENCES institutions(unitid) ON DELETE CASCADE,
  overall_grade VARCHAR(2) NOT NULL,       -- A+, A, A-, B+, etc.
  academics_grade VARCHAR(2) NOT NULL,
  value_grade VARCHAR(2) NOT NULL,
  intl_friendliness_grade VARCHAR(2) NOT NULL,
  numeric_score NUMERIC(5,2) NOT NULL
);

-- 4. Brazil-Specific Curation Layer (Managed by Nate & Sister)
CREATE TABLE institution_brazil_guides (
  unitid INTEGER PRIMARY KEY REFERENCES institutions(unitid) ON DELETE CASCADE,
  min_toefl_ibt INTEGER,
  min_ielts NUMERIC(2,1),
  duolingo_accepted BOOLEAN DEFAULT FALSE,
  duolingo_min_score INTEGER,
  requires_wes_evaluation BOOLEAN DEFAULT FALSE,
  accepts_enem BOOLEAN DEFAULT FALSE,
  intl_scholarships_available BOOLEAN DEFAULT FALSE,
  scholarship_notes_pt TEXT,
  application_deadline_fall DATE,
  partner_affiliate_url TEXT,
  curator_notes_pt TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Captured Student Leads (Synced to EspoCRM)
CREATE TABLE student_leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  whatsapp TEXT NOT NULL,
  email TEXT NOT NULL,
  gpa_brazil NUMERIC(4,2),
  gpa_us_converted NUMERIC(3,2),
  english_level TEXT,
  annual_budget_brl INTEGER,
  target_degree TEXT, -- 'undergrad' | 'grad' | 'english'
  matched_unitids INTEGER[],
  espocrm_lead_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```