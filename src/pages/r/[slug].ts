import type { APIRoute } from "astro";
import {
  buildTrackedUniversityRedirectUrl,
  createClickToken,
  isBotOrDntRequest,
  parseCookies,
} from "../../lib/attribution";
import { getDb } from "../../lib/db";

export interface RedirectInstitutionRow {
  unitid: number;
  slug: string;
  website_url: string | null;
}

export interface OutboundClickLogInput {
  click_token: string;
  unitid: number;
  slug: string;
  destination_url: string;
  visitor_id: string | null;
  lead_id: string | null;
  source_page: string | null;
  first_touch_utm_source: string | null;
  first_touch_utm_medium: string | null;
  first_touch_utm_campaign: string | null;
  last_touch_utm_source: string | null;
  user_agent: string | null;
}

export interface RedirectRouteDeps {
  findInstitutionBySlug?: (slug: string) => Promise<RedirectInstitutionRow | null>;
  logOutboundClick?: (input: OutboundClickLogInput) => Promise<void>;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function findInstitutionBySlugDb(
  slug: string,
  sql = getDb()
): Promise<RedirectInstitutionRow | null> {
  const rows = await sql<RedirectInstitutionRow[]>`
    SELECT unitid, slug, website_url
    FROM institutions
    WHERE slug = ${slug}
    LIMIT 1
  `;
  return rows[0] ?? null;
}

async function logOutboundClickDb(
  input: OutboundClickLogInput,
  sql = getDb()
): Promise<void> {
  await sql`
    INSERT INTO outbound_referral_clicks (
      click_token,
      unitid,
      slug,
      destination_url,
      target_kind,
      visitor_id,
      lead_id,
      source_page,
      first_touch_utm_source,
      first_touch_utm_medium,
      first_touch_utm_campaign,
      last_touch_utm_source,
      user_agent
    ) VALUES (
      ${input.click_token},
      ${input.unitid},
      ${input.slug},
      ${input.destination_url},
      'official_website',
      ${input.visitor_id},
      ${input.lead_id},
      ${input.source_page},
      ${input.first_touch_utm_source},
      ${input.first_touch_utm_medium},
      ${input.first_touch_utm_campaign},
      ${input.last_touch_utm_source},
      ${input.user_agent}
    )
  `;

  await sql`
    INSERT INTO analytics_daily_institution_stats (
      stat_date,
      unitid,
      outbound_clicks
    ) VALUES (
      CURRENT_DATE,
      ${input.unitid},
      1
    )
    ON CONFLICT (stat_date, unitid) DO UPDATE SET
      outbound_clicks = analytics_daily_institution_stats.outbound_clicks + 1,
      updated_at = NOW()
  `;
}

/**
 * Outbound redirect handler (`GET /r/[slug]`).
 * Strictly allowlists destination URLs from `institutions.website_url` in PostgreSQL
 * (official university websites ONLY — zero user-supplied URL parameters, zero affiliate URLs).
 */
export async function handleOutboundRedirect(
  slugParam: string | undefined,
  request: Request,
  deps?: RedirectRouteDeps
): Promise<Response> {
  const cleanSlug = (slugParam ?? "").trim().toLowerCase();
  if (!cleanSlug || !/^[a-z0-9-]+$/.test(cleanSlug)) {
    return new Response("Universidade não encontrada.", {
      status: 404,
      headers: { "Cache-Control": "private, no-store" },
    });
  }

  const findFn = deps?.findInstitutionBySlug ?? ((s: string) => findInstitutionBySlugDb(s));
  let inst: RedirectInstitutionRow | null = null;
  try {
    inst = await findFn(cleanSlug);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[r/${cleanSlug}] DB lookup failed: ${msg}`);
    return new Response("Serviço temporariamente indisponível.", {
      status: 503,
      headers: { "Cache-Control": "private, no-store" },
    });
  }

  if (!inst || !inst.website_url) {
    return new Response("Site oficial da universidade não cadastrado.", {
      status: 404,
      headers: { "Cache-Control": "private, no-store" },
    });
  }

  const clickToken = createClickToken(inst.slug, inst.unitid);
  const targetUrl = buildTrackedUniversityRedirectUrl(inst.website_url, clickToken);
  if (!targetUrl) {
    return new Response("Site oficial inválido.", {
      status: 404,
      headers: { "Cache-Control": "private, no-store" },
    });
  }

  if (!isBotOrDntRequest(request)) {
    const url = new URL(request.url);
    const sourcePage = (url.searchParams.get("from") || "profile").slice(0, 120);
    const cookies = parseCookies(request.headers.get("cookie"));
    const rawLeadId = cookies.mirante_lid || null;
    const leadId = rawLeadId && UUID_REGEX.test(rawLeadId) ? rawLeadId : null;
    const logFn = deps?.logOutboundClick ?? ((i: OutboundClickLogInput) => logOutboundClickDb(i));

    try {
      await logFn({
        click_token: clickToken,
        unitid: inst.unitid,
        slug: inst.slug,
        destination_url: targetUrl,
        visitor_id: cookies.mirante_vid?.slice(0, 120) || null,
        lead_id: leadId,
        source_page: sourcePage,
        first_touch_utm_source: cookies.mirante_ft_src?.slice(0, 200) || null,
        first_touch_utm_medium: cookies.mirante_ft_med?.slice(0, 200) || null,
        first_touch_utm_campaign: cookies.mirante_ft_cmp?.slice(0, 200) || null,
        last_touch_utm_source: cookies.mirante_lt_src?.slice(0, 200) || null,
        user_agent: request.headers.get("user-agent")?.slice(0, 300) || null,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[r/${cleanSlug}] Click log failed (continuing redirect): ${msg}`);
    }
  }

  return new Response(null, {
    status: 302,
    headers: {
      Location: targetUrl,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

export const GET: APIRoute = async ({ params, request }) => {
  return handleOutboundRedirect(params.slug, request);
};
