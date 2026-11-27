import type postgres from "postgres";
import { getDb } from "../src/lib/db";
import { computeInstitutionGrades, type GradeInput } from "../src/lib/grading";

interface InstitutionGradeSourceRow extends GradeInput {
  unitid: number;
}

export interface ComputeGradesResult {
  processed: number;
  upserted: number;
}

/**
 * Computes proprietary A+ to D- grades for all institutions in PostgreSQL
 * from their latest IPEDS metrics and Brazil guide flags, and upserts into
 * `institution_grades`.
 */
export async function computeAllInstitutionGrades(
  sql: postgres.Sql = getDb()
): Promise<ComputeGradesResult> {
  const rows = await sql<InstitutionGradeSourceRow[]>`
    WITH latest_metrics AS (
      SELECT DISTINCT ON (unitid)
        unitid,
        acceptance_rate,
        sat_75th_total,
        act_75th_composite,
        retention_rate,
        avg_net_price_usd,
        out_of_state_tuition_usd
      FROM institution_metrics
      ORDER BY unitid, academic_year DESC
    )
    SELECT
      i.unitid,
      m.acceptance_rate,
      m.sat_75th_total,
      m.act_75th_composite,
      m.retention_rate,
      m.avg_net_price_usd,
      m.out_of_state_tuition_usd,
      COALESCE(b.duolingo_accepted, FALSE) AS duolingo_accepted,
      COALESCE(b.english_waiver_available, FALSE) AS english_waiver_available,
      COALESCE(b.intl_scholarships_available, FALSE) AS intl_scholarships_available,
      COALESCE(b.accepts_enem, FALSE) AS accepts_enem
    FROM institutions i
    LEFT JOIN latest_metrics m ON m.unitid = i.unitid
    LEFT JOIN institution_brazil_guides b ON b.unitid = i.unitid
    ORDER BY i.unitid ASC
  `;

  if (rows.length === 0) {
    console.log("[compute-grades] No institutions found to grade.");
    return { processed: 0, upserted: 0 };
  }

  let upserted = 0;

  await sql.begin(async (tx) => {
    for (const row of rows) {
      const grades = computeInstitutionGrades({
        acceptance_rate: row.acceptance_rate,
        sat_75th_total: row.sat_75th_total,
        act_75th_composite: row.act_75th_composite,
        retention_rate: row.retention_rate,
        avg_net_price_usd: row.avg_net_price_usd,
        out_of_state_tuition_usd: row.out_of_state_tuition_usd,
        duolingo_accepted: Boolean(row.duolingo_accepted),
        english_waiver_available: Boolean(row.english_waiver_available),
        intl_scholarships_available: Boolean(row.intl_scholarships_available),
        accepts_enem: Boolean(row.accepts_enem),
      });

      await tx`
        INSERT INTO institution_grades (
          unitid,
          overall_grade,
          academics_grade,
          value_grade,
          intl_friendliness_grade,
          retention_grade,
          numeric_score,
          computed_at
        ) VALUES (
          ${row.unitid},
          ${grades.overall_grade},
          ${grades.academics_grade},
          ${grades.value_grade},
          ${grades.intl_friendliness_grade},
          ${grades.retention_grade},
          ${grades.numeric_score},
          NOW()
        )
        ON CONFLICT (unitid) DO UPDATE SET
          overall_grade = EXCLUDED.overall_grade,
          academics_grade = EXCLUDED.academics_grade,
          value_grade = EXCLUDED.value_grade,
          intl_friendliness_grade = EXCLUDED.intl_friendliness_grade,
          retention_grade = EXCLUDED.retention_grade,
          numeric_score = EXCLUDED.numeric_score,
          computed_at = NOW()
      `;
      upserted++;
    }
  });

  console.log(
    `[compute-grades] Computed and upserted grades for ${upserted} institutions.`
  );
  return { processed: rows.length, upserted };
}

if (import.meta.main) {
  const sql = getDb();
  computeAllInstitutionGrades(sql)
    .catch((err) => {
      console.error("[compute-grades] Failed:", err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await sql.end({ timeout: 5 });
    });
}
