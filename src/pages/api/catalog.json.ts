import type { APIRoute } from "astro";
import { getDb } from "../../lib/db";
import { toCatalogInstitution, type CatalogInstitution } from "../../lib/catalog";

export const CATALOG_CDN_CACHE_CONTROL =
  "public, s-maxage=3600, stale-while-revalidate=86400";

export async function loadCompactCatalog(
  sql = getDb()
): Promise<CatalogInstitution[]> {
  const rows = await sql<Record<string, unknown>[]>`
    SELECT
      unitid,
      slug,
      inst_name,
      city,
      state_abbr,
      inst_control,
      website_url,
      top_majors_pt,
      is_curated_mvp,
      academic_year,
      out_of_state_tuition_usd,
      room_and_board_usd,
      books_supplies_usd,
      avg_net_price_usd,
      acceptance_rate,
      sat_75th_total,
      act_75th_composite,
      retention_rate,
      total_enrollment,
      overall_grade,
      academics_grade,
      value_grade,
      intl_friendliness_grade,
      retention_grade,
      numeric_score,
      min_toefl_ibt,
      min_ielts,
      duolingo_accepted,
      duolingo_min_score,
      english_waiver_available,
      recommended_gpa_us,
      accepts_enem,
      intl_scholarships_available
    FROM v_institutions_current
    ORDER BY numeric_score DESC NULLS LAST, acceptance_rate ASC NULLS LAST, inst_name ASC
  `;
  return rows.map(toCatalogInstitution);
}

export async function handleCatalogRequest(
  loadFn: () => Promise<CatalogInstitution[]> = () => loadCompactCatalog()
): Promise<Response> {
  try {
    const institutions = await loadFn();
    return new Response(JSON.stringify(institutions), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=300, stale-while-revalidate=86400",
        "CDN-Cache-Control": CATALOG_CDN_CACHE_CONTROL,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`[api/catalog.json] Failed to load catalog: ${message}`);
    return new Response(
      JSON.stringify({
        error: "Catálogo temporariamente indisponível.",
        institutions: [],
      }),
      {
        status: 503,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
        },
      }
    );
  }
}

export const GET: APIRoute = async () => {
  return handleCatalogRequest();
};
