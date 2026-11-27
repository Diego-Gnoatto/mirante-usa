import type postgres from "postgres";
import { getDb, type IntlAidEstimatesUsd } from "./db";
import type { MatchCandidate } from "./matching";

function toFiniteNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function parseIntlAidEstimates(value: unknown): IntlAidEstimatesUsd | null {
  let raw: unknown = value;
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!raw || typeof raw !== "object") {
    return null;
  }
  const rec = raw as Record<string, unknown>;
  const noAid = toFiniteNumber(rec.no_aid);
  const avgGrant = toFiniteNumber(rec.avg_grant);
  const meritScholarship = toFiniteNumber(rec.merit_scholarship);
  if (noAid === null && avgGrant === null && meritScholarship === null) {
    return null;
  }
  return {
    no_aid: noAid,
    avg_grant: avgGrant,
    merit_scholarship: meritScholarship,
  };
}

/**
 * Loads match candidates dynamically from `v_institutions_current`.
 * Server-only helper so `src/lib/matching.ts` remains browser-safe for Astro client scripts.
 */
export async function loadMatchCandidates(
  sql?: postgres.Sql
): Promise<MatchCandidate[]> {
  const db = sql ?? getDb();
  const rows = await db<Record<string, unknown>[]>`
    SELECT
      unitid,
      slug,
      inst_name,
      city,
      state_abbr,
      inst_control,
      acceptance_rate,
      recommended_gpa_us,
      out_of_state_tuition_usd,
      room_and_board_usd,
      books_supplies_usd,
      avg_net_price_usd,
      intl_aid_estimates_usd,
      duolingo_accepted,
      english_waiver_available,
      intl_scholarships_available,
      min_toefl_ibt,
      min_ielts,
      duolingo_min_score,
      overall_grade,
      numeric_score
    FROM v_institutions_current
    ORDER BY numeric_score DESC NULLS LAST, inst_name ASC
  `;

  return rows.map((row) => ({
    unitid: Number(row.unitid),
    slug: String(row.slug ?? ""),
    inst_name: String(row.inst_name ?? ""),
    city: String(row.city ?? ""),
    state_abbr: String(row.state_abbr ?? ""),
    inst_control: toFiniteNumber(row.inst_control) ?? undefined,
    acceptance_rate: toFiniteNumber(row.acceptance_rate),
    recommended_gpa_us: toFiniteNumber(row.recommended_gpa_us),
    out_of_state_tuition_usd: toFiniteNumber(row.out_of_state_tuition_usd),
    room_and_board_usd: toFiniteNumber(row.room_and_board_usd),
    books_supplies_usd: toFiniteNumber(row.books_supplies_usd),
    avg_net_price_usd: toFiniteNumber(row.avg_net_price_usd),
    intl_aid_estimates_usd: parseIntlAidEstimates(row.intl_aid_estimates_usd),
    duolingo_accepted: Boolean(row.duolingo_accepted),
    english_waiver_available: Boolean(row.english_waiver_available),
    intl_scholarships_available: Boolean(row.intl_scholarships_available),
    min_toefl_ibt: toFiniteNumber(row.min_toefl_ibt),
    min_ielts: toFiniteNumber(row.min_ielts),
    duolingo_min_score: toFiniteNumber(row.duolingo_min_score),
    overall_grade: typeof row.overall_grade === "string" ? row.overall_grade : null,
    numeric_score: toFiniteNumber(row.numeric_score),
  }));
}
