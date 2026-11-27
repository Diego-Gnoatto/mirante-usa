import type { APIRoute } from "astro";
import { z } from "zod";
import { adminJsonResponse, isAdminRequest } from "../../../../lib/admin-auth";
import { getDb, type BrazilGuideRow } from "../../../../lib/db";
import { syncInstitutionToSearch } from "../../../../lib/search";

function emptyStringToNull(value: unknown): unknown {
  if (typeof value === "string" && value.trim() === "") {
    return null;
  }
  return value;
}

function optionalNullableInt(min: number, max: number) {
  return z.preprocess(
    emptyStringToNull,
    z.number().int().min(min).max(max).nullable().optional()
  );
}

function optionalNullableNumber(min: number, max: number) {
  return z.preprocess(
    emptyStringToNull,
    z.number().min(min).max(max).nullable().optional()
  );
}

function optionalNullableText(max: number) {
  return z.preprocess(
    (value) => {
      if (typeof value === "string") {
        const trimmed = value.trim();
        return trimmed === "" ? null : trimmed;
      }
      return value;
    },
    z.string().max(max).nullable().optional()
  );
}

export const guideUpdateSchema = z.object({
  min_toefl_ibt: optionalNullableInt(0, 120),
  min_ielts: optionalNullableNumber(0, 9),
  duolingo_accepted: z.boolean().optional(),
  duolingo_min_score: optionalNullableInt(0, 160),
  english_waiver_available: z.boolean().optional(),
  recommended_gpa_us: optionalNullableNumber(0, 4),
  requires_wes_evaluation: z.boolean().optional(),
  accepts_enem: z.boolean().optional(),
  intl_scholarships_available: z.boolean().optional(),
  scholarship_notes_pt: optionalNullableText(4000),
  application_deadline_fall: z.preprocess(
    emptyStringToNull,
    z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Data deve estar no formato YYYY-MM-DD.")
      .nullable()
      .optional()
  ),
  curator_notes_pt: optionalNullableText(4000),
});

export type BrazilGuideUpdateInput = z.infer<typeof guideUpdateSchema>;

export type BrazilGuidePublic = Omit<BrazilGuideRow, "partner_affiliate_url">;

export interface GuideInstitutionSummary {
  unitid: number;
  slug: string;
  inst_name: string;
  city: string;
  state_abbr: string;
}

export interface GuideGetResult {
  institution: GuideInstitutionSummary;
  guide: BrazilGuidePublic | null;
}

export interface GuideGetDeps {
  isAuthed?: (req: Request) => boolean;
  loadGuide?: (unitid: number) => Promise<GuideGetResult | null>;
}

export interface GuideUpdateDeps {
  isAuthed?: (req: Request) => boolean;
  upsertGuide?: (
    unitid: number,
    input: BrazilGuideUpdateInput
  ) => Promise<BrazilGuidePublic | null | void>;
  syncSearch?: (unitid: number) => Promise<void>;
}

export function parseUnitidParam(raw: string | undefined): number | null {
  if (!raw || !/^\d+$/.test(raw.trim())) {
    return null;
  }
  const parsed = Number.parseInt(raw.trim(), 10);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    return null;
  }
  return parsed;
}

function formatDateField(value: string | Date | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString().slice(0, 10);
  }
  return String(value).slice(0, 10);
}

export async function getGuideFromDb(
  unitid: number,
  sql = getDb()
): Promise<GuideGetResult | null> {
  const instRows = await sql<GuideInstitutionSummary[]>`
    SELECT unitid, slug, inst_name, city, state_abbr
    FROM institutions
    WHERE unitid = ${unitid}
    LIMIT 1
  `;
  const institution = instRows[0];
  if (!institution) {
    return null;
  }

  const guideRows = await sql<BrazilGuidePublic[]>`
    SELECT
      unitid,
      min_toefl_ibt,
      min_ielts,
      duolingo_accepted,
      duolingo_min_score,
      english_waiver_available,
      recommended_gpa_us,
      requires_wes_evaluation,
      accepts_enem,
      intl_scholarships_available,
      scholarship_notes_pt,
      application_deadline_fall,
      curator_notes_pt,
      updated_at
    FROM institution_brazil_guides
    WHERE unitid = ${unitid}
    LIMIT 1
  `;

  const row = guideRows[0] ?? null;
  return {
    institution,
    guide: row
      ? {
          ...row,
          application_deadline_fall: formatDateField(row.application_deadline_fall),
        }
      : null,
  };
}

