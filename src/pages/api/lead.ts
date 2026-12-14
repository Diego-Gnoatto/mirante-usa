import type { APIRoute } from "astro";
import { parseCookies } from "../../lib/attribution";
import {
  DEFAULT_USD_BRL_RATE,
  getUsdBrlRate,
  type UsdBrlRateResult,
} from "../../lib/currency";
import { getDb } from "../../lib/db";
import {
  computeUniversityMatches,
  convertBrazilGpaToUs,
  type MatchCandidate,
} from "../../lib/matching";
import { leadPayloadSchema } from "../../lib/matching-schema";
import { loadMatchCandidates } from "../../lib/matching-server";

export interface StudentLeadInsertInput {
  full_name: string;
  whatsapp: string;
  email: string;
  gpa_brazil: number | null;
  gpa_us_converted: number | null;
  english_level: string | null;
  annual_budget_brl: number | null;
  target_degree: "undergrad" | "grad" | "english";
  matched_unitids: number[];
  utm_params: Record<string, string>;
  espocrm_lead_id: null;
  visitor_id?: string | null;
  preferred_unitid?: number | null;
  intake_term?: string | null;
  partner_contact_consent?: boolean;
  last_touch_utm_source?: string | null;
  last_touch_utm_medium?: string | null;
  last_touch_utm_campaign?: string | null;
  utm_content?: string | null;
  lgpd_consent?: boolean;
  lgpd_consent_at?: string | null;
  lgpd_policy_version?: string | null;
}

export interface LeadRouteDeps {
  insertLead?: (
    record: StudentLeadInsertInput
  ) => Promise<{ id: string; created_at: Date | string }>;
  loadCandidates?: () => Promise<MatchCandidate[]>;
  getFxRate?: () => Promise<UsdBrlRateResult>;
}

function jsonResponse(
  payload: Record<string, unknown>,
  status: number,
  extraHeaders?: Record<string, string>
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...(extraHeaders ?? {}),
    },
  });
}

