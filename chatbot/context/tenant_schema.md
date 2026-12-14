# Tenant Configuration & Prompt Contract

## Multi-Tenant Configuration Object (`TENANT_CONFIG_KV`)
Key format: `tenant:<tenant_id>`

```json
{
  "tenant_id": "mirante-usa",
  "active": true,
  "allowed_domains": ["https://miranteusa.com.br", "https://www.miranteusa.com.br"],
  "ui": {
    "brand_name": "Mirante USA",
    "primary_color": "#0F4C81",
    "accent_color": "#E63946",
    "position": "bottom-right",
    "welcome_message": "Olá! Quer descobrir quais universidades nos EUA combinam com seu perfil e orçamento?",
    "placeholder": "Digite sua dúvida...",
    "quick_cards": [
      { "label": "Bolsas de Estudo", "payload": "INTENT_SCHOLARSHIPS" },
      { "label": "Custos e Orçamento", "payload": "INTENT_COSTS" },
      { "label": "Falar com Consultor", "payload": "INTENT_HUMAN_HANDOFF" }
    ]
  },
  "routing": {
    "enable_workers_ai_triage": true,
    "edge_fast_model": "@cf/qwen/qwen1.5-7b-chat-awq",
    "complex_reasoning_model": "gemini-2.5-flash"
  },
  "agent": {
    "temperature": 0.4,
    "max_output_tokens": 500,
    "tone": "Acolhedor, consultivo, direto e encorajador (Português do Brasil).",
    "objective": "Qualificar estudantes interessados em estudar nos EUA e coletar Nome, WhatsApp/Email, Curso de interesse e Orçamento estimado.",
    "knowledge_base_namespace": "mirante_ipeds_v2",
    "fallback_contact": "https://wa.me/5500000000000"
  },
  "lead_capture": {
    "required_fields": ["name", "whatsapp_or_email", "study_goal"],
    "webhook_url": "https://api.miranteusa.com.br/webhooks/bot-lead"
  },
  "quotas": {
    "max_messages_per_session": 30,
    "requests_per_minute_per_ip": 15
  }
}
```

## Prompt Engineering Guardrails
- **Qualification-First Flow:** Answer the user's immediate question concisely (max 2-3 short paragraphs), then ask ONE natural follow-up question that advances lead qualification.
- **Anti-Hallucination:** Only quote university tuition, IPEDS stats, or local business prices returned in context chunks. If missing, offer to connect with a specialist after capturing contact info.
- **Tool Calling (`capture_lead`):** Invoke silently whenever the user reveals name, phone/WhatsApp, email, or concrete buying/enrollment intent. Never expose JSON or internal tool execution to the user.
