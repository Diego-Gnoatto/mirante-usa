import type { APIRoute } from "astro";
import { z } from "zod";
import { parseCookies } from "../../lib/attribution";
import { DEFAULT_USD_BRL_RATE, getUsdBrlRate } from "../../lib/currency";
import { getDb } from "../../lib/db";
import { computeUniversityMatches } from "../../lib/matching";
import { loadMatchCandidates } from "../../lib/matching-server";

const diagnosticProfileSchema = z.object({
  gpa_brazil: z.number().min(0).max(10),
  annual_budget_brl: z.number().int().min(10_000).max(5_000_000),
  english_level: z.enum(["beginner", "intermediate", "advanced", "fluent"]),
  lens: z.enum(["student", "parent"]).optional().default("student"),
  visitor_id: z.string().trim().max(120).nullable().optional(),
});

export const POST: APIRoute = async ({ request }) => {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ ok: false, error: "JSON inválido." }), {
      status: 400,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }

  const parsed = diagnosticProfileSchema.safeParse(body);
  if (!parsed.success) {
    return new Response(
      JSON.stringify({ ok: false, error: "Dados do perfil inválidos." }),
      {
        status: 400,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      }
    );
  }

  const cookies = parseCookies(request.headers.get("cookie"));
  const visitorId =
    parsed.data.visitor_id || cookies.mirante_vid || `diag_${Date.now().toString(36)}`;
  const utmSource = cookies.mirante_lt_src || cookies.mirante_ft_src || null;
  const utmMedium = cookies.mirante_lt_med || cookies.mirante_ft_med || null;
  const utmCampaign = cookies.mirante_lt_cmp || cookies.mirante_ft_cmp || null;
  const utmContent = cookies.mirante_lt_cnt || cookies.mirante_ft_cnt || null;

  try {
    const sql = getDb();
    const [candidates, fxResult] = await Promise.all([
      loadMatchCandidates(sql),
      getUsdBrlRate(sql).catch(() => ({
        rate: DEFAULT_USD_BRL_RATE,
        source: "fallback" as const,
        provider: "fallback",
      })),
    ]);

    const matchResult = computeUniversityMatches(
      {
        target_degree: "undergrad",
        gpa_brazil: parsed.data.gpa_brazil,
        english_level: parsed.data.english_level,
        annual_budget_brl: parsed.data.annual_budget_brl,
        preferred_unitid: null,
      },
      candidates,
      fxResult.rate,
      12
    );

    const matchedUnitids = matchResult.matches.map((m) => m.unitid);

    await sql`
      INSERT INTO diagnostic_profiles (
        visitor_id,
        gpa_brazil,
        annual_budget_brl,
        english_level,
        matched_unitids,
        lens,
        utm_source,
        utm_medium,
        utm_campaign,
        utm_content
      ) VALUES (
        ${visitorId},
        ${parsed.data.gpa_brazil},
        ${parsed.data.annual_budget_brl},
        ${parsed.data.english_level},
        ${sql.array(matchedUnitids, 23)},
        ${parsed.data.lens},
        ${utmSource},
        ${utmMedium},
        ${utmCampaign},
        ${utmContent}
      )
    `;

    // Record calculator_complete event & increment daily institution stats so Matches Calc. KPI updates
    const topUnitid = matchedUnitids[0] ?? null;
    await sql`
      INSERT INTO product_events (
        event_name,
        visitor_id,
        unitid,
        page_path,
        utm_source,
        utm_medium,
        utm_campaign,
        utm_content,
        properties
      ) VALUES (
        'calculator_complete',
        ${visitorId},
        ${topUnitid},
        '/calculadora',
        ${utmSource},
        ${utmMedium},
        ${utmCampaign},
        ${utmContent},
        ${sql.json({
          total_matches: matchResult.summary.totalMatches,
          lens: parsed.data.lens,
        })}
      )
    `;

    for (const uid of matchedUnitids.slice(0, 5)) {
      await sql`
        INSERT INTO analytics_daily_institution_stats (stat_date, unitid, calculator_matches)
        VALUES (CURRENT_DATE, ${uid}, 1)
        ON CONFLICT (stat_date, unitid) DO UPDATE SET
          calculator_matches = analytics_daily_institution_stats.calculator_matches + 1,
          updated_at = NOW()
      `;
    }

    return new Response(
      JSON.stringify({
        ok: true,
        gpaUs: matchResult.gpaUs,
        fxRate: matchResult.fxRate,
        annualBudgetUsd: matchResult.annualBudgetUsd,
        summary: matchResult.summary,
        matches: matchResult.matches,
      }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[api/diagnostic-profile] Failed: ${msg}`);
    return new Response(
      JSON.stringify({
        ok: false,
        error: "Não foi possível calcular seu diagnóstico agora.",
      }),
      {
        status: 503,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      }
    );
  }
};