export async function insertStudentLeadDb(
  record: StudentLeadInsertInput,
  sql?: ReturnType<typeof getDb>
): Promise<{ id: string; created_at: Date | string }> {
  const db = sql ?? getDb();
  const hasExtendedAttribution =
    record.visitor_id !== undefined ||
    record.preferred_unitid !== undefined ||
    record.intake_term !== undefined ||
    record.last_touch_utm_source !== undefined;

  const rows = hasExtendedAttribution
    ? await db<{ id: string; created_at: Date | string }[]>`
        INSERT INTO student_leads (
          full_name,
          whatsapp,
          email,
          gpa_brazil,
          gpa_us_converted,
          english_level,
          annual_budget_brl,
          target_degree,
          matched_unitids,
          utm_params,
          espocrm_lead_id,
          visitor_id,
          preferred_unitid,
          intake_term,
          partner_contact_consent,
          last_touch_utm_source,
          last_touch_utm_medium,
          last_touch_utm_campaign,
          utm_content,
          lgpd_consent,
          lgpd_consent_at,
          lgpd_policy_version
        ) VALUES (
          ${record.full_name},
          ${record.whatsapp},
          ${record.email},
          ${record.gpa_brazil},
          ${record.gpa_us_converted},
          ${record.english_level},
          ${record.annual_budget_brl},
          ${record.target_degree},
          ${db.array(record.matched_unitids, 23)},
          ${db.json(record.utm_params)},
          ${null},
          ${record.visitor_id ?? null},
          ${record.preferred_unitid ?? null},
          ${record.intake_term ?? null},
          ${record.partner_contact_consent ?? false},
          ${record.last_touch_utm_source ?? null},
          ${record.last_touch_utm_medium ?? null},
          ${record.last_touch_utm_campaign ?? null},
          ${record.utm_content ?? null},
          ${record.lgpd_consent ?? false},
          ${record.lgpd_consent_at ?? null},
          ${record.lgpd_policy_version ?? null}
        )
        RETURNING id, created_at
      `
    : await db<{ id: string; created_at: Date | string }[]>`
        INSERT INTO student_leads (
          full_name,
          whatsapp,
          email,
          gpa_brazil,
          gpa_us_converted,
          english_level,
          annual_budget_brl,
          target_degree,
          matched_unitids,
          utm_params,
          espocrm_lead_id
        ) VALUES (
          ${record.full_name},
          ${record.whatsapp},
          ${record.email},
          ${record.gpa_brazil},
          ${record.gpa_us_converted},
          ${record.english_level},
          ${record.annual_budget_brl},
          ${record.target_degree},
          ${db.array(record.matched_unitids, 23)},
          ${db.json(record.utm_params)},
          ${null}
        )
        RETURNING id, created_at
      `;

  const created = rows[0];
  if (!created) {
    throw new Error("Falha ao registrar lead no banco de dados.");
  }

  // Non-blocking attribution & GHL outbox rollups when running against real DB
  if (!sql) {
    const ghlUrl = process.env.GHL_WEBHOOK_URL?.trim();
    const outboxPayload = {
      lead_id: created.id,
      full_name: record.full_name,
      whatsapp: record.whatsapp,
      email: record.email,
      gpa_brazil: record.gpa_brazil,
      annual_budget_brl: record.annual_budget_brl,
      english_level: record.english_level,
      matched_unitids: record.matched_unitids.slice(0, 5),
      utm_content: record.utm_content ?? null,
      lgpd_consent: record.lgpd_consent ?? false,
    };
    (async () => {
      let status = "skipped_unconfigured";
      let lastError: string | null = null;
      let attempts = 0;
      if (ghlUrl) {
        attempts = 1;
        try {
          const res = await fetch(ghlUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(outboxPayload),
            signal: AbortSignal.timeout(4000),
          });
          status = res.ok ? "sent" : "failed";
          if (!res.ok) lastError = `HTTP ${res.status}`;
        } catch (err) {
          status = "failed";
          lastError = err instanceof Error ? err.message : String(err);
        }
      }
      await db`
        INSERT INTO crm_outbox (lead_id, destination, payload, status, attempts, last_error, sent_at)
        VALUES (
          ${created.id},
          'gohighlevel',
          ${db.json(outboxPayload)},
          ${status},
          ${attempts},
          ${lastError},
          ${status === "sent" ? new Date().toISOString() : null}
        )
      `;
    })().catch((err) => {
      console.warn("[api/lead] crm_outbox write skipped:", err);
    });

    const referralUnitids = Array.from(
      new Set(
        [
          ...(record.preferred_unitid ? [record.preferred_unitid] : []),
          ...record.matched_unitids.slice(0, 5),
        ].filter((id) => Number.isInteger(id) && id > 0)
      )
    );

    if (referralUnitids.length > 0) {
      Promise.all(
        referralUnitids.map(async (uid) => {
          const status = uid === record.preferred_unitid ? "preferred" : "matched";
          await db`
            INSERT INTO lead_university_referrals (lead_id, unitid, referral_status)
            VALUES (${created.id}, ${uid}, ${status})
            ON CONFLICT (lead_id, unitid) DO NOTHING
          `;
          await db`
            INSERT INTO analytics_daily_institution_stats (stat_date, unitid, leads_count)
            VALUES (CURRENT_DATE, ${uid}, 1)
            ON CONFLICT (stat_date, unitid) DO UPDATE SET
              leads_count = analytics_daily_institution_stats.leads_count + 1,
              updated_at = NOW()
          `;
        })
      ).catch((err) => {
        console.warn("[api/lead] Referral rollup skipped:", err);
      });
    }
  }

  return created;
}

/**
 * Pure request handler for `POST /api/lead`, exported separately so unit tests
 * can inject mock DB/candidate dependencies directly without network or database access.
 * Strictly isolated: never syncs to external CRM (`espocrm_lead_id = NULL`).
 */
