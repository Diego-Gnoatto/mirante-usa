import type { APIRoute } from "astro";
import { z } from "zod";
import { isAdminRequest } from "../../../../lib/admin-auth";
import { getDb } from "../../../../lib/db";

const updateLeadSchema = z.object({
  lead_status: z
    .enum(["new", "contacted", "qualified", "referred", "enrolled", "archived"])
    .optional(),
  admin_notes: z.string().max(2000).nullable().optional(),
});

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function jsonResponse(body: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "private, no-store",
    },
  });
}

export async function handleAdminLeadPatch(
  idParam: string | undefined,
  request: Request,
  sqlFn: () => ReturnType<typeof getDb> = getDb
): Promise<Response> {
  if (!isAdminRequest(request)) {
    return jsonResponse({ ok: false, error: "Não autorizado." }, 401);
  }

  const leadId = (idParam ?? "").trim();
  if (!UUID_REGEX.test(leadId)) {
    return jsonResponse({ ok: false, error: "ID de lead inválido." }, 400);
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: "JSON inválido." }, 400);
  }

  const parsed = updateLeadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonResponse({ ok: false, error: "Campos inválidos." }, 400);
  }

  const sql = sqlFn();
  const { lead_status, admin_notes } = parsed.data;
  const rows = await sql<{ id: string; lead_status: string; admin_notes: string | null }[]>`
    UPDATE student_leads
    SET
      lead_status = COALESCE(${lead_status ?? null}, lead_status),
      admin_notes = CASE
        WHEN ${admin_notes !== undefined} THEN ${admin_notes ?? null}
        ELSE admin_notes
      END,
      updated_at = NOW()
    WHERE id = ${leadId}
    RETURNING id, lead_status, admin_notes
  `;

  if (!rows[0]) {
    return jsonResponse({ ok: false, error: "Lead não encontrado." }, 404);
  }

  return jsonResponse({ ok: true, lead: rows[0] }, 200);
}

export const PATCH: APIRoute = async ({ params, request }) => {
  return handleAdminLeadPatch(params.id, request);
};