/**
 * Upserts a Brazil guide row for `unitid`, preserving any omitted fields and never
 * overwriting or exposing `partner_affiliate_url` in Phase 1.
 */
export async function upsertGuideInDb(
  unitid: number,
  input: BrazilGuideUpdateInput,
  sql = getDb()
): Promise<BrazilGuidePublic | null> {
  const instRows = await sql<{ unitid: number }[]>`
    SELECT unitid FROM institutions WHERE unitid = ${unitid} LIMIT 1
  `;
  if (!instRows[0]) {
    return null;
  }

  const existingRows = await sql<BrazilGuidePublic[]>`
    SELECT
      unitid,
      min_toefl_ibt,
      min_ielts,
      duolingo_accepted,
      duolingo_min_score,
      english_waiver_available,
      recommended_gpa_us,
      requires_wes_evaluation,
      accepts_enem,
      intl_scholarships_available,
      scholarship_notes_pt,
      application_deadline_fall,
      curator_notes_pt,
      updated_at
    FROM institution_brazil_guides
    WHERE unitid = ${unitid}
    LIMIT 1
  `;
  const existing = existingRows[0];

  const merged = {
    min_toefl_ibt:
      input.min_toefl_ibt !== undefined
        ? input.min_toefl_ibt
        : (existing?.min_toefl_ibt ?? null),
    min_ielts:
      input.min_ielts !== undefined ? input.min_ielts : (existing?.min_ielts ?? null),
    duolingo_accepted:
      input.duolingo_accepted !== undefined
        ? input.duolingo_accepted
        : (existing?.duolingo_accepted ?? false),
    duolingo_min_score:
      input.duolingo_min_score !== undefined
        ? input.duolingo_min_score
        : (existing?.duolingo_min_score ?? null),
    english_waiver_available:
      input.english_waiver_available !== undefined
        ? input.english_waiver_available
        : (existing?.english_waiver_available ?? false),
    recommended_gpa_us:
      input.recommended_gpa_us !== undefined
        ? input.recommended_gpa_us
        : (existing?.recommended_gpa_us ?? null),
    requires_wes_evaluation:
      input.requires_wes_evaluation !== undefined
        ? input.requires_wes_evaluation
        : (existing?.requires_wes_evaluation ?? false),
    accepts_enem:
      input.accepts_enem !== undefined
        ? input.accepts_enem
        : (existing?.accepts_enem ?? false),
    intl_scholarships_available:
      input.intl_scholarships_available !== undefined
        ? input.intl_scholarships_available
        : (existing?.intl_scholarships_available ?? false),
    scholarship_notes_pt:
      input.scholarship_notes_pt !== undefined
        ? input.scholarship_notes_pt
        : (existing?.scholarship_notes_pt ?? null),
    application_deadline_fall:
      input.application_deadline_fall !== undefined
        ? input.application_deadline_fall
        : formatDateField(existing?.application_deadline_fall),
    curator_notes_pt:
      input.curator_notes_pt !== undefined
        ? input.curator_notes_pt
        : (existing?.curator_notes_pt ?? null),
  };

  const savedRows = await sql<BrazilGuidePublic[]>`
    INSERT INTO institution_brazil_guides (
      unitid,
      min_toefl_ibt,
      min_ielts,
      duolingo_accepted,
      duolingo_min_score,
      english_waiver_available,
      recommended_gpa_us,
      requires_wes_evaluation,
      accepts_enem,
      intl_scholarships_available,
      scholarship_notes_pt,
      application_deadline_fall,
      partner_affiliate_url,
      curator_notes_pt,
      updated_at
    ) VALUES (
      ${unitid},
      ${merged.min_toefl_ibt},
      ${merged.min_ielts},
      ${merged.duolingo_accepted},
      ${merged.duolingo_min_score},
      ${merged.english_waiver_available},
      ${merged.recommended_gpa_us},
      ${merged.requires_wes_evaluation},
      ${merged.accepts_enem},
      ${merged.intl_scholarships_available},
      ${merged.scholarship_notes_pt},
      ${merged.application_deadline_fall},
      NULL,
      ${merged.curator_notes_pt},
      NOW()
    )
    ON CONFLICT (unitid) DO UPDATE SET
      min_toefl_ibt = EXCLUDED.min_toefl_ibt,
      min_ielts = EXCLUDED.min_ielts,
      duolingo_accepted = EXCLUDED.duolingo_accepted,
      duolingo_min_score = EXCLUDED.duolingo_min_score,
      english_waiver_available = EXCLUDED.english_waiver_available,
      recommended_gpa_us = EXCLUDED.recommended_gpa_us,
      requires_wes_evaluation = EXCLUDED.requires_wes_evaluation,
      accepts_enem = EXCLUDED.accepts_enem,
      intl_scholarships_available = EXCLUDED.intl_scholarships_available,
      scholarship_notes_pt = EXCLUDED.scholarship_notes_pt,
      application_deadline_fall = EXCLUDED.application_deadline_fall,
      curator_notes_pt = EXCLUDED.curator_notes_pt,
      updated_at = NOW()
    RETURNING
      unitid,
      min_toefl_ibt,
      min_ielts,
      duolingo_accepted,
      duolingo_min_score,
      english_waiver_available,
      recommended_gpa_us,
      requires_wes_evaluation,
      accepts_enem,
      intl_scholarships_available,
      scholarship_notes_pt,
      application_deadline_fall,
      curator_notes_pt,
      updated_at
  `;

  const saved = savedRows[0];
  if (!saved) {
    throw new Error("Falha ao atualizar guia Brasil no banco de dados.");
  }
  return {
    ...saved,
    application_deadline_fall: formatDateField(saved.application_deadline_fall),
  };
}

