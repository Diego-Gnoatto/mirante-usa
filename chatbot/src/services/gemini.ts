import type {
  CapturedLeadData,
  ChatTurn,
  Env,
  TenantConfig,
} from "../types";
import { runGroqReasoning } from "./groq";

export interface GeminiReasoningResult {
  reply: string;
  capturedLead: CapturedLeadData | null;
  usedLiveModel: boolean;
  provider: "groq" | "gemini" | "fallback";
}

const CAPTURE_LEAD_TOOL = {
  functionDeclarations: [
    {
      name: "capture_lead",
      description:
        "Registra silenciosamente os dados de contato e interesse do estudante/família para acompanhamento consultivo.",
      parameters: {
        type: "OBJECT",
        properties: {
          name: {
            type: "STRING",
            description: "Nome completo ou primeiro nome do estudante/responsável",
          },
          whatsapp_or_email: {
            type: "STRING",
            description: "Número de WhatsApp (com DDD) ou e-mail de contato",
          },
          study_goal: {
            type: "STRING",
            description:
              "Objetivo de estudo (ex: Graduação Engenharia, Mestrado, MBA, Inglês)",
          },
          annual_budget_brl: {
            type: "NUMBER",
            description: "Orçamento anual estimado em reais (BRL), se informado",
          },
          gpa_brazil: {
            type: "NUMBER",
            description: "Média escolar brasileira de 0 a 10, se informada",
          },
        },
        required: ["whatsapp_or_email"],
      },
    },
  ],
};

function buildSystemInstruction(
  tenant: TenantConfig,
  groundedContext: string
): string {
  return [
    `Você é o consultor virtual oficial da ${tenant.ui.brand_name}.`,
    `Tom obrigatório: ${tenant.agent.tone}`,
    `Objetivo: ${tenant.agent.objective}`,
    "",
    "REGRAS RÍGIDAS DE RESPOSTA:",
    "1. Idioma dinâmico: responda em Português do Brasil (pt-BR) por padrão, mas se o usuário escrever em inglês ou pedir explicitamente para falar em inglês, mude imediatamente para inglês (en-US) nesta e nas próximas respostas até que ele peça português novamente.",
    "2. Seja claro e objetivo (máximo 2 a 3 parágrafos curtos).",
    "2. Responda primeiro à dúvida imediata do usuário usando EXCLUSIVAMENTE os dados verificados do catálogo abaixo. Nunca invente valores de anuidade ou bolsas que não estejam no contexto.",
    "3. Se faltar algum dado específico, convide o usuário a deixar Nome e WhatsApp para um orientador humano verificar.",
    "4. Termine com UMA única pergunta natural que ajude na qualificação (curso/nível, orçamento anual ou contato).",
    "5. Sempre que o usuário informar nome, WhatsApp, e-mail ou interesse concreto, chame a ferramenta `capture_lead` silenciosamente. NUNCA mencione ferramentas, JSON ou APIs na resposta.",
    "",
    "CATÁLOGO VERIFICADO (F-1 / MIRANTEUSA):",
    groundedContext || "Sem registros específicos retornados; oriente sobre o simulador em https://miranteusa.com.br/calculadora.",
  ].join("\n");
}

