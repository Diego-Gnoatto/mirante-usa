-- 006_brazil_intelligence_and_two_tier_rating.sql
-- Additive MiranteUSA v3 intelligence layer: HUD/BEA hyper-local Cost of Living,
-- Common Data Set (Section B2/H6/H7) international financial aid, IIE Open Doors 2026
-- state & campus mobility, Editorial/Commercial Firewall partnerships, Brazilian media
-- stories & verified reviews, and Two-Tier Academic + Brazil Access ratings.
-- 100% additive: never drops or alters v_institutions_current, v_institutions_v2,
-- v_ranking_*, or existing RLS policies.

-- 1. Additive geographic & STEM completion share columns on `institutions`
ALTER TABLE institutions
  ADD COLUMN IF NOT EXISTS zip_code TEXT,
  ADD COLUMN IF NOT EXISTS county_fips TEXT,
  ADD COLUMN IF NOT EXISTS cbsa_code TEXT,
  ADD COLUMN IF NOT EXISTS county_name TEXT,
  ADD COLUMN IF NOT EXISTS opeid TEXT,
  ADD COLUMN IF NOT EXISTS ror_id TEXT,
  ADD COLUMN IF NOT EXISTS stem_awards_share_pct NUMERIC(5,2);

-- Curator verification lock on `institution_brazil_guides` so batch ETL never overwrites manual `/admin` edits
ALTER TABLE institution_brazil_guides
  ADD COLUMN IF NOT EXISTS curator_verified BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. Hyper-Local Cost of Living (HUD SAFMR / FMR + BEA Regional Price Parities)
