import { buildCorsHeaders, isOriginAllowed } from "./middleware/cors";
import { checkRateLimit } from "./middleware/rateLimit";
import { persistCapturedLead } from "./services/leads";
import { loadSession } from "./services/memory";
import { routeChatTurn } from "./services/router";
import {
  loadTenantConfig,
  sanitizePublicTenantConfig,
} from "./services/tenant";
import type { ChatRequestPayload, Env } from "./types";

const DEMO_HTML = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>MiranteUSA — Demo Chatbot Edge Multi-Tenant</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; margin: 0; background: #f8fafc; color: #0f172a; }
    .hero { max-width: 820px; margin: 48px auto; padding: 32px; background: #fff; border: 1px solid #e2e8f0; border-radius: 18px; box-shadow: 0 10px 30px rgba(15, 23, 42, 0.06); }
    .pill { display: inline-block; padding: 4px 12px; border-radius: 999px; background: #eff6ff; color: #0F4C81; font-weight: 700; font-size: 12px; }
    h1 { margin: 12px 0 8px 0; font-size: 28px; }
    p { color: #475569; line-height: 1.6; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-top: 20px; }
    .box { padding: 14px; border: 1px solid #e2e8f0; border-radius: 12px; background: #f8fafc; font-size: 13px; }
    .box strong { display: block; margin-bottom: 4px; color: #0F4C81; }
    @media (max-width: 720px) { .grid { grid-template-columns: 1fr; } .hero { margin: 16px; padding: 20px; } }
  </style>
</head>
<body>
  <main class="hero">
    <span class="pill">MiranteUSA V2 · Edge Lead-Gen Bot Demo</span>
    <h1>Assistente Virtual Multi-Tenant (Shadow DOM + Hybrid AI)</h1>
    <p>
      Esta página simula o site host carregando o widget isolado via
      <code>&lt;script src="/widget.js" data-tenant="mirante-usa" defer&gt;&lt;/script&gt;</code>.
      Clique no botão azul no canto inferior direito para testar:
    </p>
    <div class="grid">
      <div class="box">
        <strong>Tier 0 · Determinístico ($0)</strong>
        Clique nos botões rápidos (Bolsas, Custos, Consultor) para respostas instantâneas sem custo de LLM.
      </div>
      <div class="box">
        <strong>Tier 1 · Edge Triage</strong>
        Saudações simples ("Oi", "Bom dia") são respondidas direto no Edge dentro da cota gratuita.
      </div>
      <div class="box">
        <strong>Tier 2 · Gemini Flash + RAG</strong>
        Pergunte sobre University of Akron, USF, custos em USD/BRL ou envie seu WhatsApp para testar a captura silenciosa de lead.
      </div>
    </div>
  </main>
  <script src="/widget.js" data-tenant="mirante-usa" defer></script>
</body>
</html>`;

export interface WorkerOptions {
  widgetJs?: string;
  onTurnLog?: (entry: Record<string, unknown>) => void;
}

export function createWorkerApp(options?: WorkerOptions): ExportedHandler<Env> {
  return {
    async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
      const url = new URL(request.url);

      if (url.pathname === "/health") {
        return Response.json({ ok: true, service: "mirante-chatbot-edge" });
      }

      if (url.pathname === "/" || url.pathname === "/demo") {
        return new Response(DEMO_HTML, {
          status: 200,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        });
      }

      if (url.pathname === "/widget.js") {
        const js =
          options?.widgetJs ||
          `console.warn("[mirante-bot] Run bun run build:widget to generate widget bundle.");`;
        return new Response(js, {
          status: 200,
          headers: {
            "Content-Type": "application/javascript; charset=utf-8",
            "Cache-Control": "public, max-age=300",
          },
        });
      }

      if (url.pathname === "/api/history") {
        const tenantId = (url.searchParams.get("tenant") || "mirante-usa").trim();
        const sessionId = (url.searchParams.get("session_id") || "").trim();
        const tenant = await loadTenantConfig(tenantId, env);
        if (!tenant) {
          return Response.json({ ok: false, error: "Tenant not found" }, { status: 404 });
        }
        const corsHeaders = buildCorsHeaders(request.headers.get("Origin"), url, tenant);
        if (request.method === "OPTIONS") {
          return new Response(null, { status: 204, headers: corsHeaders });
        }
        if (!sessionId) {
          return Response.json(
            { ok: true, turns: [], lead_captured: false },
            { status: 200, headers: { ...corsHeaders, "Cache-Control": "private, no-store" } }
          );
        }
        const session = await loadSession(tenant.tenant_id, sessionId, env);
        return Response.json(
          {
            ok: true,
            session_id: session.session_id,
            turns: session.turns,
            lead_captured: session.lead_persisted,
          },
          { status: 200, headers: { ...corsHeaders, "Cache-Control": "private, no-store" } }
        );
      }

      if (url.pathname === "/api/transcribe" && request.method === "POST") {
        const groqKey = env.GROQ_API_KEY?.trim();
        if (!groqKey) {
          return Response.json(
            { ok: false, error: "Transcription provider not configured" },
            { status: 503 }
          );
        }
        try {
          const formData = await request.formData();
          const audioFile = formData.get("file");
          if (!audioFile || typeof audioFile === "string") {
            return Response.json({ ok: false, error: "Missing audio file" }, { status: 400 });
          }
          const groqForm = new FormData();
          groqForm.append("file", audioFile, "voice.webm");
          groqForm.append("model", "whisper-large-v3-turbo");
          const res = await fetch(
            "https://api.groq.com/openai/v1/audio/transcriptions",
            {
              method: "POST",
              headers: { Authorization: `Bearer ${groqKey}` },
              body: groqForm,
              signal: AbortSignal.timeout(12_000),
            }
          );
          if (!res.ok) {
            return Response.json({ ok: false, error: "Whisper failed" }, { status: 502 });
          }
          const parsed = (await res.json()) as { text?: string };
          return Response.json({ ok: true, text: (parsed.text ?? "").trim() });
        } catch {
          return Response.json({ ok: false, error: "Transcribe error" }, { status: 500 });
        }
      }

      if (url.pathname === "/api/config") {
        const tenantId = url.searchParams.get("tenant") || "mirante-usa";
        const tenant = await loadTenantConfig(tenantId, env);
        if (!tenant) {
          return Response.json({ ok: false, error: "Tenant not found" }, { status: 404 });
        }
        const corsHeaders = buildCorsHeaders(
          request.headers.get("Origin"),
          url,
          tenant
        );
        return Response.json(sanitizePublicTenantConfig(tenant), {
          status: 200,
          headers: {
            ...corsHeaders,
            "Cache-Control": "public, max-age=300",
          },
        });
      }

      if (url.pathname === "/api/chat") {
        if (request.method === "OPTIONS") {
          const tenantId = url.searchParams.get("tenant") || "mirante-usa";
          const tenant = await loadTenantConfig(tenantId, env);
          const cors = tenant
            ? buildCorsHeaders(request.headers.get("Origin"), url, tenant)
            : { "Access-Control-Allow-Origin": "*" };
          return new Response(null, { status: 204, headers: cors });
        }

        if (request.method !== "POST") {
          return Response.json({ ok: false, error: "Method not allowed" }, { status: 405 });
        }

        let body: ChatRequestPayload;
        try {
          body = (await request.json()) as ChatRequestPayload;
        } catch {
          return Response.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
        }

        const tenantId = (body.tenant_id || "mirante-usa").trim();
        const tenant = await loadTenantConfig(tenantId, env);
        if (!tenant) {
          return Response.json({ ok: false, error: "Tenant not found" }, { status: 404 });
        }

        const origin = request.headers.get("Origin");
        const corsHeaders = buildCorsHeaders(origin, url, tenant);
        if (!isOriginAllowed(origin, url, tenant)) {
          return Response.json(
            { ok: false, error: "Origin not allowed for tenant" },
            { status: 403, headers: corsHeaders }
          );
        }

        const rl = await checkRateLimit(
          request,
          tenant.tenant_id,
          tenant.quotas.requests_per_minute_per_ip,
          env
        );
        if (!rl.allowed) {
          return Response.json(
            {
              ok: false,
              error: "Rate limit exceeded",
              reply:
                "Você enviou muitas mensagens em sequência. Aguarde um instante ou fale diretamente pelo WhatsApp.",
              tier: "quota_blocked",
              fallback_contact: tenant.agent.fallback_contact,
            },
            { status: 429, headers: corsHeaders }
          );
        }

        const sessionId =
          (body.session_id || "").trim() || crypto.randomUUID();
        const session = await loadSession(tenant.tenant_id, sessionId, env);

        const result = await routeChatTurn({
          tenant,
          session,
          message: body.message ?? "",
          payload: body.payload,
          env,
        });

        if (result.newLeadToPersist) {
          const leadToSave = result.newLeadToPersist;
          ctx.waitUntil(
            persistCapturedLead({
              tenant,
              sessionId,
              lead: leadToSave,
              env,
            })
          );
        }

        if (env.BOT_METRICS) {
          ctx.waitUntil(
            Promise.resolve(
              env.BOT_METRICS.writeDataPoint({
                blobs: [tenant.tenant_id, result.response.tier],
                doubles: [
                  result.response.latency_ms,
                  result.newLeadToPersist ? 1 : 0,
                ],
                indexes: [sessionId],
              })
            )
          );
        }

        if (options?.onTurnLog) {
          options.onTurnLog({
            timestamp: new Date().toISOString(),
            session_id: sessionId,
            message: body.message ?? "",
            payload: body.payload ?? null,
            tier: result.response.tier,
            latency_ms: result.response.latency_ms,
            lead_captured: result.response.lead_captured ?? false,
            cards_count: result.response.university_cards?.length ?? 0,
            reply: result.response.reply,
          });
        }

        return Response.json(result.response, {
          status: 200,
          headers: {
            ...corsHeaders,
            "Cache-Control": "private, no-store",
          },
        });
      }

      return new Response("Not found", { status: 404 });
    },
  };
}

export default createWorkerApp();
