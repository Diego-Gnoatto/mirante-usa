# Agent Context & System Rules (ICM Root)

## Project Identity
- **Product:** White-Label AI Lead-Gen Chatbot Engine (Pilot: Mirante USA V2; Target: Local Business SaaS).
- **Architecture:** Edge-first Serverless Multi-Tenant via Cloudflare Workers + Workers AI (System 1 Routing) + Gemini Flash (System 2 Reasoning) + Supabase.
- **Primary Objective:** Qualify inbound visitors, capture contact leads (name, email/WhatsApp, intent), and answer domain queries using dynamic tenant context with minimal token cost.

## Runtime & Technical Constraints
1. **Cloudflare Workers (V8 Isolates):**
   - NO Node.js-specific APIs (`fs`, `path`, `child_process`, native TCP sockets). Use Web Standard APIs (`fetch`, `Request`, `Response`, `crypto.subtle`, `ReadableStream`).
   - Strict CPU time limits; offload long tasks (lead persistence, CRM webhooks, analytics logging) to `ctx.waitUntil()`.
   - Stateless execution: persist session state in Cloudflare Durable Objects or KV with TTL.
2. **Multi-Tenant Isolation:**
   - NEVER hardcode API keys, tenant prompts, or Supabase credentials.
   - Resolve tenant configuration dynamically per request via `Origin` header or `client_id` token mapped to KV/Supabase config.
3. **Hybrid Inference Routing (Tiered Intelligence):**
   - **Tier 0 (Deterministic):** Exact intent/FAQ/menu triggers return instant UI cards/widgets without LLM cost.
   - **Tier 1 (Edge Classification & Fast Responses):** Use Cloudflare Workers AI free tier (10,000 Neurons/day) for intent routing, entity extraction, and simple conversational turns.
   - **Tier 2 (Deep Reasoning & Complex RAG):** Escalate complex multi-turn qualification, nuanced domain queries, and structured lead extraction to `gemini-2.5-flash`.

## ICM Routing Directives (Load On-Demand)
Read specific context modules before modifying corresponding subsystems:
- Architecture & Tiered Routing Flow -> `context/architecture.md`
- Tenant Schema & Prompt Rules -> `context/tenant_schema.md`
- Embed Widget & UI Customization -> `context/widget_embed.md`
- Deployment & Cost Governance -> `runbooks/deploy_and_ops.md`
