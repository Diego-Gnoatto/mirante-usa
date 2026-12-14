# Analytics, Podcast UTMs & LGPD Context

- **First-Party Telemetry:** `BaseLayout.astro` + `POST /api/track` (`page_view`, `diagnostico_submit`, `chat_open`, `whatsapp_share`).
- **Podcast UTM Contract:**
  - `utm_source=podcast`
  - `utm_medium=youtube | instagram | tiktok | spotify | qr`
  - `utm_campaign=ep-001-...` (episode slug)
  - `utm_content=hook-a | cut-b | ...` (format/hook)
- **QR Generator:** `scripts/generate-podcast-qr.ts` outputs `public/qr/` SVGs + `utm_content` links.
- **Admin Dashboard:** `/admin/dashboard` renders Episode × Format rollups (`utm_campaign × utm_content`) and 1-click **"Copiar Pacote do Aluno"**.
- **LGPD Compliance:** Art. 14/15/18/33 — unchecked-by-default consent on Diagnostic Wizard Stage 3; `/privacidade` and `/termos` routes live.
- **CRM Outbox:** `crm_outbox` table + graceful no-op when `GHL_WEBHOOK_URL` is unset (zero dropped leads).

## Do NOT load:
- `docs/private/`
- `docs/presentations/`
- `chatbot/`

## Check
- `POST /api/track` accepts `utm_content` and persists `page_view` without errors.
- `POST /api/diagnostic-profile` updates `diagnostic_profiles` so `Matches Calc.` KPI increments from `0`.
