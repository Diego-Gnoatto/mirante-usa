import type { APIRoute } from "astro";
import { isAdminRequest } from "../../../lib/admin-auth";
import { getDb } from "../../../lib/db";

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "private, no-store",
    },
  });
}

function isAuthorizedCronOrAdmin(request: Request): boolean {
  if (isAdminRequest(request)) return true;
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) return false;
  const authHeader = request.headers.get("authorization") ?? "";
  return authHeader === `Bearer ${cronSecret}`;
}

export const GET: APIRoute = async ({ request }) => {
  if (!isAuthorizedCronOrAdmin(request)) {
    return jsonResponse({ ok: false, error: "Unauthorized." }, 401);
  }

  const sql = getDb();
  const [kpiRows, topSchools] = await Promise.all([
    sql<
      {
        leads_7d: number;
        clicks_7d: number;
        views_7d: number;
      }[]
    >`
      SELECT
        (SELECT COUNT(*)::int FROM student_leads WHERE created_at >= NOW() - INTERVAL '7 days') AS leads_7d,
        (SELECT COUNT(*)::int FROM outbound_referral_clicks WHERE created_at >= NOW() - INTERVAL '7 days') AS clicks_7d,
        (SELECT COUNT(*)::int FROM product_events WHERE event_name = 'university_view' AND created_at >= NOW() - INTERVAL '7 days') AS views_7d
    `,
    sql<
      {
        inst_name: string;
        state_abbr: string;
        views: number;
        clicks: number;
      }[]
    >`
      SELECT
        i.inst_name,
        i.state_abbr,
        COALESCE(SUM(s.profile_views), 0)::int AS views,
        COALESCE(SUM(s.outbound_clicks), 0)::int AS clicks
      FROM institutions i
      JOIN analytics_daily_institution_stats s ON s.unitid = i.unitid
      WHERE s.stat_date >= CURRENT_DATE - 7
      GROUP BY i.unitid, i.inst_name, i.state_abbr
      ORDER BY (COALESCE(SUM(s.outbound_clicks), 0) * 3 + COALESCE(SUM(s.profile_views), 0)) DESC
      LIMIT 5
    `,
  ]);

  const kpi = kpiRows[0] ?? { leads_7d: 0, clicks_7d: 0, views_7d: 0 };
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const digestEmail = process.env.NATE_DIGEST_EMAIL?.trim();

  if (!resendKey || !digestEmail) {
    return jsonResponse({
      ok: true,
      sent: false,
      reason: "RESEND_API_KEY or NATE_DIGEST_EMAIL not configured (graceful preview mode).",
      summary: { kpi, topSchools },
    });
  }

  const schoolRowsHtml =
    topSchools.length > 0
      ? topSchools
          .map(
            (s) =>
              `<li><strong>${s.inst_name} (${s.state_abbr})</strong> — ${s.views} profile views, ${s.clicks} verified official-site referrals</li>`
          )
          .join("")
      : "<li>No institution interactions logged in the past 7 days.</li>";

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; max-width: 600px;">
      <h2>MiranteUSA — Weekly Executive Digest</h2>
      <p>Past 7 days activity across MiranteUSA:</p>
      <ul>
        <li><strong>University Profile Views:</strong> ${kpi.views_7d}</li>
        <li><strong>Qualified Student Leads:</strong> ${kpi.leads_7d}</li>
        <li><strong>Verified Outbound University Clicks:</strong> ${kpi.clicks_7d}</li>
      </ul>
      <h3>Top Universities This Week</h3>
      <ol>${schoolRowsHtml}</ol>
      <p><a href="https://miranteusa.com.br/admin/dashboard">Open Executive Dashboard →</a></p>
    </div>
  `;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resendKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.DIGEST_FROM_EMAIL || "MiranteUSA <digest@miranteusa.com.br>",
      to: [digestEmail],
      subject: `MiranteUSA Weekly Digest — ${kpi.leads_7d} leads, ${kpi.clicks_7d} university referrals`,
      html,
    }),
  });

  return jsonResponse({
    ok: res.ok,
    sent: res.ok,
    status: res.status,
    summary: { kpi, topSchools },
  });
};