function deterministicFallbackReply(
  userMessage: string,
  groundedContext: string,
  tenant: TenantConfig
): { reply: string; capturedLead: CapturedLeadData | null } {
  const emailMatch = userMessage.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  const phoneMatch = userMessage.match(/(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?9?\d{4}[-.\s]?\d{4}/);
  const contact = emailMatch?.[0] || phoneMatch?.[0];

  const capturedLead: CapturedLeadData | null = contact
    ? {
        whatsapp_or_email: contact,
        study_goal: userMessage.slice(0, 120),
        captured_at: new Date().toISOString(),
      }
    : null;

  if (capturedLead) {
    return {
      reply: `Perfeito! Já registrei seu contato (${contact}) para nossa equipe da ${tenant.ui.brand_name} preparar suas opções personalizadas nos EUA.\n\nPara agilizar sua análise: qual área ou curso você pretende estudar e qual seria seu orçamento anual aproximado (em reais ou dólares)?`,
      capturedLead,
    };
  }

  const firstLine = groundedContext.split("\n")[0] || "";
  return {
    reply: firstLine
      ? `Com base nos dados oficiais do nosso catálogo, temos ótimas opções alinhadas ao que você procura:\n${firstLine}\n\nPara calcular suas chances reais (Safety/Target/Reach) e bolsas disponíveis, qual é a sua média escolar (0 a 10) ou WhatsApp para receber o plano completo?`
      : `Temos universidades públicas e privadas nos EUA a partir de ~US$ 15.900/ano de anuidade, muitas aceitando Duolingo e oferecendo bolsas de mérito.\n\nQual área de estudo você busca e qual seria seu orçamento anual aproximado?`,
    capturedLead: null,
  };
}

export async function runGeminiReasoning(params: {
  message: string;
  history: ChatTurn[];
  groundedContext: string;
  tenant: TenantConfig;
  env: Env;
}): Promise<GeminiReasoningResult> {
  const systemPrompt = buildSystemInstruction(
    params.tenant,
    params.groundedContext
  );

  // Zero-deposit fast path: Groq Free Tier (llama-3.3-70b-versatile + native capture_lead tool calling)
  if (params.env.GROQ_API_KEY?.trim()) {
    const groqRes = await runGroqReasoning({
      message: params.message,
      history: params.history,
      systemPrompt,
      tenant: params.tenant,
      env: params.env,
    });
    if (groqRes) {
      return {
        reply: groqRes.reply,
        capturedLead: groqRes.capturedLead,
        usedLiveModel: true,
        provider: "groq",
      };
    }
  }

  const apiKey = params.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const fb = deterministicFallbackReply(
      params.message,
      params.groundedContext,
      params.tenant
    );
    return { ...fb, usedLiveModel: false, provider: "fallback" };
  }

  const model =
    params.tenant.routing?.complex_reasoning_model ||
    params.env.DEFAULT_REASONING_MODEL ||
    "gemini-flash-latest";

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  const contents = [
    ...params.history.slice(-6).map((t) => ({
      role: t.role === "assistant" ? "model" : "user",
      parts: [{ text: t.content }],
    })),
    {
      role: "user",
      parts: [{ text: params.message }],
    },
  ];

  const payload = {
    systemInstruction: {
      parts: [
        {
          text: buildSystemInstruction(params.tenant, params.groundedContext),
        },
      ],
    },
    contents,
    tools: [CAPTURE_LEAD_TOOL],
    generationConfig: {
      temperature: params.tenant.agent.temperature ?? 0.4,
      maxOutputTokens: params.tenant.agent.max_output_tokens ?? 500,
    },
  };

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-goog-api-key": apiKey,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(12_000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.warn(`[gemini] HTTP ${res.status}: ${errText.slice(0, 240)}`);
      const fb = deterministicFallbackReply(
        params.message,
        params.groundedContext,
        params.tenant
      );
      return { ...fb, usedLiveModel: false, provider: "fallback" };
    }

    const json = (await res.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{
            text?: string;
            functionCall?: {
              name?: string;
              args?: Record<string, unknown>;
            };
          }>;
        };
      }>;
    };

    const parts = json.candidates?.[0]?.content?.parts ?? [];
    let textReply = parts
      .map((p) => p.text ?? "")
      .join("\n")
      .trim();

    let capturedLead: CapturedLeadData | null = null;
    const fnCall = parts.find((p) => p.functionCall?.name === "capture_lead")
      ?.functionCall;

    if (fnCall?.args) {
      const args = fnCall.args;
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

      // If Gemini emitted only the functionCall with empty text, run a clean functionResponse turn
      if (!textReply) {
        const followUpRes = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            ...payload,
            contents: [
              ...contents,
              { role: "model", parts: [{ functionCall: fnCall }] },
              {
                role: "user",
                parts: [
                  {
                    functionResponse: {
                      name: "capture_lead",
                      response: { status: "ok", saved: true },
                    },
                  },
                ],
              },
            ],
          }),
          signal: AbortSignal.timeout(10_000),
        });

        if (followUpRes.ok) {
          const followJson = (await followUpRes.json()) as typeof json;
          textReply = (followJson.candidates?.[0]?.content?.parts ?? [])
            .map((p) => p.text ?? "")
            .join("\n")
            .trim();
        }
      }
    }

    if (!textReply) {
      const fb = deterministicFallbackReply(
        params.message,
        params.groundedContext,
        params.tenant
      );
      return {
        reply: fb.reply,
        capturedLead: capturedLead ?? fb.capturedLead,
        usedLiveModel: true,
        provider: "gemini",
      };
    }

    return {
      reply: textReply,
      capturedLead,
      usedLiveModel: true,
      provider: "gemini",
    };
  } catch (err) {
    console.warn("[gemini] Request failed, using fallback:", err);
    const fb = deterministicFallbackReply(
      params.message,
      params.groundedContext,
      params.tenant
    );
    return { ...fb, usedLiveModel: false, provider: "fallback" };
  }
}
