import type {
  CapturedLeadData,
  ChatResponsePayload,
  ChatSessionState,
  Env,
  QuickCard,
  RouterTier,
  TenantConfig,
} from "../types";
import { runGeminiReasoning } from "./gemini";
import { appendTurn, saveSession } from "./memory";
import {
  extractCardsMentionedInReply,
  getFullCatalogIndexText,
  retrieveGroundedMatches,
} from "./rag";
import { runEdgeTriage } from "./workersAi";

export interface RouteExecutionOutput {
  response: ChatResponsePayload;
  updatedSession: ChatSessionState;
  newLeadToPersist: CapturedLeadData | null;
}

const TIER0_CARDS: Record<
  string,
  { reply: string; quick_cards: QuickCard[] }
> = {
  INTENT_SCHOLARSHIPS: {
    reply:
      "Muitas universidades americanas oferecem bolsas de mérito internacionais de US$ 5.000 a US$ 18.000/ano já na admissão, sem exigir CSS Profile.\n\nPor exemplo, a University of Akron (OH) e a University of South Florida (FL) avaliam candidatos brasileiros automaticamente com base no histórico escolar e aceitam Duolingo.\n\nQual é a sua média aproximada no ensino médio (0 a 10) para eu indicar as melhores opções?",
    quick_cards: [
      { label: "Custos e Orçamento", payload: "INTENT_COSTS" },
      { label: "Falar com Consultor", payload: "INTENT_HUMAN_HANDOFF" },
    ],
  },
  INTENT_COSTS: {
    reply:
      "O custo total anual (anuidade + moradia + alimentação) varia bastante por região: em cidades universitárias acessíveis como Akron (Ohio), fica em torno de US$ 28.000/ano antes de bolsas; já em grandes centros privados pode passar de US$ 75.000/ano.\n\nQual seria o orçamento anual aproximado da sua família (em R$ ou US$)?",
    quick_cards: [
      { label: "Bolsas de Estudo", payload: "INTENT_SCHOLARSHIPS" },
      { label: "Falar com Consultor", payload: "INTENT_HUMAN_HANDOFF" },
    ],
  },
  INTENT_HUMAN_HANDOFF: {
    reply:
      "Com certeza! Você pode continuar por aqui mesmo me enviando seu **Nome + WhatsApp** (e o curso desejado) para um orientador entrar em contato, ou chamar direto no nosso WhatsApp oficial.\n\nComo prefere enviar seu contato agora?",
    quick_cards: [
      { label: "Bolsas de Estudo", payload: "INTENT_SCHOLARSHIPS" },
      { label: "Custos e Orçamento", payload: "INTENT_COSTS" },
    ],
  },
};

