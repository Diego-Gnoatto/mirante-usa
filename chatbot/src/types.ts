export interface QuickCard {
  label: string;
  payload: string;
}

export interface TenantConfig {
  tenant_id: string;
  active: boolean;
  allowed_domains: string[];
  ui: {
    brand_name: string;
    primary_color: string;
    accent_color?: string;
    position: "bottom-right" | "bottom-left";
    welcome_message: string;
    placeholder?: string;
    quick_cards?: QuickCard[];
  };
  routing?: {
    enable_workers_ai_triage?: boolean;
    edge_fast_model?: string;
    complex_reasoning_model?: string;
  };
  agent: {
    temperature?: number;
    max_output_tokens?: number;
    tone: string;
    objective: string;
    knowledge_base_namespace?: string;
    fallback_contact?: string;
  };
  lead_capture: {
    required_fields: string[];
    webhook_url?: string;
  };
  quotas: {
    max_messages_per_session: number;
    requests_per_minute_per_ip: number;
  };
}

export type RouterTier =
  | "tier0_deterministic"
  | "tier1_workers_ai"
  | "tier2_groq"
  | "tier2_gemini_flash"
  | "tier2_fallback"
  | "quota_blocked";

export interface UniversityCardData {
  unitid: number;
  slug: string;
  inst_name: string;
  city: string;
  state_abbr: string;
  image_url: string;
  profile_url: string;
  tuition_usd: number | null;
  acceptance_rate: number | null;
  duolingo_accepted: boolean;
  intl_scholarships_available: boolean;
}

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  tier?: RouterTier;
  university_cards?: UniversityCardData[];
}

export interface CapturedLeadData {
  name?: string;
  whatsapp_or_email?: string;
  study_goal?: string;
  annual_budget_brl?: number;
  gpa_brazil?: number;
  captured_at?: string;
}

export interface ChatSessionState {
  session_id: string;
  tenant_id: string;
  message_count: number;
  turns: ChatTurn[];
  lead: CapturedLeadData;
  lead_persisted: boolean;
  updated_at: string;
}

export interface ChatRequestPayload {
  tenant_id?: string;
  session_id?: string;
  message?: string;
  payload?: string;
}

export interface ChatResponsePayload {
  ok: boolean;
  session_id: string;
  reply: string;
  tier: RouterTier;
  quick_cards?: QuickCard[];
  university_cards?: UniversityCardData[];
  lead_captured?: boolean;
  fallback_contact?: string;
  latency_ms: number;
}

export interface Env {
  ENVIRONMENT?: string;
  DEFAULT_REASONING_MODEL?: string;
  GEMINI_API_KEY?: string;
  GROQ_API_KEY?: string;
  GROQ_MODEL?: string;
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  PUBLIC_MIRANTE_CATALOG_URL?: string;
  MIRANTE_LEAD_ENDPOINT?: string;
  TENANT_CONFIG_KV?: KVNamespace;
  CHAT_SESSION_KV?: KVNamespace;
  AI?: {
    run: (model: string, inputs: Record<string, unknown>) => Promise<unknown>;
  };
  BOT_METRICS?: AnalyticsEngineDataset;
}
