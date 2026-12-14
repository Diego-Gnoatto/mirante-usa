import type { CapturedLeadData, Env, TenantConfig } from "../types";

export async function persistCapturedLead(params: {
  tenant: TenantConfig;
  sessionId: string;
  lead: CapturedLeadData;
  env: Env;
}): Promise<boolean> {
  const { tenant, sessionId, lead, env } = params;
  const contact = lead.whatsapp_or_email?.trim() || "";
  if (!contact) return false;

  const isEmail = contact.includes("@");
  const email = isEmail ? contact : `chatbot-${sessionId.slice(0, 8)}@lead.miranteusa.com.br`;
  const whatsapp = !isEmail ? contact : "(11) 99999-0000";
  const fullName = lead.name?.trim() || "Visitante Chatbot";

  // 1. Persist directly into Supabase `student_leads` via PostgREST when configured
  const supaUrl = env.SUPABASE_URL?.trim();
  const supaKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (supaUrl && supaKey) {
    try {
      const res = await fetch(`${supaUrl.replace(/\/$/, "")}/rest/v1/student_leads`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: supaKey,
          Authorization: `Bearer ${supaKey}`,
          Prefer: "return=minimal",
        },
        body: JSON.stringify({
          full_name: fullName,
          whatsapp,
          email,
          gpa_brazil: lead.gpa_brazil ?? null,
          english_level: "intermediate",
          annual_budget_brl: lead.annual_budget_brl
            ? Math.round(lead.annual_budget_brl)
            : null,
          target_degree: "undergrad",
          matched_unitids: [],
          visitor_id: sessionId,
          utm_params: {
            utm_source: "chatbot_demo",
            utm_medium: "edge_widget",
            tenant_id: tenant.tenant_id,
            study_goal: lead.study_goal ?? "",
          },
          espocrm_lead_id: null,
        }),
      });
      if (res.ok) return true;
      console.warn(`[leads] Supabase REST returned ${res.status}`);
    } catch (err) {
      console.warn("[leads] Supabase REST error:", err);
    }
  }

  // 2. Otherwise forward to tenant webhook or MiranteUSA /api/lead if available
  const webhookUrl = env.MIRANTE_LEAD_ENDPOINT?.trim() || tenant.lead_capture.webhook_url;
  if (webhookUrl) {
    try {
      const res = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          whatsapp,
          email,
          target_degree: "undergrad",
          gpa_brazil: lead.gpa_brazil ?? 8.0,
          english_level: "intermediate",
          annual_budget_brl: lead.annual_budget_brl
            ? Math.round(lead.annual_budget_brl)
            : 180000,
          visitor_id: sessionId,
          utm_params: {
            utm_source: "chatbot_demo",
            utm_medium: "edge_widget",
            study_goal: lead.study_goal ?? "",
          },
        }),
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) return true;
    } catch {
      // Non-fatal in local standalone demo when main Astro server isn't running
    }
  }

  console.log(
    `[leads] Captured demo lead (${tenant.tenant_id} / ${sessionId}):`,
    JSON.stringify({ fullName, contact, study_goal: lead.study_goal })
  );
  return true;
}
