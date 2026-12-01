import { getDb, readEnv } from "../src/lib/db";
import { fetchScorecardBatch } from "./scorecard-client";

const BATCH_SIZE = 50;

export async function syncScorecardMetrics(): Promise<{
  totalUnitids: number;
  updatedRows: number;
}> {
  const apiKey = readEnv("SCORECARD_API_KEY")?.trim() || "DEMO_KEY";
  const sql = getDb();

  try {
    const institutions = await sql<{ unitid: number }[]>`
      SELECT unitid FROM institutions ORDER BY unitid ASC
    `;
    const unitids = institutions.map((row) => Number(row.unitid));
    if (unitids.length === 0) {
      console.log("[sync-scorecard] No institutions found in database.");
      return { totalUnitids: 0, updatedRows: 0 };
    }

    console.log(
      `[sync-scorecard] Fetching College Scorecard ROI metrics for ${unitids.length} institutions...`
    );

    let updatedRows = 0;
    for (let i = 0; i < unitids.length; i += BATCH_SIZE) {
      const batch = unitids.slice(i, i + BATCH_SIZE);
      const metrics = await fetchScorecardBatch(batch, apiKey);

      await sql.begin(async (tx) => {
        for (const item of metrics) {
          const updated = await tx`
            UPDATE institution_metrics
            SET
              graduation_rate_6yr = COALESCE(${item.graduation_rate_6yr}, graduation_rate_6yr),
              median_earnings_10yr_usd = COALESCE(${item.median_earnings_10yr_usd}, median_earnings_10yr_usd)
            WHERE unitid = ${item.unitid}
              AND academic_year = (
                SELECT MAX(academic_year) FROM institution_metrics WHERE unitid = ${item.unitid}
              )
          `;
          updatedRows += updated.count;
        }
      });
    }

    console.log(
      `[sync-scorecard] Completed: updated ROI metrics for ${updatedRows} institution metric rows.`
    );
    return { totalUnitids: unitids.length, updatedRows };
  } finally {
    await sql.end({ timeout: 5 });
  }
}

if (import.meta.main) {
  syncScorecardMetrics().catch((err) => {
    console.error("[sync-scorecard] Ingestion failed:", err);
    process.exit(1);
  });
}
