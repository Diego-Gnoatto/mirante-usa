import type postgres from "postgres";
import { getDb } from "../src/lib/db";
import { computeInstitutionGradesV2, type GradeV2Input } from "../src/lib/grading-v2";

interface GradeV2SourceRow extends GradeV2Input {
  unitid: number;
}

export async function computeAllInstitutionGradesV2(
  sql: postgres.Sql = getDb()
): Promise<{ processed: number; upserted: number }> {
  const rows = await sql<GradeV2SourceRow[]>`
    WITH latest_metrics AS (
      SELECT DISTINCT ON (unitid)
        unitid,
        acceptance_rate,
        sat_75th_total,
        act_75th_composite,
        retention_rate,
        graduation_rate_6yr,
        median_earnings_10yr_usd,
        avg_net_price_usd,
        out_of_state_tuition_usd,
        intl_student_share
      FROM institution_metrics
      ORDER BY unitid, academic_year DESC
    )
    SELECT
      i.unitid,
      m.acceptance_rate,
      m.sat_75th_total,
      m.act_75th_composite,
      m.retention_rate,
      m.graduation_rate_6yr,
      m.median_earnings_10yr_usd,
      m.avg_net_price_usd,
      m.out_of_state_tuition_usd,
      i.carnegie_tier,
      i.openalex_h_index,
      i.openalex_cited_by_count,
      m.intl_student_share,
      COALESCE(b.duolingo_accepted, FALSE) AS duolingo_accepted,
      COALESCE(b.english_waiver_available, FALSE) AS english_waiver_available,
      COALESCE(b.intl_scholarships_available, FALSE) AS intl_scholarships_available,
      COALESCE(b.accepts_enem, FALSE) AS accepts_enem,
      COALESCE(b.no_application_fee, FALSE) AS no_application_fee,
      COALESCE(b.test_optional, TRUE) AS test_optional,
      COALESCE(b.offers_pathway_program, FALSE) AS offers_pathway_program
    FROM institutions i
    LEFT JOIN latest_metrics m ON m.unitid = i.unitid
    LEFT JOIN institution_brazil_guides b ON b.unitid = i.unitid
    ORDER BY i.unitid ASC
  `;

  if (rows.length === 0) {
    console.log("[compute-grades-v2] No institutions found.");
    return { processed: 0, upserted: 0 };
  }

  let upserted = 0;

  await sql.begin(async (tx) => {
    for (const row of rows) {
      const grades = computeInstitutionGradesV2(row);
      await tx`
        INSERT INTO institution_grades_v2 (
          unitid,
          overall_grade_v2,
          academics_grade_v2,
          roi_value_grade_v2,
          research_grade_v2,
          intl_support_grade_v2,
          retention_grade_v2,
          numeric_score_v2,
          score_breakdown,
          data_completeness_pct,
          computed_at
        ) VALUES (
          ${row.unitid},
          ${grades.overall_grade_v2},
          ${grades.academics_grade_v2},
          ${grades.roi_value_grade_v2},
          ${grades.research_grade_v2},
          ${grades.intl_support_grade_v2},
          ${grades.retention_grade_v2},
          ${grades.numeric_score_v2},
          ${tx.json(grades.score_breakdown as unknown as postgres.JSONValue)},
          ${grades.data_completeness_pct},
          NOW()
        )
        ON CONFLICT (unitid) DO UPDATE SET
          overall_grade_v2 = EXCLUDED.overall_grade_v2,
          academics_grade_v2 = EXCLUDED.academics_grade_v2,
          roi_value_grade_v2 = EXCLUDED.roi_value_grade_v2,
          research_grade_v2 = EXCLUDED.research_grade_v2,
          intl_support_grade_v2 = EXCLUDED.intl_support_grade_v2,
          retention_grade_v2 = EXCLUDED.retention_grade_v2,
          numeric_score_v2 = EXCLUDED.numeric_score_v2,
          score_breakdown = EXCLUDED.score_breakdown,
          data_completeness_pct = EXCLUDED.data_completeness_pct,
          computed_at = NOW()
      `;
      upserted++;
    }
  });

  console.log(`[compute-grades-v2] Upserted Rating v2 for ${upserted} institutions.`);
  return { processed: rows.length, upserted };
}

if (import.meta.main) {
  const sql = getDb();
  computeAllInstitutionGradesV2(sql)
    .catch((err) => {
      console.error("[compute-grades-v2] Failed:", err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await sql.end({ timeout: 5 });
    });
}