export async function handleGuideGet(
  request: Request,
  unitidParam: string | undefined,
  deps?: GuideGetDeps
): Promise<Response> {
  const isAuthed = deps?.isAuthed ?? isAdminRequest;
  if (!isAuthed(request)) {
    return adminJsonResponse({ ok: false, error: "Não autorizado." }, 401);
  }

  const unitid = parseUnitidParam(unitidParam);
  if (unitid === null) {
    return adminJsonResponse({ ok: false, error: "UNITID inválido." }, 400);
  }

  try {
    const loadGuide = deps?.loadGuide ?? ((id: number) => getGuideFromDb(id));
    const result = await loadGuide(unitid);
    if (!result) {
      return adminJsonResponse(
        { ok: false, error: "Universidade não encontrada." },
        404
      );
    }

    return adminJsonResponse(
      { ok: true, institution: result.institution, guide: result.guide },
      200
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`[api/admin/guides] Failed to load guide ${unitid}: ${message}`);
    return adminJsonResponse(
      { ok: false, error: "Erro ao consultar o banco de dados." },
      503
    );
  }
}

export async function handleGuideUpdate(
  request: Request,
  unitidParam: string | undefined,
  deps?: GuideUpdateDeps
): Promise<Response> {
  const isAuthed = deps?.isAuthed ?? isAdminRequest;
  if (!isAuthed(request)) {
    return adminJsonResponse({ ok: false, error: "Não autorizado." }, 401);
  }

  const unitid = parseUnitidParam(unitidParam);
  if (unitid === null) {
    return adminJsonResponse({ ok: false, error: "UNITID inválido." }, 400);
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return adminJsonResponse(
      { ok: false, error: "Corpo JSON inválido." },
      400
    );
  }

  const parsed = guideUpdateSchema.safeParse(rawBody);
  if (!parsed.success) {
    return adminJsonResponse(
      {
        ok: false,
        error: "Dados inválidos para o guia Brasil.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      400
    );
  }

  const upsertGuide =
    deps?.upsertGuide ?? ((id: number, data: BrazilGuideUpdateInput) => upsertGuideInDb(id, data));
  const syncSearch =
    deps?.syncSearch ?? ((id: number) => syncInstitutionToSearch(id));

  let savedGuide: BrazilGuidePublic | null | void;
  try {
    savedGuide = await upsertGuide(unitid, parsed.data);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`[api/admin/guides] DB upsert failed for unitid ${unitid}: ${message}`);
    return adminJsonResponse(
      { ok: false, error: "Erro ao salvar guia no banco de dados." },
      503
    );
  }

  if (savedGuide === null) {
    return adminJsonResponse(
      { ok: false, error: "Universidade não encontrada." },
      404
    );
  }

  let searchSynced = false;
  try {
    await syncSearch(unitid);
    searchSynced = true;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(
      `[api/admin/guides] Guide ${unitid} saved in DB, but Meilisearch sync failed: ${message}`
    );
    searchSynced = false;
  }

  return adminJsonResponse(
    {
      ok: true,
      unitid,
      guideUpdated: true,
      searchSynced,
      ...(savedGuide && typeof savedGuide === "object" ? { guide: savedGuide } : {}),
    },
    200
  );
}

export const GET: APIRoute = async ({ request, params }) => {
  return handleGuideGet(request, params.unitid);
};

export const PUT: APIRoute = async ({ request, params }) => {
  return handleGuideUpdate(request, params.unitid);
};
