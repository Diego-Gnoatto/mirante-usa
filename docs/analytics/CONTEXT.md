# MiranteUSA First-Party Attribution & Executive Analytics (`docs/analytics/CONTEXT.md`)

## Goal
Provide **100% first-party, $0/mo** student attribution, verified official-website referral tracking, CRM lead management, and B2B university partner ROI reporting for CEO **Nate** — with zero third-party SaaS trackers, zero ad-blocker blind spots, and zero open-redirect exposure.

## Inputs
- **Database Schema (`supabase/migrations/005_attribution_and_analytics.sql`):**
  - `student_leads` (additive columns: `visitor_id`, `preferred_unitid`, `lead_status`, `intake_term`, `partner_contact_consent`, `last_touch_utm_source`, `last_touch_utm_medium`, `last_touch_utm_campaign`, `admin_notes`, `updated_at`)
  - `outbound_referral_clicks` (verified 302 redirects to official university `website_url`s with HMAC-signed `click_token`)
  - `product_events` (allowlisted first-party behavioral funnel events)
  - `analytics_daily_institution_stats` (daily rollup per `(stat_date, unitid)` for `profile_views`, `calculator_matches`, `leads_count`, and `outbound_clicks`)
  - `lead_university_referrals` (many-to-many join linking captured leads to matched/preferred `unitid`s with referral status)
- **Browser Attribution Bootstrap (`src/layouts/BaseLayout.astro`):**
  - Inline `<1.5 KB` script persisting anonymous `visitor_id` (`localStorage` + `mirante_vid` cookie), immutable `first_touch_utm_*`, rolling `last_touch_utm_*`, and `window.miranteTrack(eventName, payload)` via `navigator.sendBeacon('/api/track', ...)`.
- **Market Intelligence Benchmark (`.agents/product-marketing.md`):**
  - Verified **IIE Open Doors 2026** Brazil outbound mobility statistics embedded in B2B partner ROI briefs.

## Process
1. **Landing & Cross-Page Persistence:**
   - A Brazilian student or parent lands on any route (`/`, `/universidades`, `/universidade/[slug]`, `/rankings/[category]`) with or without UTM tags.
   - `BaseLayout.astro` assigns `mirante_vid`, locks `first_touch_utm_*` on first visit, updates `last_touch_utm_*` whenever UTM parameters are present, and fires `university_view` on profile loads.
2. **Behavioral Event Collection (`POST /api/track` — `src/pages/api/track.ts`):**
   - Validates incoming beacons against a strict 10-event Zod allowlist (`university_view`, `directory_filter`, `calculator_start`, `calculator_complete`, `lead_submit`, `outbound_university_click`, `compare_universities`, `whatsapp_parent_share`, `ranking_view`, `hero_featured_click`).
   - Drops automated bots and `DNT: 1` requests cleanly, writes to `product_events`, and atomically increments `analytics_daily_institution_stats`.
3. **Calculator Attribution & Family Viral Loop (`MatchWizard.astro` + `POST /api/lead`):**
   - When submitting on `/calculadora`, `MatchWizard.astro` attaches persisted `visitor_id`, `first_touch_utm_*`, `last_touch_utm_*`, `preferred_unitid` (from `?unitid=`), `intake_term`, and `partner_contact_consent`.
   - `POST /api/lead` records the lead in `student_leads`, sets the `mirante_lid` cookie, populates `lead_university_referrals` for top matched schools, increments daily `leads_count` / `calculator_matches`, and unlocks a 1-click **"Enviar meu plano para meus pais no WhatsApp"** action (`whatsapp_parent_share`).
4. **Verified Outbound Official-Website Redirect (`GET /r/[slug]` — `src/pages/r/[slug].ts`):**
   - Looks up `slug` strictly in PostgreSQL `institutions` and reads ONLY the verified `website_url` column (never accepting arbitrary redirect URLs from query parameters).
   - Mints an HMAC-signed `click_token`, logs `outbound_referral_clicks` (linking `visitor_id` and `mirante_lid` when present), increments `analytics_daily_institution_stats.outbound_clicks`, appends `utm_source=miranteusa&utm_medium=referral`, and responds `302 Found` (`Cache-Control: private, no-store`).
5. **Executive Review & Weekly Digest:**
   - Nate inspects KPIs, channel attribution funnels, university demand leaderboards, and named university leads at `/admin/dashboard` (updating lead status via `PATCH /api/admin/leads/[id]`).
   - Before B2B admissions calls, Nate opens `/admin/partner-report/[slug]` and exports/prints an English PDF ROI brief combining live MiranteUSA funnel demand with IIE Open Doors 2026 Brazil benchmarks.
   - `GET/POST /api/cron/weekly-digest` compiles Monday 7-day performance and dispatches via Resend HTTP API when `RESEND_API_KEY` + `NATE_DIGEST_EMAIL` are configured (or returns the structured JSON digest safely when unconfigured).

## Outputs
- **CEO Executive Dashboard:** `/admin/dashboard` (HMAC session-protected, `private, no-store`).
- **English B2B Partner ROI Brief:** `/admin/partner-report/[slug]` (`@media print` PDF-ready executive report for U.S. Admissions Directors).
- **CRM Status Mutation & Digest APIs:** `PATCH /api/admin/leads/[id]` and `/api/cron/weekly-digest`.
