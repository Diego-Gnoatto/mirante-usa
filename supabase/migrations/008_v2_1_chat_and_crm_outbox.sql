-- 008_v2_1_chat_and_crm_outbox.sql
-- Strictly additive V2.1 tables for AI Concierge sessions, GHL CRM outbox, and Diagnostic Wizard profiles.

CREATE TABLE IF NOT EXISTS chat_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visitor_id TEXT,
  language TEXT NOT NULL DEFAULT 'pt-BR',
  messages JSONB NOT NULL DEFAULT '[]'::jsonb,
  message_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chat_sessions_visitor_id
  ON chat_sessions (visitor_id);

CREATE TABLE IF NOT EXISTS crm_outbox (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id UUID,
  destination TEXT NOT NULL DEFAULT 'gohighlevel',
  payload JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_crm_outbox_status
  ON crm_outbox (status, created_at);

CREATE TABLE IF NOT EXISTS diagnostic_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visitor_id TEXT NOT NULL,
  gpa_brazil NUMERIC(4,2),
  annual_budget_brl INTEGER,
  english_level TEXT,
  matched_unitids INTEGER[] NOT NULL DEFAULT '{}',
  lens TEXT NOT NULL DEFAULT 'student',
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  utm_content TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_diagnostic_profiles_visitor_id
  ON diagnostic_profiles (visitor_id, created_at DESC);
