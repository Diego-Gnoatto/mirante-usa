import type { APIRoute } from "astro";
import { adminJsonResponse, isAdminRequest } from "../../../lib/admin-auth";
import type { StudentLeadRow } from "../../../lib/db";
import { listStudentLeadsFromDb, type AdminLeadsDeps } from "./leads";

const CSV_HEADERS = [
  "id",
  "created_at",
  "full_name",
  "whatsapp",
  "email",
  "target_degree",
  "gpa_brazil",
  "gpa_us_converted",
  "english_level",
  "annual_budget_brl",
  "matched_unitids",
  "utm_params",
] as const;

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

function formatCellValue(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? "" : value.toISOString();
  }
  if (Array.isArray(value)) {
    return value.join("; ");
  }
  if (typeof value === "object") {
    return JSON.stringify(value);
  }
  return String(value);
}

/**
 * Formats a single CSV cell according to RFC-4180 and neutralizes spreadsheet
 * formula injection by prefixing `'`, `=`, `+`, `-`, `@`, `\t`, `\r` starts with `'`.
 */
export function escapeCsvCell(value: unknown): string {
  let text = formatCellValue(value);

  if (FORMULA_PREFIX_RE.test(text)) {
    text = `'${text}`;
  }

  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
}

export function serializeLeadsToCsv(leads: StudentLeadRow[]): string {
  const rows: string[] = [CSV_HEADERS.join(",")];

  for (const lead of leads) {
    const cells = [
      lead.id,
      lead.created_at,
      lead.full_name,
      lead.whatsapp,
      lead.email,
      lead.target_degree,
      lead.gpa_brazil,
      lead.gpa_us_converted,
      lead.english_level,
      lead.annual_budget_brl,
      lead.matched_unitids,
      lead.utm_params,
    ].map(escapeCsvCell);

    rows.push(cells.join(","));
  }

  return rows.join("\r\n");
}

export async function handleAdminLeadsCsvGet(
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
    const csvBody = serializeLeadsToCsv(leads);

    return new Response(csvBody, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="miranteusa-leads.csv"',
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`[api/admin/leads.csv] Failed to export leads: ${message}`);
    return adminJsonResponse(
      { ok: false, error: "Erro ao exportar CSV de leads." },
      503
    );
  }
}

export const GET: APIRoute = async ({ request }) => {
  return handleAdminLeadsCsvGet(request);
};
