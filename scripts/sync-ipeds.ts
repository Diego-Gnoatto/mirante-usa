import { getDb } from "../src/lib/db";
import { CURATED_MVP_UNITIDS } from "./curated-unitids";
import {
  fetchIpedsBundlesForUnitids,
  normalizeIpedsBundle,
  type NormalizedInstitutionBundle,
} from "./ipeds-client";

export interface SyncIpedsResult {
  requested: number;
  syncedInstitutions: number;
  syncedMetrics: number;
  syncedMajors: number;
}

function parseLimitArg(argv: string[]): number {
  const limitFlag = argv.find((arg) => arg.startsWith("--limit="));
  if (!limitFlag) return CURATED_MVP_UNITIDS.length;
  const raw = Number(limitFlag.split("=")[1]);
  if (!Number.isFinite(raw) || raw <= 0) {
    return CURATED_MVP_UNITIDS.length;
  }
  return Math.min(Math.trunc(raw), CURATED_MVP_UNITIDS.length);
}

/**
 * Fetches IPEDS data for curated institutions, normalizes metrics/majors,
 * and upserts them into PostgreSQL.
 */
export async function syncIpeds(
  limit = CURATED_MVP_UNITIDS.length
): Promise<SyncIpedsResult> {
  const targetUnitids = CURATED_MVP_UNITIDS.slice(0, limit);
  console.log(
    `[sync-ipeds] Fetching Urban Institute IPEDS data for ${targetUnitids.length} institutions...`
  );

  const rawBundles = await fetchIpedsBundlesForUnitids(targetUnitids);
  const usedSlugs = new Set<string>();
  const normalized: NormalizedInstitutionBundle[] = rawBundles.map((bundle) =>
    normalizeIpedsBundle(bundle, usedSlugs)
  );

  const sql = getDb();
  let syncedInstitutions = 0;
  let syncedMetrics = 0;
  let syncedMajors = 0;

  try {
    await sql.begin(async (tx) => {
      for (const item of normalized) {
        const inst = item.institution;
        const m = item.metrics;

        await tx`
          INSERT INTO institutions (
            unitid,
            slug,
            inst_name,
            city,
            state_abbr,
            inst_control,
            website_url,
            latitude,
            longitude,
            top_majors_pt,
            is_curated_mvp,
            updated_at
          ) VALUES (
            ${inst.unitid},
            ${inst.slug},
            ${inst.inst_name},
            ${inst.city},
            ${inst.state_abbr},
            ${inst.inst_control},
            ${inst.website_url},
            ${inst.latitude},
            ${inst.longitude},
            ${tx.array(inst.top_majors_pt, 25)},
            ${inst.is_curated_mvp},
            NOW()
          )
          ON CONFLICT (unitid) DO UPDATE SET
            slug = EXCLUDED.slug,
            inst_name = EXCLUDED.inst_name,
            city = EXCLUDED.city,
            state_abbr = EXCLUDED.state_abbr,
            inst_control = EXCLUDED.inst_control,
            website_url = EXCLUDED.website_url,
            latitude = EXCLUDED.latitude,
            longitude = EXCLUDED.longitude,
            top_majors_pt = EXCLUDED.top_majors_pt,
            is_curated_mvp = EXCLUDED.is_curated_mvp,
            updated_at = NOW()
        `;
        syncedInstitutions++;

        await tx`
          INSERT INTO institution_metrics (
            unitid,
            academic_year,
            out_of_state_tuition_usd,
            room_and_board_usd,
            books_supplies_usd,
            avg_net_price_usd,
            intl_aid_estimates_usd,
            acceptance_rate,
            sat_75th_total,
            act_75th_composite,
            retention_rate,
            total_enrollment
          ) VALUES (
            ${m.unitid},
            ${m.academic_year},
            ${m.out_of_state_tuition_usd},
            ${m.room_and_board_usd},
            ${m.books_supplies_usd},
            ${m.avg_net_price_usd},
            ${tx.json({
              no_aid: m.intl_aid_estimates_usd.no_aid,
              avg_grant: m.intl_aid_estimates_usd.avg_grant,
              merit_scholarship: m.intl_aid_estimates_usd.merit_scholarship,
            })},
            ${m.acceptance_rate},
            ${m.sat_75th_total},
            ${m.act_75th_composite},
            ${m.retention_rate},
            ${m.total_enrollment}
          )
          ON CONFLICT (unitid, academic_year) DO UPDATE SET
            out_of_state_tuition_usd = EXCLUDED.out_of_state_tuition_usd,
            room_and_board_usd = EXCLUDED.room_and_board_usd,
            books_supplies_usd = EXCLUDED.books_supplies_usd,
            avg_net_price_usd = EXCLUDED.avg_net_price_usd,
            intl_aid_estimates_usd = EXCLUDED.intl_aid_estimates_usd,
            acceptance_rate = EXCLUDED.acceptance_rate,
            sat_75th_total = EXCLUDED.sat_75th_total,
            act_75th_composite = EXCLUDED.act_75th_composite,
            retention_rate = EXCLUDED.retention_rate,
            total_enrollment = EXCLUDED.total_enrollment
        `;
        syncedMetrics++;

        for (const major of item.majors) {
          await tx`
            INSERT INTO institution_majors (
              unitid,
              academic_year,
              cipcode,
              major_name_pt,
              award_level,
              awards_count
            ) VALUES (
              ${major.unitid},
              ${major.academic_year},
              ${major.cipcode},
              ${major.major_name_pt},
              ${major.award_level},
              ${major.awards_count}
            )
            ON CONFLICT (unitid, academic_year, cipcode, award_level) DO UPDATE SET
              major_name_pt = EXCLUDED.major_name_pt,
              awards_count = EXCLUDED.awards_count
          `;
          syncedMajors++;
        }
      }
    });

    console.log(
      `[sync-ipeds] Completed: ${syncedInstitutions} institutions, ${syncedMetrics} metric rows, ${syncedMajors} major rows.`
    );
    return {
      requested: targetUnitids.length,
      syncedInstitutions,
      syncedMetrics,
      syncedMajors,
    };
  } finally {
    await sql.end({ timeout: 5 });
  }
}

if (import.meta.main) {
  const limit = parseLimitArg(process.argv.slice(2));
  syncIpeds(limit).catch((err) => {
    console.error("[sync-ipeds] Ingestion failed:", err);
    process.exit(1);
  });
}
