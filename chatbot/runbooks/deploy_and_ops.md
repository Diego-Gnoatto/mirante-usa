# Deployment, Onboarding & Cost Governance Runbook

## 1. Local Setup & Wrangler Commands
```bash
# Install dependencies & authenticate Cloudflare
npm install
npx wrangler login

# Create KV namespace for multi-tenant configs
npx wrangler kv namespace create TENANT_CONFIG_KV

# Set encrypted secrets (never commit to git)
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put SUPABASE_URL
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY

# Run local edge simulation
npx wrangler dev

# Deploy to production edge
npx wrangler deploy
```

## 2. Onboarding a New Client (SaaS Productization)
1. Create JSON config adhering to `schemas/tenant.schema.json`.
2. Upload config to KV:
   ```bash
   npx wrangler kv key put --binding=TENANT_CONFIG_KV "tenant:client-slug" --path=./tenants/client-slug.json
   ```
3. Ingest client FAQ/catalog docs into Supabase `documents` table tagged with `tenant_id = 'client-slug'`.
4. Deliver `<script>` embed tag to client.

## 3. Cost Control & Multi-Client Dashboard
- **Free Tier Optimization:** Route simple intent checks and basic greetings through Workers AI (10,000 Neurons/day included) and deterministic cards before invoking Gemini Flash.
- **Edge Metering:** Log `{ tenant_id, route_tier, prompt_tokens, completion_tokens, latency_ms, lead_captured }` per request to Cloudflare Analytics Engine (`WRITE_DATA_POINT`) or Supabase `usage_logs`.
- **Dashboard Aggregation:** Query Cloudflare GraphQL Analytics API + Supabase `usage_logs` to display per-client token spend, conversation volume, and CPL (Cost Per Lead) in a centralized admin panel.
- **Hard Circuit Breakers:** Enforce `max_messages_per_session` at the Worker layer before calling any LLM API to guarantee zero runaway billing.
