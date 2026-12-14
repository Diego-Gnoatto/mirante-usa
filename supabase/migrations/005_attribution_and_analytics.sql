-- 005_attribution_and_analytics.sql
-- Additive first-party attribution, outbound official-website click tracking,
-- product event telemetry, and executive dashboard rollups for MiranteUSA.

ALTER TABLE student_leads
  ADD COLUMN IF NOT EXISTS visitor_id TEXT,
  ADD COLUMN IF NOT EXISTS preferred_unitid INTEGER REFERENCES institutions(unitid) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS lead_status TEXT NOT NULL DEFAULT 'new'
    CHECK (lead_status IN ('new', 'contacted', 'qualified', 'referred', 'enrolled', 'archived')),
  ADD COLUMN IF NOT EXISTS intake_term TEXT,
  ADD COLUMN IF NOT EXISTS partner_contact_consent BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS last_touch_utm_source TEXT,
  ADD COLUMN IF NOT EXISTS last_touch_utm_medium TEXT,
  ADD COLUMN IF NOT EXISTS last_touch_utm_campaign TEXT,
  ADD COLUMN IF NOT EXISTS admin_notes TEXT,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_student_leads_created_at
  ON student_leads (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_student_leads_preferred_unitid
  ON student_leads (preferred_unitid)
  WHERE preferred_unitid IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_student_leads_status
  ON student_leads (lead_status, created_at DESC);

CREATE TABLE IF NOT EXISTS outbound_referral_clicks (
  id BIGSERIAL PRIMARY KEY,
  click_token TEXT UNIQUE NOT NULL,
  unitid INTEGER REFERENCES institutions(unitid) ON DELETE SET NULL,
  slug TEXT NOT NULL,
  destination_url TEXT NOT NULL,
  target_kind TEXT NOT NULL DEFAULT 'official_website'
    CHECK (target_kind IN ('official_website', 'admissions_portal')),
  visitor_id TEXT,
  lead_id UUID REFERENCES student_leads(id) ON DELETE SET NULL,
  source_page TEXT,
  first_touch_utm_source TEXT,
  first_touch_utm_medium TEXT,
  first_touch_utm_campaign TEXT,
  last_touch_utm_source TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_outbound_clicks_unitid_created
  ON outbound_referral_clicks (unitid, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_outbound_clicks_created
  ON outbound_referral_clicks (created_at DESC);

CREATE TABLE IF NOT EXISTS product_events (
  id BIGSERIAL PRIMARY KEY,
  event_name TEXT NOT NULL,
  visitor_id TEXT,
  unitid INTEGER REFERENCES institutions(unitid) ON DELETE SET NULL,
  slug TEXT,
  page_path TEXT,
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  properties JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_product_events_created
  ON product_events (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_product_events_name_created
  ON product_events (event_name, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_product_events_unitid_created
  ON product_events (unitid, created_at DESC)
  WHERE unitid IS NOT NULL;

CREATE TABLE IF NOT EXISTS analytics_daily_institution_stats (
  stat_date DATE NOT NULL DEFAULT CURRENT_DATE,
  unitid INTEGER NOT NULL REFERENCES institutions(unitid) ON DELETE CASCADE,
  profile_views INTEGER NOT NULL DEFAULT 0,
  calculator_matches INTEGER NOT NULL DEFAULT 0,
  leads_count INTEGER NOT NULL DEFAULT 0,
  outbound_clicks INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (stat_date, unitid)
);

CREATE INDEX IF NOT EXISTS idx_daily_inst_stats_unitid_date
  ON analytics_daily_institution_stats (unitid, stat_date DESC);

CREATE TABLE IF NOT EXISTS lead_university_referrals (
  id BIGSERIAL PRIMARY KEY,
  lead_id UUID NOT NULL REFERENCES student_leads(id) ON DELETE CASCADE,
  unitid INTEGER NOT NULL REFERENCES institutions(unitid) ON DELETE CASCADE,
  referral_status TEXT NOT NULL DEFAULT 'matched'
    CHECK (referral_status IN ('matched', 'preferred', 'referred', 'applied', 'admitted', 'enrolled')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (lead_id, unitid)
);

CREATE INDEX IF NOT EXISTS idx_lead_referrals_unitid
  ON lead_university_referrals (unitid, created_at DESC);