export async function handleLeadPost(
  request: Request,
  deps?: LeadRouteDeps
): Promise<Response> {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonResponse(
      { ok: false, error: "Corpo da requisição inválido. Envie JSON válido." },
      400
    );
  }

  const parsed = leadPayloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonResponse(
      {
        ok: false,
        error: "Verifique os campos obrigatórios antes de continuar.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      400
    );
  }

  const payload = parsed.data;
  const gpaBrazil =
    typeof payload.gpa_brazil === "number" ? payload.gpa_brazil : null;
  const gpaUsConverted =
    gpaBrazil !== null ? convertBrazilGpaToUs(gpaBrazil) : null;

  const hasCustomInsert = Boolean(deps?.insertLead);
  const cookies = parseCookies(request.headers.get("cookie"));

  const mergedUtms: Record<string, string> = { ...payload.utm_params };
  if (!mergedUtms.utm_source && cookies.mirante_ft_src) {
    mergedUtms.utm_source = cookies.mirante_ft_src.slice(0, 200);
  }
  if (!mergedUtms.utm_medium && cookies.mirante_ft_med) {
    mergedUtms.utm_medium = cookies.mirante_ft_med.slice(0, 200);
  }
  if (!mergedUtms.utm_campaign && cookies.mirante_ft_cmp) {
    mergedUtms.utm_campaign = cookies.mirante_ft_cmp.slice(0, 200);
  }

  const loadCandidatesFn =
    deps?.loadCandidates ??
    (hasCustomInsert
      ? async () => []
      : async () => loadMatchCandidates(getDb()));

  const getFxRateFn =
    deps?.getFxRate ??
    (hasCustomInsert
      ? async (): Promise<UsdBrlRateResult> => ({
          rate: DEFAULT_USD_BRL_RATE,
          fetchedAt: new Date(),
          source: "fallback",
        })
      : async () => getUsdBrlRate(getDb()));

  const insertLeadFn = deps?.insertLead ?? insertStudentLeadDb;

  try {
    const [candidates, fxResult] = await Promise.all([
      payload.target_degree === "undergrad" ? loadCandidatesFn() : Promise.resolve([]),
      getFxRateFn(),
    ]);

    const matchResult = computeUniversityMatches(
      {
        target_degree: payload.target_degree,
        gpa_brazil: gpaBrazil,
        english_level: payload.english_level ?? "intermediate",
        annual_budget_brl: payload.annual_budget_brl ?? 180000,
        preferred_unitid: payload.preferred_unitid ?? null,
      },
      candidates,
      fxResult.rate,
      15
    );

    const matchedUnitids =
      payload.target_degree === "undergrad"
        ? matchResult.matches.length > 0
          ? matchResult.matches.map((m) => m.unitid)
          : payload.matched_unitids
        : [];

    const baseInsertInput: StudentLeadInsertInput = {
      full_name: payload.full_name,
      whatsapp: payload.whatsapp,
      email: payload.email,
      gpa_brazil: gpaBrazil,
      gpa_us_converted: gpaUsConverted,
      english_level: payload.english_level ?? null,
      annual_budget_brl: payload.annual_budget_brl ?? null,
      target_degree: payload.target_degree,
      matched_unitids: matchedUnitids,
      utm_params: mergedUtms,
      espocrm_lead_id: null,
    };

    if (!hasCustomInsert) {
      baseInsertInput.visitor_id = payload.visitor_id ?? cookies.mirante_vid ?? null;
      baseInsertInput.preferred_unitid = payload.preferred_unitid ?? null;
      baseInsertInput.intake_term = payload.intake_term ?? null;
      baseInsertInput.partner_contact_consent = payload.partner_contact_consent ?? false;
      baseInsertInput.last_touch_utm_source =
        payload.last_touch_utm_source ?? cookies.mirante_lt_src ?? null;
      baseInsertInput.last_touch_utm_medium =
        payload.last_touch_utm_medium ?? cookies.mirante_lt_med ?? null;
      baseInsertInput.last_touch_utm_campaign =
        payload.last_touch_utm_campaign ?? cookies.mirante_lt_cmp ?? null;
      baseInsertInput.utm_content =
        payload.utm_content ?? cookies.mirante_lt_cnt ?? cookies.mirante_ft_cnt ?? null;
      baseInsertInput.lgpd_consent = payload.lgpd_consent ?? false;
      baseInsertInput.lgpd_consent_at = payload.lgpd_consent ? new Date().toISOString() : null;
      baseInsertInput.lgpd_policy_version = payload.lgpd_consent
        ? payload.lgpd_policy_version ?? "2026-12-14-v2.1"
        : null;
    }

    const created = await insertLeadFn(baseInsertInput);

    const advisorMessage =
      matchResult.mode === "advisor_routing"
        ? "Recebemos seus dados com sucesso! Como nossa base quantitativa cobre apenas cursos de graduação, um orientador especializado entrará em contato pelo WhatsApp com opções de pós-graduação ou inglês intensivo adequadas ao seu perfil."
        : "Relatório completo desbloqueado com sucesso!";

    const cookieAttrs = "Path=/; Max-Age=7776000; SameSite=Lax";
    const setCookieHeader =
      typeof created.id === "string" && created.id.length > 0
        ? { "Set-Cookie": `mirante_lid=${encodeURIComponent(created.id)}; ${cookieAttrs}` }
        : undefined;

    return jsonResponse(
      {
        ok: true,
        leadId: created.id,
        createdAt: created.created_at,
        mode: matchResult.mode,
        gpaUs: matchResult.gpaUs,
        fxRate: matchResult.fxRate,
        annualBudgetUsd: matchResult.annualBudgetUsd,
        advisorReason: matchResult.advisorReason,
        advisorMessage,
        summary: matchResult.summary,
        matches: matchResult.matches,
      },
      201,
      setCookieHeader
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`[api/lead] Failed to process lead submission: ${message}`);
    return jsonResponse(
      {
        ok: false,
        error:
          "Não foi possível salvar sua solicitação no momento. Tente novamente em instantes.",
      },
      503
    );
  }
}

export const POST: APIRoute = async ({ request }) => {
  return handleLeadPost(request);
};
