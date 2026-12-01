export const SCORECARD_API_BASE =
  "https://api.data.gov/ed/collegescorecard/v1/schools";

export interface RawScorecardRecord {
  id?: number | null;
  "latest.completion.completion_rate_4yr_150nt"?: number | null;
  "latest.completion.completion_rate_less_than_4yr_150nt"?: number | null;
  "latest.earnings.10_yrs_after_entry.median"?: number | null;
}

export interface NormalizedScorecardMetrics {
  unitid: number;
  graduation_rate_6yr: number | null;
  median_earnings_10yr_usd: number | null;
}

function toFiniteNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

/**
 * Normalizes a flat College Scorecard API item into MiranteUSA metrics:
 * - completion_rate_* (0.0–1.0) -> percentage rounded to 2 decimal places
 * - 10-year median post-graduation earnings -> rounded USD integer
 */
export function normalizeScorecardRecord(
  raw: RawScorecardRecord
): NormalizedScorecardMetrics | null {
  const unitid = toFiniteNumber(raw.id);
  if (unitid === null || !Number.isInteger(unitid) || unitid <= 0) {
    return null;
  }

  const rawRate =
    toFiniteNumber(raw["latest.completion.completion_rate_4yr_150nt"]) ??
    toFiniteNumber(raw["latest.completion.completion_rate_less_than_4yr_150nt"]);

  const graduation_rate_6yr =
    rawRate !== null && rawRate >= 0
      ? Math.min(100, Math.round((rawRate <= 1 ? rawRate * 100 : rawRate) * 100) / 100)
      : null;

  const rawEarnings = toFiniteNumber(raw["latest.earnings.10_yrs_after_entry.median"]);
  const median_earnings_10yr_usd =
    rawEarnings !== null && rawEarnings > 0 ? Math.round(rawEarnings) : null;

  return {
    unitid,
    graduation_rate_6yr,
    median_earnings_10yr_usd,
  };
}

export async function fetchScorecardBatch(
  unitids: number[],
  apiKey: string
): Promise<NormalizedScorecardMetrics[]> {
  if (unitids.length === 0) return [];

  const fields = [
    "id",
    "latest.completion.completion_rate_4yr_150nt",
    "latest.completion.completion_rate_less_than_4yr_150nt",
    "latest.earnings.10_yrs_after_entry.median",
  ].join(",");

  const url = `${SCORECARD_API_BASE}?api_key=${encodeURIComponent(apiKey)}&id=${unitids.join(",")}&per_page=100&fields=${encodeURIComponent(fields)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) {
    throw new Error(`College Scorecard API HTTP ${res.status}`);
  }

  const json = (await res.json()) as { results?: RawScorecardRecord[] };
  const results = Array.isArray(json.results) ? json.results : [];
  return results
    .map(normalizeScorecardRecord)
    .filter((item): item is NormalizedScorecardMetrics => item !== null);
}
