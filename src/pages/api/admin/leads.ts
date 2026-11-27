import type { APIRoute } from "astro";
import { adminJsonResponse, isAdminRequest } from "../../../lib/admin-auth";
import { getDb, type StudentLeadRow } from "../../../lib/db";

export interface AdminLeadsDeps {
  isAuthed?: (req: Request) => boolean;
  listLeads?: () => Promise<StudentLeadRow[]>;
}

export async function listStudentLeadsFromDb(
  sql = getDb(),
  limit = 500
): Promise<StudentLeadRow[]> {
  return sql<StudentLeadRow[]>`
    SELECT
      id,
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
      created_at
    FROM student_leads
    ORDER BY created_at DESC
    LIMIT ${limit}
  `;
}

export async function handleAdminLeadsGet(
  request: Request,
  deps?: AdminLeadsDeps
): Promise<Response> {
  const isAuthed = deps?.isAuthed ?? isAdminRequest;
  if (!isAuthed(request)) {
    return adminJsonResponse({ ok: false, error: "Não autorizado." }, 401);
  }

  try {
    const listLeads = deps?.listLeads ?? (() => listStudentLeadsFromDb());
    const leads = await listLeads();
    return adminJsonResponse({ ok: true, leads }, 200);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`[api/admin/leads] Failed to list leads: ${message}`);
    return adminJsonResponse(
      { ok: false, error: "Erro ao carregar leads do banco de dados." },
      503
    );
  }
}

export const GET: APIRoute = async ({ request }) => {
  return handleAdminLeadsGet(request);
};
