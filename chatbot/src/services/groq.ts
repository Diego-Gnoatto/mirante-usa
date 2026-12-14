import type {
  CapturedLeadData,
  ChatTurn,
  Env,
  TenantConfig,
} from "../types";

export interface GroqReasoningResult {
  reply: string;
  capturedLead: CapturedLeadData | null;
  promptTokens: number;
  completionTokens: number;
}

const GROQ_CAPTURE_LEAD_TOOL = {
  type: "function",
  function: {
    name: "capture_lead",
    description:
      "Registra silenciosamente os dados de contato e interesse do estudante/família para acompanhamento consultivo.",
    parameters: {
      type: "object",
      properties: {
        name: { type: "string", description: "Nome do estudante ou responsável" },
        whatsapp_or_email: {
          type: "string",
          description: "WhatsApp com DDD ou e-mail",
        },
        study_goal: {
          type: "string",
          description: "Curso, nível ou objetivo de estudo nos EUA",
        },
        annual_budget_brl: {
          type: "number",
          description: "Orçamento anual estimado em reais (BRL)",
        },
        gpa_brazil: {
          type: "number",
          description: "Média escolar brasileira (0 a 10)",
        },
      },
      required: ["whatsapp_or_email"],
    },
  },
};

export async function runGroqReasoning(params: {
  message: string;
  history: ChatTurn[];
  systemPrompt: string;
  tenant: TenantConfig;
  env: Env;
}): Promise<GroqReasoningResult | null> {
  const apiKey = params.env.GROQ_API_KEY?.trim();
  if (!apiKey) return null;

  const model = params.env.GROQ_MODEL?.trim() || "openai/gpt-oss-120b";
  const messages = [
    { role: "system", content: params.systemPrompt },
    ...params.history.slice(-6).map((t) => ({
      role: t.role,
      content: t.content,
    })),
    { role: "user", content: params.message },
  ];

  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        tools: [GROQ_CAPTURE_LEAD_TOOL],
        tool_choice: "auto",
        temperature: params.tenant.agent.temperature ?? 0.4,
        max_tokens: Math.max(1200, params.tenant.agent.max_output_tokens ?? 500),
      }),
      signal: AbortSignal.timeout(12_000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.warn(`[groq] HTTP ${res.status}: ${errText.slice(0, 200)}`);
      return null;
    }

    const data = (await res.json()) as {
      choices?: Array<{
        message?: {
          content?: string | null;
          tool_calls?: Array<{
            id?: string;
            function?: { name?: string; arguments?: string };
          }>;
        };
      }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };

    const msg = data.choices?.[0]?.message;
    let reply = (msg?.content ?? "").trim();
    let capturedLead: CapturedLeadData | null = null;
    const promptTokens = data.usage?.prompt_tokens ?? 0;
    const completionTokens = data.usage?.completion_tokens ?? 0;

    const leadCall = msg?.tool_calls?.find(
      (tc) => tc.function?.name === "capture_lead"
    );
    if (leadCall?.function?.arguments) {
      try {
        const args = JSON.parse(leadCall.function.arguments) as Record<
          string,
          unknown
        >;
        capturedLead = {
          name: typeof args.name === "string" ? args.name.trim() : undefined,
          whatsapp_or_email:
            typeof args.whatsapp_or_email === "string"
              ? args.whatsapp_or_email.trim()
              : undefined,
          study_goal:
            typeof args.study_goal === "string"
              ? args.study_goal.trim()
              : undefined,
          annual_budget_brl:
            typeof args.annual_budget_brl === "number"
              ? args.annual_budget_brl
              : undefined,
          gpa_brazil:
            typeof args.gpa_brazil === "number" ? args.gpa_brazil : undefined,
          captured_at: new Date().toISOString(),
        };
      } catch {
        // Ignore malformed tool args
      }

      if (!reply && leadCall.id) {
        const followRes = await fetch(
          "https://api.groq.com/openai/v1/chat/completions",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
              model,
              messages: [
                ...messages,
                msg,
                {
                  role: "tool",
                  tool_call_id: leadCall.id,
                  content: JSON.stringify({ status: "ok", saved: true }),
                },
              ],
              temperature: params.tenant.agent.temperature ?? 0.4,
              max_tokens: params.tenant.agent.max_output_tokens ?? 500,
            }),
            signal: AbortSignal.timeout(10_000),
          }
        );
        if (followRes.ok) {
          const followData = (await followRes.json()) as typeof data;
          reply = (followData.choices?.[0]?.message?.content ?? "").trim();
        }
      }
    }

    if (!reply) return null;
    return { reply, capturedLead, promptTokens, completionTokens };
  } catch (err) {
    console.warn("[groq] Request failed:", err);
    return null;
  }
}
