-- 001_initial_schema.sql
-- Portable PostgreSQL / Supabase schema for MiranteUSA US Higher-Ed Discovery Platform (Brazil MVP)

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Core US Institutions (Populated via Urban Institute IPEDS ETL)
CREATE TABLE IF NOT EXISTS institutions (
  unitid INTEGER PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  inst_name TEXT NOT NULL,
  city TEXT NOT NULL,
  state_abbr CHAR(2) NOT NULL,
  inst_control SMALLINT NOT NULL, -- 1: Public, 2: Private nonprofit, 3: Private for-profit
  website_url TEXT,
  latitude NUMERIC(9,6),
  longitude NUMERIC(9,6),
  top_majors_pt TEXT[] DEFAULT '{}',
  is_curated_mvp BOOLEAN DEFAULT FALSE,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Annual Cost, Admissions & Outcomes Metrics (IPEDS)
CREATE TABLE IF NOT EXISTS institution_metrics (
  id SERIAL PRIMARY KEY,
  unitid INTEGER NOT NULL REFERENCES institutions(unitid) ON DELETE CASCADE,
  academic_year INTEGER NOT NULL,
  out_of_state_tuition_usd INTEGER,
  room_and_board_usd INTEGER,
  books_supplies_usd INTEGER,
  avg_net_price_usd INTEGER, -- Approximated international net cost estimate (never US domestic Pell Grant)
  intl_aid_estimates_usd JSONB, -- { no_aid, avg_grant, merit_scholarship }
  acceptance_rate NUMERIC(5,2),
  sat_75th_total INTEGER,
  act_75th_composite INTEGER,
  retention_rate NUMERIC(5,2),
  total_enrollment INTEGER,
  UNIQUE(unitid, academic_year)
);

-- 3. Top Majors per Institution (IPEDS completions-cip-6)
CREATE TABLE IF NOT EXISTS institution_majors (
  id SERIAL PRIMARY KEY,
  unitid INTEGER NOT NULL REFERENCES institutions(unitid) ON DELETE CASCADE,
  academic_year INTEGER NOT NULL,
  cipcode INTEGER NOT NULL,
  major_name_pt TEXT NOT NULL,
  award_level SMALLINT,
  awards_count INTEGER NOT NULL DEFAULT 0,
  UNIQUE(unitid, academic_year, cipcode, award_level)
);

-- 4. Proprietary Mirante Report-Card Grades (Computed via scripts/compute-grades.ts)
CREATE TABLE IF NOT EXISTS institution_grades (
  unitid INTEGER PRIMARY KEY REFERENCES institutions(unitid) ON DELETE CASCADE,
  overall_grade VARCHAR(2) NOT NULL,       -- A+, A, A-, B+, etc.
  academics_grade VARCHAR(2) NOT NULL,
  value_grade VARCHAR(2) NOT NULL,
  intl_friendliness_grade VARCHAR(2) NOT NULL,
  retention_grade VARCHAR(2) NOT NULL,
  numeric_score NUMERIC(5,2) NOT NULL,
  computed_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Brazil-Specific Curation Layer (Managed via /admin)
CREATE TABLE IF NOT EXISTS institution_brazil_guides (
  unitid INTEGER PRIMARY KEY REFERENCES institutions(unitid) ON DELETE CASCADE,
  min_toefl_ibt INTEGER,
  min_ielts NUMERIC(2,1),
  duolingo_accepted BOOLEAN DEFAULT FALSE,
  duolingo_min_score INTEGER,
  english_waiver_available BOOLEAN DEFAULT FALSE,
  recommended_gpa_us NUMERIC(3,2),
  requires_wes_evaluation BOOLEAN DEFAULT FALSE,
  accepts_enem BOOLEAN DEFAULT FALSE,
  intl_scholarships_available BOOLEAN DEFAULT FALSE,
  scholarship_notes_pt TEXT,
  application_deadline_fall DATE,
  partner_affiliate_url TEXT,
  curator_notes_pt TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Cached FX Rates (USD -> BRL)
CREATE TABLE IF NOT EXISTS fx_rates (
  pair TEXT PRIMARY KEY,
  rate NUMERIC(8,4) NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Captured Student Leads (Isolated to project DB in Phase 1)
CREATE TABLE IF NOT EXISTS student_leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  whatsapp TEXT NOT NULL,
  email TEXT NOT NULL,
  gpa_brazil NUMERIC(4,2),
  gpa_us_converted NUMERIC(3,2),
  english_level TEXT,
  annual_budget_brl INTEGER,
  target_degree TEXT, -- 'undergrad' | 'grad' | 'english'
  matched_unitids INTEGER[] DEFAULT '{}',
  utm_params JSONB DEFAULT '{}'::jsonb,
  espocrm_lead_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_institutions_state ON institutions (state_abbr);
CREATE INDEX IF NOT EXISTS idx_institution_metrics_unitid_year ON institution_metrics (unitid, academic_year DESC);
CREATE INDEX IF NOT EXISTS idx_institution_majors_unitid ON institution_majors (unitid, awards_count DESC);
CREATE INDEX IF NOT EXISTS idx_student_leads_created_at ON student_leads (created_at DESC);

-- Views
CREATE OR REPLACE VIEW v_institutions_current AS
WITH latest_metrics AS (
  SELECT DISTINCT ON (unitid)
    unitid,
    academic_year,
    out_of_state_tuition_usd,
    room_and_board_usd,
    books_supplies_usd,
    avg_net_price_usd,
    intl_aid_estimates_usd,
    acceptance_rate,
    sat_75th_total,
    act_75th_composite,
    retention_rate,
    total_enrollment
  FROM institution_metrics
  ORDER BY unitid, academic_year DESC
)
SELECT
  i.unitid,
  i.slug,
  i.inst_name,
  i.city,
  i.state_abbr,
  i.inst_control,
  i.website_url,
  i.latitude,
  i.longitude,
  i.top_majors_pt,
  i.is_curated_mvp,
  i.updated_at,
  m.academic_year,
  m.out_of_state_tuition_usd,
  m.room_and_board_usd,
  m.books_supplies_usd,
  m.avg_net_price_usd,
  m.intl_aid_estimates_usd,
  m.acceptance_rate,
  m.sat_75th_total,
  m.act_75th_composite,
  m.retention_rate,
  m.total_enrollment,
  g.overall_grade,
  g.academics_grade,
  g.value_grade,
  g.intl_friendliness_grade,
  g.retention_grade,
  g.numeric_score,
  b.min_toefl_ibt,
  b.min_ielts,
  COALESCE(b.duolingo_accepted, FALSE) AS duolingo_accepted,
  b.duolingo_min_score,
  COALESCE(b.english_waiver_available, FALSE) AS english_waiver_available,
  b.recommended_gpa_us,
  COALESCE(b.requires_wes_evaluation, FALSE) AS requires_wes_evaluation,
  COALESCE(b.accepts_enem, FALSE) AS accepts_enem,
  COALESCE(b.intl_scholarships_available, FALSE) AS intl_scholarships_available,
  b.scholarship_notes_pt,
  b.application_deadline_fall,
  b.curator_notes_pt
FROM institutions i
LEFT JOIN latest_metrics m ON m.unitid = i.unitid
LEFT JOIN institution_grades g ON g.unitid = i.unitid
LEFT JOIN institution_brazil_guides b ON b.unitid = i.unitid;

CREATE OR REPLACE VIEW v_ranking_best_overall AS
SELECT *
FROM v_institutions_current
WHERE numeric_score IS NOT NULL
ORDER BY numeric_score DESC, acceptance_rate ASC NULLS LAST, inst_name ASC;

CREATE OR REPLACE VIEW v_ranking_most_affordable AS
SELECT *
FROM v_institutions_current
WHERE out_of_state_tuition_usd IS NOT NULL
ORDER BY COALESCE(avg_net_price_usd, out_of_state_tuition_usd) ASC, numeric_score DESC NULLS LAST, inst_name ASC;

CREATE OR REPLACE VIEW v_ranking_florida AS
SELECT *
FROM v_institutions_current
WHERE state_abbr = 'FL'
ORDER BY numeric_score DESC NULLS LAST, out_of_state_tuition_usd ASC NULLS LAST, inst_name ASC;

CREATE OR REPLACE VIEW v_ranking_english_waiver AS
SELECT *
FROM v_institutions_current
WHERE english_waiver_available = TRUE OR duolingo_accepted = TRUE
ORDER BY english_waiver_available DESC, numeric_score DESC NULLS LAST, inst_name ASC;
