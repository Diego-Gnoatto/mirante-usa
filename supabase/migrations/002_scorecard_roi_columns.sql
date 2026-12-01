-- 002_scorecard_roi_columns.sql
-- Additive ROI and 6-year completion metrics sourced from the US Dept. of Education College Scorecard API.

ALTER TABLE institution_metrics
  ADD COLUMN IF NOT EXISTS graduation_rate_6yr NUMERIC(5,2),
  ADD COLUMN IF NOT EXISTS median_earnings_10yr_usd INTEGER;

ALTER TABLE institution_majors
  ADD COLUMN IF NOT EXISTS median_earnings_4yr_usd INTEGER;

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
    total_enrollment,
    graduation_rate_6yr,
    median_earnings_10yr_usd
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
  b.curator_notes_pt,
  m.graduation_rate_6yr,
  m.median_earnings_10yr_usd
FROM institutions i
LEFT JOIN latest_metrics m ON m.unitid = i.unitid
LEFT JOIN institution_grades g ON g.unitid = i.unitid
LEFT JOIN institution_brazil_guides b ON b.unitid = i.unitid;
