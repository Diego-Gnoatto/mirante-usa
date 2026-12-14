import type { APIRoute } from "astro";
import {
  isBotOrDntRequest,
  parseCookies,
  trackEventPayloadSchema,
  type TrackEventPayload,
} from "../../lib/attribution";
import { getDb } from "../../lib/db";

export interface TrackRouteDeps {
  recordEvent?: (payload: TrackEventPayload) => Promise<void>;
}

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "private, no-store",
    },
  });
}

export async function recordProductEventDb(
  payload: TrackEventPayload,
  sql = getDb()
): Promise<void> {
  await sql`
    INSERT INTO product_events (
      event_name,
      visitor_id,
      unitid,
      slug,
      page_path,
      utm_source,
      utm_medium,
      utm_campaign,
      utm_content,
      properties
    ) VALUES (
      ${payload.event_name},
      ${payload.visitor_id ?? null},
      ${payload.unitid ?? null},
      ${payload.slug ?? null},
      ${payload.page_path ?? null},
      ${payload.utm_source ?? null},
      ${payload.utm_medium ?? null},
      ${payload.utm_campaign ?? null},
      ${payload.utm_content ?? null},
      ${sql.json(payload.properties ?? {})}
    )
  `;

  if (
    payload.unitid &&
    (payload.event_name === "university_view" ||
      payload.event_name === "calculator_complete")
  ) {
    const viewDelta = payload.event_name === "university_view" ? 1 : 0;
    const matchDelta = payload.event_name === "calculator_complete" ? 1 : 0;
    await sql`
      INSERT INTO analytics_daily_institution_stats (
        stat_date,
        unitid,
        profile_views,
        calculator_matches
      ) VALUES (
        CURRENT_DATE,
        ${payload.unitid},
        ${viewDelta},
        ${matchDelta}
      )
      ON CONFLICT (stat_date, unitid) DO UPDATE SET
        profile_views = analytics_daily_institution_stats.profile_views + ${viewDelta},
        calculator_matches = analytics_daily_institution_stats.calculator_matches + ${matchDelta},
        updated_at = NOW()
    `;
  }
}

export async function handleTrackPost(
  request: Request,
  deps?: TrackRouteDeps
): Promise<Response> {
  if (isBotOrDntRequest(request)) {
    return jsonResponse({ ok: true, ignored: true }, 202);
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: "Invalid JSON payload." }, 400);
  }

  const parsed = trackEventPayloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonResponse(
      { ok: false, error: "Unsupported event payload." },
      400
    );
  }

  const cookies = parseCookies(request.headers.get("cookie"));
  const enriched: TrackEventPayload = {
    ...parsed.data,
    visitor_id: parsed.data.visitor_id || cookies.mirante_vid || null,
    utm_source: parsed.data.utm_source || cookies.mirante_ft_src || null,
    utm_medium: parsed.data.utm_medium || cookies.mirante_ft_med || null,
    utm_campaign: parsed.data.utm_campaign || cookies.mirante_ft_cmp || null,
    utm_content:
      parsed.data.utm_content ||
      cookies.mirante_lt_cnt ||
      cookies.mirante_ft_cnt ||
      null,
  };

  const recordFn = deps?.recordEvent ?? ((p: TrackEventPayload) => recordProductEventDb(p));
  try {
    await recordFn(enriched);
    return jsonResponse({ ok: true }, 202);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`[api/track] Event log skipped: ${message}`);
    return jsonResponse({ ok: true, skipped: true }, 202);
  }
}

export const POST: APIRoute = async ({ request }) => {
  return handleTrackPost(request);
};
