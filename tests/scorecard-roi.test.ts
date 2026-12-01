import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { normalizeScorecardRecord } from "../scripts/scorecard-client";

describe("College Scorecard ROI migration and normalization", () => {
  test("002_scorecard_roi_columns.sql defines ROI columns and exposes them in v_institutions_current", () => {
    const sql = readFileSync("supabase/migrations/002_scorecard_roi_columns.sql", "utf-8");
    expect(sql).toContain("graduation_rate_6yr");
    expect(sql).toContain("median_earnings_10yr_usd");
    expect(sql).toContain("median_earnings_4yr_usd");
    expect(sql).toContain("CREATE OR REPLACE VIEW v_institutions_current");
  });

  test("normalizeScorecardRecord converts completion ratio and earnings cleanly", () => {
    const fourYr = normalizeScorecardRecord({
      id: 134130,
      "latest.completion.completion_rate_4yr_150nt": 0.9112,
      "latest.completion.completion_rate_less_than_4yr_150nt": null,
      "latest.earnings.10_yrs_after_entry.median": 71588.4,
    });
    expect(fourYr).toEqual({
      unitid: 134130,
      graduation_rate_6yr: 91.12,
      median_earnings_10yr_usd: 71588,
    });

    const twoYr = normalizeScorecardRecord({
      id: 135717,
      "latest.completion.completion_rate_4yr_150nt": null,
      "latest.completion.completion_rate_less_than_4yr_150nt": 0.345,
      "latest.earnings.10_yrs_after_entry.median": 38400,
    });
    expect(twoYr).toEqual({
      unitid: 135717,
      graduation_rate_6yr: 34.5,
      median_earnings_10yr_usd: 38400,
    });

    expect(
      normalizeScorecardRecord({
        id: 999999,
        "latest.completion.completion_rate_4yr_150nt": null,
        "latest.earnings.10_yrs_after_entry.median": null,
      })
    ).toEqual({
      unitid: 999999,
      graduation_rate_6yr: null,
      median_earnings_10yr_usd: null,
    });
  });
});
