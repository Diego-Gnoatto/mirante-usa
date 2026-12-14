-- 007_v2_1_lgpd_partner_podcast.sql
-- Strictly additive V2.1 columns for InUni partners, Ivy+ tiering, LGPD consent, and Podcast utm_content.

ALTER TABLE IF EXISTS institutions
  ADD COLUMN IF NOT EXISTS is_partner_inuni BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS partner_program_notes TEXT,
  ADD COLUMN IF NOT EXISTS ivy_elite_tier BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE IF EXISTS student_leads
  ADD COLUMN IF NOT EXISTS lgpd_consent BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS lgpd_consent_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS lgpd_policy_version TEXT,
  ADD COLUMN IF NOT EXISTS utm_content TEXT;

ALTER TABLE IF EXISTS product_events
  ADD COLUMN IF NOT EXISTS utm_content TEXT;

ALTER TABLE IF EXISTS outbound_referral_clicks
  ADD COLUMN IF NOT EXISTS utm_content TEXT;

CREATE INDEX IF NOT EXISTS idx_institutions_partner_inuni
  ON institutions (is_partner_inuni) WHERE is_partner_inuni = true;

CREATE INDEX IF NOT EXISTS idx_product_events_utm_content
  ON product_events (utm_content) WHERE utm_content IS NOT NULL;