export async function routeChatTurn(params: {
  tenant: TenantConfig;
  session: ChatSessionState;
  message: string;
  payload?: string;
  env: Env;
}): Promise<RouteExecutionOutput> {
  const startedAt = Date.now();
  const { tenant, session, message, payload, env } = params;

  // Hard circuit breaker BEFORE any LLM invocation
  if (session.message_count >= tenant.quotas.max_messages_per_session) {
    const quotaReply =
      "Você atingiu o limite de mensagens desta sessão de demonstração. Para continuar gratuitamente com um orientador humano, clique no botão do WhatsApp abaixo.";
    return {
      response: {
        ok: true,
        session_id: session.session_id,
        reply: quotaReply,
        tier: "quota_blocked",
        fallback_contact: tenant.agent.fallback_contact,
        latency_ms: Date.now() - startedAt,
      },
      updatedSession: session,
      newLeadToPersist: null,
    };
  }

  const userDisplayText =
    message.trim() ||
    tenant.ui.quick_cards?.find((c) => c.payload === payload)?.label ||
    payload ||
    "";

  let workingSession = appendTurn(
    session,
    {
      role: "user",
      content: userDisplayText,
      timestamp: new Date().toISOString(),
    },
    true
  );

  // Tier 0: Deterministic Quick-Reply Card match ($0 LLM cost)
  if (payload && TIER0_CARDS[payload]) {
    const match = TIER0_CARDS[payload];
    const showCards = payload === "INTENT_SCHOLARSHIPS" || payload === "INTENT_COSTS";
    const ragForCards = showCards
      ? await retrieveGroundedMatches(
          payload === "INTENT_SCHOLARSHIPS" ? "bolsas akron florida" : "akron barato",
          env,
          2
        )
      : null;

    workingSession = appendTurn(
      workingSession,
      {
        role: "assistant",
        content: match.reply,
        timestamp: new Date().toISOString(),
        tier: "tier0_deterministic",
        university_cards: ragForCards?.cards,
      },
      false
    );
    await saveSession(workingSession, env);
    return {
      response: {
        ok: true,
        session_id: workingSession.session_id,
        reply: match.reply,
        tier: "tier0_deterministic",
        quick_cards: match.quick_cards,
        university_cards: ragForCards?.cards,
        lead_captured: workingSession.lead_persisted,
        latency_ms: Date.now() - startedAt,
      },
      updatedSession: workingSession,
      newLeadToPersist: null,
    };
  }

  // Tier 1: Edge Triage (Workers AI / zero-cost greeting classifier)
  const triage = await runEdgeTriage(userDisplayText, tenant, env);
  if (triage.complexity === "simple_greeting" && triage.fastReply) {
    workingSession = appendTurn(
      workingSession,
      {
        role: "assistant",
        content: triage.fastReply,
        timestamp: new Date().toISOString(),
        tier: "tier1_workers_ai",
      },
      false
    );
    await saveSession(workingSession, env);
    return {
      response: {
        ok: true,
        session_id: workingSession.session_id,
        reply: triage.fastReply,
        tier: "tier1_workers_ai",
        quick_cards: tenant.ui.quick_cards,
        lead_captured: workingSession.lead_persisted,
        latency_ms: Date.now() - startedAt,
      },
      updatedSession: workingSession,
      newLeadToPersist: null,
    };
  }

  // Tier 2: Full-Catalog Semantic Reasoning + Dynamic Card Resolution
  const { catalog, indexText } = await getFullCatalogIndexText(env);
  const returningLeadHint =
    session.lead?.name || session.lead?.whatsapp_or_email
      ? `\n\nMEMÓRIA DO VISITANTE RETORNANDO: Nome=${session.lead.name ?? "não informado"}, Contato já registrado=${session.lead.whatsapp_or_email ?? "sim"}, Objetivo=${session.lead.study_goal ?? "em definição"}. Continue a conversa naturalmente sem pedir o contato novamente.`
      : "";
  const geminiResult = await runGeminiReasoning({
    message: userDisplayText,
    history: session.turns,
    groundedContext: `${indexText}${returningLeadHint}`,
    tenant,
    env,
  });

  // Dynamically resolve cards for whichever universities the LLM actually recommended
  const resolvedCards = extractCardsMentionedInReply(
    geminiResult.reply,
    catalog,
    3
  );

  const mergedLead: CapturedLeadData = {
    ...workingSession.lead,
    ...(geminiResult.capturedLead ?? {}),
  };
  const hasNewLead = Boolean(
    geminiResult.capturedLead?.whatsapp_or_email &&
      !workingSession.lead_persisted
  );

  workingSession = {
    ...workingSession,
    lead: mergedLead,
    lead_persisted: workingSession.lead_persisted || hasNewLead,
  };

  const tier: RouterTier =
    geminiResult.provider === "groq"
      ? "tier2_groq"
      : geminiResult.provider === "gemini"
        ? "tier2_gemini_flash"
        : "tier2_fallback";
  workingSession = appendTurn(
    workingSession,
    {
      role: "assistant",
      content: geminiResult.reply,
      timestamp: new Date().toISOString(),
      tier,
      university_cards: resolvedCards,
    },
    false
  );
  await saveSession(workingSession, env);

  return {
    response: {
      ok: true,
      session_id: workingSession.session_id,
      reply: geminiResult.reply,
      tier,
      university_cards: resolvedCards,
      lead_captured: workingSession.lead_persisted,
      fallback_contact: tenant.agent.fallback_contact,
      latency_ms: Date.now() - startedAt,
    },
    updatedSession: workingSession,
    newLeadToPersist: hasNewLead ? mergedLead : null,
  };
}
