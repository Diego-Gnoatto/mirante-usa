import type { APIRoute } from "astro";
import {
  DEFAULT_USD_BRL_RATE,
  getUsdBrlRate,
  type UsdBrlRateResult,
} from "../../lib/currency";
import { getDb } from "../../lib/db";
import {
  computeUniversityMatches,
  convertBrazilGpaToUs,
  leadPayloadSchema,
  type MatchCandidate,
} from "../../lib/matching";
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
}

export interface LeadRouteDeps {
  insertLead?: (
    record: StudentLeadInsertInput
  ) => Promise<{ id: string; created_at: Date | string }>;
  loadCandidates?: () => Promise<MatchCandidate[]>;
  getFxRate?: () => Promise<UsdBrlRateResult>;
}

function jsonResponse(payload: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export async function insertStudentLeadDb(
  record: StudentLeadInsertInput,
  sql?: ReturnType<typeof getDb>
): Promise<{ id: string; created_at: Date | string }> {
  const db = sql ?? getDb();
  const rows = await db<{ id: string; created_at: Date | string }[]>`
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
  return created;
}

/**
 * Pure request handler for `POST /api/lead`, exported separately so unit tests
 * can inject mock DB/candidate dependencies directly without network or database access.
 * Strictly Phase 1 isolated: never syncs to EspoCRM (`espocrm_lead_id = NULL`).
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

    const created = await insertLeadFn({
      full_name: payload.full_name,
      whatsapp: payload.whatsapp,
      email: payload.email,
      gpa_brazil: gpaBrazil,
      gpa_us_converted: gpaUsConverted,
      english_level: payload.english_level ?? null,
      annual_budget_brl: payload.annual_budget_brl ?? null,
      target_degree: payload.target_degree,
      matched_unitids: matchedUnitids,
      utm_params: payload.utm_params,
      espocrm_lead_id: null,
    });

    const advisorMessage =
      matchResult.mode === "advisor_routing"
        ? "Recebemos seus dados com sucesso! Como os dados federais do IPEDS cobrem apenas cursos de graduação, um orientador especializado entrará em contato pelo WhatsApp com opções de pós-graduação ou inglês intensivo adequadas ao seu perfil."
        : "Relatório completo desbloqueado com sucesso!";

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
      201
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
