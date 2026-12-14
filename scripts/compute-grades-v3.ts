import { getDb } from "../src/lib/db";
import {
  computeTwoTierGrades,
  type TwoTierGradingInput,
} from "../src/lib/grading-v3";

export async function runComputeGradesV3(sql = getDb()): Promise<number> {
  const rows = await sql<Record<string, unknown>[]>`
    SELECT
      unitid,
      inst_name,
      inst_control,
      carnegie_tier,
      acceptance_rate,
      sat_75th_total,
      act_75th_composite,
      student_faculty_ratio,
      retention_rate,
      graduation_rate_6yr,
      median_earnings_10yr_usd,
      out_of_state_tuition_usd,
      room_and_board_usd,
      openalex_works_count,
      openalex_cited_by_count,
      estimated_annual_living_usd,
      bea_rpp_index,
      cds_verification_status,
      avg_intl_aid_award_usd,
      pct_intl_ug_awarded,
      need_blind_intl,
      meets_full_need_intl,
      merit_aid_available_intl,
      intl_scholarships_available,
      duolingo_accepted,
      duolingo_min_score,
      min_toefl_ibt,
      english_waiver_available,
      test_optional,
      accepts_enem,
      brasa_chapter_active,
      is_top5_in_state,
      state_brazil_share_pct,
      stem_awards_share_pct,
      stem_majors_count,
      is_verified_partner,
      partner_tier
    FROM v_institutions_v3
    ORDER BY unitid ASC
  `;

  const numOrNull = (v: unknown): number | null => {
    if (v === null || v === undefined || v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };

  let updated = 0;
  for (const row of rows) {
    const input: TwoTierGradingInput = {
      unitid: Number(row.unitid),
      inst_control: Number(row.inst_control ?? 1),
      carnegie_tier: typeof row.carnegie_tier === "string" ? row.carnegie_tier : null,
      acceptance_rate: numOrNull(row.acceptance_rate),
      sat_75th_total: numOrNull(row.sat_75th_total),
      act_75th_composite: numOrNull(row.act_75th_composite),
      student_faculty_ratio: numOrNull(row.student_faculty_ratio),
      retention_rate: numOrNull(row.retention_rate),
      graduation_rate_150: numOrNull(row.graduation_rate_6yr),
      median_earnings_10yr_usd: numOrNull(row.median_earnings_10yr_usd),
      out_of_state_tuition_usd: numOrNull(row.out_of_state_tuition_usd),
      room_and_board_usd: numOrNull(row.room_and_board_usd),
      openalex_works_count: numOrNull(row.openalex_works_count),
      openalex_cited_by_count: numOrNull(row.openalex_cited_by_count),
      estimated_annual_living_usd: numOrNull(row.estimated_annual_living_usd),
      bea_rpp_index: numOrNull(row.bea_rpp_index),
      cds_verification_status:
        row.cds_verification_status === "cds_verified" ||
        row.cds_verification_status === "official_site_verified" ||
        row.cds_verification_status === "federal_estimate"
          ? row.cds_verification_status
          : null,
      cds_avg_intl_aid_award_usd: numOrNull(row.avg_intl_aid_award_usd),
      cds_pct_intl_ug_awarded: numOrNull(row.pct_intl_ug_awarded),
      cds_need_blind_intl: Boolean(row.need_blind_intl),
      cds_meets_full_need_intl: Boolean(row.meets_full_need_intl),
      cds_merit_aid_available_intl: Boolean(row.merit_aid_available_intl),
      intl_scholarships_available: Boolean(row.intl_scholarships_available),
      duolingo_accepted: Boolean(row.duolingo_accepted),
      duolingo_min_score: numOrNull(row.duolingo_min_score),
      min_toefl_ibt: numOrNull(row.min_toefl_ibt),
      english_waiver_available: Boolean(row.english_waiver_available),
      test_policy: row.test_optional ? "test_optional" : "required",
      accepts_enem: Boolean(row.accepts_enem),
      brasa_chapter_active: Boolean(row.brasa_chapter_active),
      is_top5_in_state: Boolean(row.is_top5_in_state),
      state_brazil_share_pct: numOrNull(row.state_brazil_share_pct),
      stem_awards_share_pct: numOrNull(row.stem_awards_share_pct),
      stem_majors_count: numOrNull(row.stem_majors_count),
      is_verified_partner: Boolean(row.is_verified_partner),
      partner_tier: typeof row.partner_tier === "string" ? row.partner_tier : "none",
    };

    const res = computeTwoTierGrades(input);

    await sql`
      UPDATE institution_grades_v2
      SET
        us_objective_score = ${res.us_objective_score},
        us_objective_grade = ${res.us_objective_grade},
        br_access_score = ${res.br_access_score},
        br_access_grade = ${res.br_access_grade},
        br_data_confidence = ${res.br_data_confidence},
        tier_breakdown = ${sql.json(res.tier_breakdown)},
        computed_at = NOW()
      WHERE unitid = ${input.unitid}
    `;
    updated++;
  }

  return updated;
}

if (import.meta.main) {
  const sql = getDb();
  runComputeGradesV3(sql)
    .then(async (count) => {
      const akron = await sql<
        {
          inst_name: string;
          us_objective_grade: string;
          us_objective_score: string;
          br_access_grade: string;
          br_access_score: string;
          estimated_annual_living_usd: number;
          vs_us_avg_pct: string;
          avg_intl_aid_award_usd: number;
        }[]
      >`
        SELECT
          inst_name,
          us_objective_grade,
          us_objective_score,
          br_access_grade,
          br_access_score,
          estimated_annual_living_usd,
          vs_us_avg_pct,
          avg_intl_aid_award_usd
        FROM v_institutions_v3
        WHERE unitid = 200800
      `;
      console.log(`[compute-grades-v3] Updated Two-Tier scores for ${count} institutions.`);
      if (akron[0]) {
        console.log("[compute-grades-v3] Akron (200800) verification:", akron[0]);
      }
      await sql.end({ timeout: 5 });
    })
    .catch((err) => {
      console.error("[compute-grades-v3] Failed:", err);
      process.exit(1);
    });
}
