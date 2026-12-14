# System Architecture & Request Flow

## End-to-End Pipeline
1. **Client Website (Host):** Loads lightweight loader script `<script src="https://bot.yourdomain.com/widget.js" data-tenant="mirante-usa" async></script>`.
2. **Edge Ingress (Cloudflare Worker):**
   - Validates `Origin` against tenant `allowed_domains` in Cloudflare KV (`TENANT_CONFIG_KV`).
   - Applies edge rate-limiting (IP + `tenant_id` sliding window) to prevent quota abuse.
3. **Session & State Management:**
   - Client generates/stores `session_id` in `localStorage`.
   - Worker fetches recent conversation window (last N turns) + current lead-capture state from Durable Object (`CHAT_SESSION_DO`) or KV.
4. **Tiered Complexity & Intent Router:**
   - **Step A (Deterministic Match):** Checks quick-reply payloads or regex/schema triggers -> returns structured UI cards directly.
   - **Step B (Edge Classifier / Workers AI):** Lightweight classifier evaluates query complexity & extracts entities (name, contact, intent) within the 10k daily Neurons free tier.
   - **Step C (Model Dispatch):**
     - Simple greetings/FAQs -> handled by Cloudflare Workers AI (e.g., Qwen/Llama/Mistral).
     - Complex qualification, RAG synthesis, or multi-step reasoning -> escalated to `gemini-2.5-flash`.
5. **RAG & Context Assembly:**
   - Fetches tenant system instructions, persona, and qualification goals from `TENANT_CONFIG_KV`.
   - Vector/keyword lookup against Supabase (`pgvector` / RPC `match_documents`) filtered by `tenant_id`.
6. **Lead Sink (Supabase + CRM Webhook):**
   - Inserts/upserts qualified lead into `leads` table (`tenant_id`, `session_id`, `name`, `contact`, `intent_summary`, `score`) asynchronously via `ctx.waitUntil()`.
   - Fires optional tenant webhook (e.g., WhatsApp API, HubSpot, GHL).

## Directory Layout (Target Repo)
```text
├── wrangler.toml
├── src/
│   ├── index.ts              # Worker entry & router (/widget.js, /api/chat, /api/config)
│   ├── middleware/
│   │   ├── cors.ts           # Dynamic Origin validation per tenant
│   │   └── rateLimit.ts      # Edge rate limiter
│   ├── services/
│   │   ├── router.ts         # Deterministic + Edge AI complexity/intent router
│   │   ├── tenant.ts         # KV + Supabase config loader with edge cache
│   │   ├── workersAi.ts      # Cloudflare Workers AI binding client
│   │   ├── gemini.ts         # Gemini REST client + tool definitions
│   │   ├── memory.ts         # Session history manager
│   │   └── leads.ts          # Lead persistence & webhook dispatcher
│   └── widget/
│       └── loader.ts         # Self-contained Shadow DOM chat UI bundle
├── schemas/
│   └── tenant.schema.json    # JSON Schema for tenant configuration
└── runbooks/
    └── deploy_and_ops.md     # Wrangler CLI & multi-tenant onboarding steps
```
