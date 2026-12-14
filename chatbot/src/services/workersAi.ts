import type { Env, TenantConfig } from "../types";

export interface EdgeTriageResult {
  complexity: "simple_greeting" | "complex_rag_or_lead";
  fastReply?: string;
}

const SIMPLE_GREETING_RE =
  /^(oi|ol[áa]|bom dia|boa tarde|boa noite|tudo bem|hello|hi|obrigad[oa]|valeu)[\s!.?]*$/i;

export async function runEdgeTriage(
  message: string,
  tenant: TenantConfig,
  env: Env
): Promise<EdgeTriageResult> {
  const trimmed = message.trim();

  if (SIMPLE_GREETING_RE.test(trimmed)) {
    return {
      complexity: "simple_greeting",
      fastReply: `Olá! 👋 Eu sou o assistente da ${tenant.ui.brand_name}. Posso te ajudar com bolsas internacionais, custos reais em dólar/real e quais universidades nos EUA combinam com suas notas. Qual curso ou área você pretende estudar?`,
    };
  }

  if (env.AI && tenant.routing?.enable_workers_ai_triage) {
    try {
      const model =
        tenant.routing.edge_fast_model || "@cf/qwen/qwen1.5-7b-chat-awq";
      const aiResp = (await env.AI.run(model, {
        messages: [
          {
            role: "system",
            content:
              "Classify the user message as either SIMPLE_GREETING or COMPLEX_QUERY. Reply with only one token.",
          },
          { role: "user", content: trimmed.slice(0, 300) },
        ],
        max_tokens: 10,
      })) as { response?: string };

      if (aiResp?.response?.toUpperCase().includes("SIMPLE_GREETING")) {
        return {
          complexity: "simple_greeting",
          fastReply: `Oi! 😊 Para eu montar uma recomendação sob medida nos EUA, me conta: qual nível de ensino você busca (Graduação, Pós ou Inglês) e qual seria seu orçamento anual aproximado?`,
        };
      }
    } catch (err) {
      console.warn("[workersAi] Triage fallback to Tier 2:", err);
    }
  }

  return { complexity: "complex_rag_or_lead" };
}
