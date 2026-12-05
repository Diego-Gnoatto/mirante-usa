-- 004_v2_enrichment_and_rating_v2.sql
-- Additive MiranteUSA v2 schema expansion: OpenAlex research telemetry, Carnegie tiers,
-- DHS STEM OPT flags, pre-apply friction & pathway metadata, and Rating v2 breakdown.
-- Strictly non-breaking: never alters or drops existing v1 tables or v_institutions_current.

-- 1. Enrich `institutions` with acronyms, campus setting, Carnegie tier, and OpenAlex research metrics
ALTER TABLE institutions
  ADD COLUMN IF NOT EXISTS alternate_names TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS campus_setting TEXT,
  ADD COLUMN IF NOT EXISTS carnegie_tier TEXT,
  ADD COLUMN IF NOT EXISTS openalex_id TEXT,
  ADD COLUMN IF NOT EXISTS openalex_works_count INTEGER,
  ADD COLUMN IF NOT EXISTS openalex_cited_by_count INTEGER,
  ADD COLUMN IF NOT EXISTS openalex_h_index INTEGER;

-- 2. Enrich `institution_metrics` with federal international share, student-faculty ratio, and STEM OPT counts
ALTER TABLE institution_metrics
  ADD COLUMN IF NOT EXISTS intl_student_share NUMERIC(5,2),
  ADD COLUMN IF NOT EXISTS student_faculty_ratio NUMERIC(5,2),
  ADD COLUMN IF NOT EXISTS has_stem_opt_majors BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS stem_majors_count INTEGER DEFAULT 0;

-- 3. Tag qualifying DHS STEM OPT majors
ALTER TABLE institution_majors
  ADD COLUMN IF NOT EXISTS is_stem_opt BOOLEAN DEFAULT FALSE;

-- 4. Enrich `institution_brazil_guides` with Common App pre-apply friction flags & Shorelight-style pathway/calendar fields
ALTER TABLE institution_brazil_guides
  ADD COLUMN IF NOT EXISTS no_application_fee BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS test_optional BOOLEAN DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS no_essay_required BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS no_recommendation_required BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS offers_pathway_program BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS pathway_notes_pt TEXT,
  ADD COLUMN IF NOT EXISTS english_entry_matrix JSONB,
  ADD COLUMN IF NOT EXISTS brazil_gpa_min_10 NUMERIC(4,2),
  ADD COLUMN IF NOT EXISTS i20_deadline_fall DATE,
  ADD COLUMN IF NOT EXISTS arrival_date_fall DATE,
  ADD COLUMN IF NOT EXISTS commonapp_member_id TEXT,
  ADD COLUMN IF NOT EXISTS virtual_tour_url TEXT;

-- 5. Auditable Multi-Source Rating v2 Table
CREATE TABLE IF NOT EXISTS institution_grades_v2 (
  unitid INTEGER PRIMARY KEY REFERENCES institutions(unitid) ON DELETE CASCADE,
  overall_grade_v2 VARCHAR(2) NOT NULL,
  academics_grade_v2 VARCHAR(2) NOT NULL,
  roi_value_grade_v2 VARCHAR(2) NOT NULL,
  research_grade_v2 VARCHAR(2) NOT NULL,
  intl_support_grade_v2 VARCHAR(2) NOT NULL,
  retention_grade_v2 VARCHAR(2) NOT NULL,
  numeric_score_v2 NUMERIC(5,2) NOT NULL,
  score_breakdown JSONB NOT NULL,
  data_completeness_pct NUMERIC(5,2) NOT NULL,
  computed_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Additive Search & Filter Indexes
CREATE INDEX IF NOT EXISTS idx_institutions_alt_names
  ON institutions USING GIN (alternate_names);

CREATE INDEX IF NOT EXISTS idx_institutions_carnegie
  ON institutions (carnegie_tier);

CREATE INDEX IF NOT EXISTS idx_institutions_campus_setting
  ON institutions (campus_setting);

-- 7. Additive Unified Read View for v2 Routes (keeps v_institutions_current 100% untouched for main)
CREATE OR REPLACE VIEW v_institutions_v2 AS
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
    total_enrollment,
    graduation_rate_6yr,
    median_earnings_10yr_usd,
    intl_student_share,
    student_faculty_ratio,
    COALESCE(has_stem_opt_majors, FALSE) AS has_stem_opt_majors,
    COALESCE(stem_majors_count, 0) AS stem_majors_count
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
  COALESCE(i.alternate_names, '{}') AS alternate_names,
  i.campus_setting,
  i.carnegie_tier,
  i.openalex_id,
  i.openalex_works_count,
  i.openalex_cited_by_count,
  i.openalex_h_index,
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
  m.graduation_rate_6yr,
  m.median_earnings_10yr_usd,
  m.intl_student_share,
  m.student_faculty_ratio,
  m.has_stem_opt_majors,
  m.stem_majors_count,
  g.overall_grade,
  g.academics_grade,
  g.value_grade,
  g.intl_friendliness_grade,
  g.retention_grade,
  g.numeric_score,
  g2.overall_grade_v2,
  g2.academics_grade_v2,
  g2.roi_value_grade_v2,
  g2.research_grade_v2,
  g2.intl_support_grade_v2,
  g2.retention_grade_v2,
  g2.numeric_score_v2,
  g2.score_breakdown,
  g2.data_completeness_pct,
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
  b.curator_notes_pt,
  COALESCE(b.no_application_fee, FALSE) AS no_application_fee,
  COALESCE(b.test_optional, TRUE) AS test_optional,
  COALESCE(b.no_essay_required, FALSE) AS no_essay_required,
  COALESCE(b.no_recommendation_required, FALSE) AS no_recommendation_required,
  COALESCE(b.offers_pathway_program, FALSE) AS offers_pathway_program,
  b.pathway_notes_pt,
  b.english_entry_matrix,
  b.brazil_gpa_min_10,
  b.i20_deadline_fall,
  b.arrival_date_fall,
  b.commonapp_member_id,
  b.virtual_tour_url
FROM institutions i
LEFT JOIN latest_metrics m ON m.unitid = i.unitid
LEFT JOIN institution_grades g ON g.unitid = i.unitid
LEFT JOIN institution_grades_v2 g2 ON g2.unitid = i.unitid
LEFT JOIN institution_brazil_guides b ON b.unitid = i.unitid;