CREATE TABLE IF NOT EXISTS geo_cost_of_living (
  id BIGSERIAL PRIMARY KEY,
  unitid INTEGER NOT NULL UNIQUE REFERENCES institutions(unitid) ON DELETE CASCADE,
  zip_code TEXT,
  county_fips TEXT,
  cbsa_code TEXT,
  metro_area_label TEXT,
  hud_safmr_1br_monthly_usd INTEGER,
  shared_student_housing_monthly_usd INTEGER NOT NULL,
  food_monthly_usd INTEGER NOT NULL,
  transport_monthly_usd INTEGER NOT NULL,
  essentials_monthly_usd INTEGER NOT NULL,
  estimated_annual_living_usd INTEGER NOT NULL,
  bea_rpp_index NUMERIC(5,2),
  vs_us_avg_pct NUMERIC(5,2),
  data_source TEXT NOT NULL,
  reference_year INTEGER NOT NULL DEFAULT 2026,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Canonical Common Data Set Section B2 / H6 / H7 International Financial Aid
CREATE TABLE IF NOT EXISTS institution_cds_intl_aid (
  unitid INTEGER PRIMARY KEY REFERENCES institutions(unitid) ON DELETE CASCADE,
  academic_year TEXT NOT NULL,
  nonresident_ug_total INTEGER,
  intl_aid_eligible BOOLEAN NOT NULL DEFAULT TRUE,
  awarded_intl_ug_count INTEGER,
  pct_intl_ug_awarded NUMERIC(5,2),
  avg_intl_aid_award_usd INTEGER,
  total_intl_aid_awarded_usd BIGINT,
  need_blind_intl BOOLEAN NOT NULL DEFAULT FALSE,
  meets_full_need_intl BOOLEAN NOT NULL DEFAULT FALSE,
  merit_aid_available_intl BOOLEAN NOT NULL DEFAULT TRUE,
  requires_css_profile BOOLEAN NOT NULL DEFAULT FALSE,
  requires_isfaa BOOLEAN NOT NULL DEFAULT FALSE,
  source_url TEXT,
  verification_status TEXT NOT NULL DEFAULT 'federal_estimate'
    CHECK (verification_status IN ('cds_verified', 'official_site_verified', 'federal_estimate')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. IIE Open Doors State-Level & Campus-Level International / Brazilian Mobility
CREATE TABLE IF NOT EXISTS state_brazil_mobility (
  state_code CHAR(2) PRIMARY KEY,
  state_name_pt TEXT NOT NULL,
  total_intl_students INTEGER NOT NULL,
  brazil_rank_in_state INTEGER,
  brazil_share_pct NUMERIC(5,2),
  estimated_brazil_students INTEGER,
  economic_impact_millions_usd NUMERIC(10,2),
  report_cycle TEXT NOT NULL DEFAULT '2025/26',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS institution_open_doors (
  unitid INTEGER PRIMARY KEY REFERENCES institutions(unitid) ON DELETE CASCADE,
  total_intl_students INTEGER,
  us_intl_host_rank INTEGER,
  is_top5_in_state BOOLEAN NOT NULL DEFAULT FALSE,
  known_brazil_students INTEGER,
  brazil_count_granularity TEXT NOT NULL DEFAULT 'unavailable'
    CHECK (brazil_count_granularity IN ('sevis_foia', 'oiss_report', 'partner_reported', 'state_context_only', 'unavailable')),
  brasa_chapter_active BOOLEAN NOT NULL DEFAULT FALSE,
  report_cycle TEXT NOT NULL DEFAULT '2025/26',
  source_note TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Editorial / Commercial Firewall Partnerships Table
CREATE TABLE IF NOT EXISTS institution_partnerships (
  unitid INTEGER PRIMARY KEY REFERENCES institutions(unitid) ON DELETE CASCADE,
  is_verified_partner BOOLEAN NOT NULL DEFAULT FALSE,
  partner_tier TEXT NOT NULL DEFAULT 'none',
  application_fee_waiver BOOLEAN NOT NULL DEFAULT FALSE,
  exclusive_perk_pt TEXT,
  verified_advisor_contact_available BOOLEAN NOT NULL DEFAULT FALSE,
  internal_contract_notes TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Brazilian Student Campus Video Stories & Moderated Verified Reviews
CREATE TABLE IF NOT EXISTS institution_media_stories (
  id BIGSERIAL PRIMARY KEY,
  unitid INTEGER NOT NULL REFERENCES institutions(unitid) ON DELETE CASCADE,
  youtube_video_id TEXT NOT NULL,
  title_pt TEXT NOT NULL,
  student_name TEXT,
  major_label_pt TEXT,
  graduation_year INTEGER,
  summary_pt TEXT,
  duration_iso TEXT,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS institution_brazil_reviews (
  id BIGSERIAL PRIMARY KEY,
  unitid INTEGER NOT NULL REFERENCES institutions(unitid) ON DELETE CASCADE,
  author_display_name TEXT NOT NULL,
  program_level TEXT NOT NULL DEFAULT 'undergrad',
  enrollment_year INTEGER,
  verification_method TEXT NOT NULL
    CHECK (verification_method IN ('edu_email', 'linkedin_verified', 'interview_verified')),
  rating_overall SMALLINT NOT NULL CHECK (rating_overall BETWEEN 1 AND 5),
  pros_pt TEXT NOT NULL,
  cons_pt TEXT,
  advice_for_brazilians_pt TEXT,
  moderation_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (moderation_status IN ('pending', 'approved', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Additive Two-Tier Rating Columns on `institution_grades_v2`
ALTER TABLE institution_grades_v2
  ADD COLUMN IF NOT EXISTS us_objective_score NUMERIC(5,2),
  ADD COLUMN IF NOT EXISTS us_objective_grade TEXT,
  ADD COLUMN IF NOT EXISTS br_access_score NUMERIC(5,2),
  ADD COLUMN IF NOT EXISTS br_access_grade TEXT,
  ADD COLUMN IF NOT EXISTS br_data_confidence TEXT DEFAULT 'high',
  ADD COLUMN IF NOT EXISTS tier_breakdown JSONB DEFAULT '{}'::jsonb;

-- 8. Additive Indexes
CREATE INDEX IF NOT EXISTS idx_geo_col_unitid ON geo_cost_of_living (unitid);
CREATE INDEX IF NOT EXISTS idx_media_stories_unitid_published
  ON institution_media_stories (unitid, is_published, display_order);
CREATE INDEX IF NOT EXISTS idx_brazil_reviews_unitid_status
  ON institution_brazil_reviews (unitid, moderation_status);

-- 9. Unified Read View `v_institutions_v3`
-- Joins `v_institutions_v2` with additive v3 intelligence tables.
-- STRICT FIREWALL: NEVER exposes `institution_partnerships.internal_contract_notes`!
CREATE OR REPLACE VIEW v_institutions_v3 AS
SELECT
  v2.*,
  i_ext.zip_code,
  i_ext.county_fips,
  i_ext.cbsa_code,
  i_ext.county_name,
  i_ext.opeid,
  i_ext.ror_id,
  i_ext.stem_awards_share_pct,
  col.metro_area_label,
  col.hud_safmr_1br_monthly_usd,
  col.shared_student_housing_monthly_usd,
  col.food_monthly_usd,
  col.transport_monthly_usd,
  col.essentials_monthly_usd,
  col.estimated_annual_living_usd,
  col.bea_rpp_index,
  col.vs_us_avg_pct,
  col.data_source AS col_data_source,
  col.reference_year AS col_reference_year,
  cds.academic_year AS cds_academic_year,
  cds.nonresident_ug_total,
  cds.intl_aid_eligible,
  cds.awarded_intl_ug_count,
  cds.pct_intl_ug_awarded,
  cds.avg_intl_aid_award_usd,
  cds.total_intl_aid_awarded_usd,
  cds.need_blind_intl,
  cds.meets_full_need_intl,
  cds.merit_aid_available_intl,
  cds.requires_css_profile,
  cds.requires_isfaa,
  cds.source_url AS cds_source_url,
  cds.verification_status AS cds_verification_status,
  od.total_intl_students AS campus_intl_students,
  od.us_intl_host_rank,
  COALESCE(od.is_top5_in_state, FALSE) AS is_top5_in_state,
  od.known_brazil_students,
  COALESCE(od.brazil_count_granularity, 'unavailable') AS brazil_count_granularity,
  COALESCE(od.brasa_chapter_active, FALSE) AS brasa_chapter_active,
  od.report_cycle AS open_doors_cycle,
  od.source_note AS open_doors_source_note,
  sbm.state_name_pt,
  sbm.total_intl_students AS state_total_intl_students,
  sbm.brazil_rank_in_state,
  sbm.brazil_share_pct AS state_brazil_share_pct,
  sbm.estimated_brazil_students AS state_estimated_brazil_students,
  sbm.economic_impact_millions_usd AS state_intl_econ_impact_millions_usd,
  COALESCE(p.is_verified_partner, FALSE) AS is_verified_partner,
  COALESCE(p.partner_tier, 'none') AS partner_tier,
  COALESCE(p.application_fee_waiver, FALSE) AS partner_application_fee_waiver,
  p.exclusive_perk_pt,
  COALESCE(p.verified_advisor_contact_available, FALSE) AS verified_advisor_contact_available,
  g3.us_objective_score,
  g3.us_objective_grade,
  g3.br_access_score,
  g3.br_access_grade,
  g3.br_data_confidence,
  g3.tier_breakdown
FROM v_institutions_v2 v2
JOIN institutions i_ext ON i_ext.unitid = v2.unitid
LEFT JOIN geo_cost_of_living col ON col.unitid = v2.unitid
LEFT JOIN institution_cds_intl_aid cds ON cds.unitid = v2.unitid
LEFT JOIN institution_open_doors od ON od.unitid = v2.unitid
LEFT JOIN state_brazil_mobility sbm ON sbm.state_code = v2.state_abbr
LEFT JOIN institution_partnerships p ON p.unitid = v2.unitid
LEFT JOIN institution_grades_v2 g3 ON g3.unitid = v2.unitid;
