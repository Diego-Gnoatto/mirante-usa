# Ops & Infrastructure Context

- **Owner:** Diego (Tech & Ops) & CEO Nate Carden.
- **Branches:** `main` = Live V1 (`miranteusa.com.br`, untouched); `feat/v2-1-staging` = V2.1 Vercel Preview (`noindex`).
- **Vercel Project:** `prj_l0vojEyviEEIlFnLkHRLSSNR4uHm` (Env vars synced to `Preview` only; never mutate `Production`).
- **Supabase Project:** `vbnnyuvcdqxqapbicqhj` (`DATABASE_URL` over `:5432`; disconnect VPN if `ECONNREFUSED`).
- **Migrations:** Tracked via SHA-256 `schema_migrations` in `scripts/migrate.ts`. All migrations (`001`–`008`) are strictly additive.
- **ETL & Catalog:** `scripts/curated-unitids.ts` (`68` schools: `12/12` InUni, `8/8` Ivies, `3` Alabama). `scripts/ipeds-client.ts` batches `<=25` UNITIDs per request. `SCORECARD_API_KEY=DEMO_KEY` (`<=30 req/hr`).
- **AI Concierge:** Astro SSR `/api/chat-stream` (Gemini primary -> Groq fallback -> deterministic SQL fallback; `15 req/min`, 30-msg session cap).

## Do NOT load:
- `docs/private/`
- `docs/presentations/`
- `chatbot/`

## Check
- `bun run migrate` exits `0` twice idempotently.
- `bun run check` (`astro check`) + `bun test` + `bun run build` all pass.
- Dev/preview server MUST probe free port `>=4323` (never `4321`).
