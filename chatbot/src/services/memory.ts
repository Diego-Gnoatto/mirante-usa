import type { ChatSessionState, ChatTurn, Env } from "../types";

const localSessions = new Map<string, ChatSessionState>();
const SESSION_TTL_SECONDS = 2_592_000; // 30 days cross-visit persistence

function createEmptySession(
  sessionId: string,
  tenantId: string
): ChatSessionState {
  return {
    session_id: sessionId,
    tenant_id: tenantId,
    message_count: 0,
    turns: [],
    lead: {},
    lead_persisted: false,
    updated_at: new Date().toISOString(),
  };
}

export async function loadSession(
  tenantId: string,
  sessionId: string,
  env: Env
): Promise<ChatSessionState> {
  const key = `sess:${tenantId}:${sessionId}`;

  if (env.CHAT_SESSION_KV) {
    try {
      const stored = await env.CHAT_SESSION_KV.get<ChatSessionState>(key, {
        type: "json",
      });
      if (stored) {
        localSessions.set(key, stored);
        return stored;
      }
    } catch (err) {
      console.warn("[memory] KV read failed:", err);
    }
  }

  return localSessions.get(key) ?? createEmptySession(sessionId, tenantId);
}

export async function saveSession(
  state: ChatSessionState,
  env: Env,
  maxTurnsToKeep = 12
): Promise<void> {
  const key = `sess:${state.tenant_id}:${state.session_id}`;
  const trimmed: ChatSessionState = {
    ...state,
    turns: state.turns.slice(-maxTurnsToKeep),
    updated_at: new Date().toISOString(),
  };

  if (env.CHAT_SESSION_KV) {
    await env.CHAT_SESSION_KV.put(key, JSON.stringify(trimmed), {
      expirationTtl: SESSION_TTL_SECONDS,
    });
    return;
  }

  localSessions.set(key, trimmed);
}

export function appendTurn(
  state: ChatSessionState,
  turn: ChatTurn,
  incrementCount: boolean
): ChatSessionState {
  return {
    ...state,
    message_count: incrementCount ? state.message_count + 1 : state.message_count,
    turns: [...state.turns, turn],
  };
}
