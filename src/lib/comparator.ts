import type postgres from "postgres";
import { formatBrl, formatUsd, usdToBrl } from "./currency";
import { getDb, type InstitutionFull, type IntlAidEstimatesUsd } from "./db";
import {
  controlLabelPt,
  formatAcceptanceRate,
  gradeToTier,
  type GradeTier,
} from "./directory-ui";
import {
  formatBrazilianGpaEquivalent,
  formatFallDeadline,
  formatRetentionRate,
  formatTestScore75th,
} from "./institution-profile";

export const MAX_COMPARE_IDS = 4;
const PG_INT4_MAX = 2_147_483_647;

export interface ComparisonInstitution {
  unitid: number;
  slug: string;
  instName: string;
  city: string;
  stateAbbr: string;
  controlLabel: string;
  overallGrade: string;
  overallTier: GradeTier;
  academicsGrade: string;
  academicsTier: GradeTier;
  valueGrade: string;
  valueTier: GradeTier;
  intlFriendlinessGrade: string;
  intlFriendlinessTier: GradeTier;
  retentionGrade: string;
  retentionTier: GradeTier;
  tuitionUsd: number | null;
  tuitionUsdLabel: string;
  tuitionBrlLabel: string;
  roomBoardUsdLabel: string;
  roomBoardBrlLabel: string;
  netCostUsd: number | null;
  netCostUsdLabel: string;
  netCostBrlLabel: string;
  acceptanceRateLabel: string;
  satLabel: string;
  actLabel: string;
  retentionLabel: string;
  gpaLabel: string;
  toeflLabel: string;
  ieltsLabel: string;
  duolingoLabel: string;
  englishWaiverLabel: string;
  wesLabel: string;
  enemLabel: string;
  scholarshipsLabel: string;
  scholarshipNotes: string | null;
  deadlineLabel: string;
  topMajors: string[];
}

function toFiniteNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function toSafeWebsiteUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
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
  const record = raw as Record<string, unknown>;
  const noAid = toFiniteNumber(record.no_aid);
  const avgGrant = toFiniteNumber(record.avg_grant);
  const meritScholarship = toFiniteNumber(record.merit_scholarship);

  if (noAid === null && avgGrant === null && meritScholarship === null) {
    return null;
  }
  return {
    no_aid: noAid,
    avg_grant: avgGrant,
    merit_scholarship: meritScholarship,
  };
}

function normalizeInstitutionRow(row: Record<string, unknown>): InstitutionFull {
  const topMajorsRaw = row.top_majors_pt;
  const topMajorsPt = Array.isArray(topMajorsRaw)
    ? topMajorsRaw.filter(
        (item): item is string => typeof item === "string" && item.trim().length > 0
      )
    : [];

  return {
    unitid: Number(row.unitid),
    slug: String(row.slug ?? ""),
    inst_name: String(row.inst_name ?? ""),
    city: String(row.city ?? ""),
    state_abbr: String(row.state_abbr ?? ""),
    inst_control: Number(row.inst_control ?? 0),
    website_url: toSafeWebsiteUrl(row.website_url),
    latitude: toFiniteNumber(row.latitude),
    longitude: toFiniteNumber(row.longitude),
    top_majors_pt: topMajorsPt,
    is_curated_mvp: Boolean(row.is_curated_mvp),
    updated_at:
      row.updated_at instanceof Date || typeof row.updated_at === "string"
        ? row.updated_at
        : new Date().toISOString(),
    academic_year: toFiniteNumber(row.academic_year),
    out_of_state_tuition_usd: toFiniteNumber(row.out_of_state_tuition_usd),
    room_and_board_usd: toFiniteNumber(row.room_and_board_usd),
    books_supplies_usd: toFiniteNumber(row.books_supplies_usd),
    avg_net_price_usd: toFiniteNumber(row.avg_net_price_usd),
    intl_aid_estimates_usd: parseIntlAidEstimates(row.intl_aid_estimates_usd),
    acceptance_rate: toFiniteNumber(row.acceptance_rate),
    sat_75th_total: toFiniteNumber(row.sat_75th_total),
    act_75th_composite: toFiniteNumber(row.act_75th_composite),
    retention_rate: toFiniteNumber(row.retention_rate),
    total_enrollment: toFiniteNumber(row.total_enrollment),
    overall_grade: typeof row.overall_grade === "string" ? row.overall_grade : null,
    academics_grade: typeof row.academics_grade === "string" ? row.academics_grade : null,
    value_grade: typeof row.value_grade === "string" ? row.value_grade : null,
    intl_friendliness_grade:
      typeof row.intl_friendliness_grade === "string" ? row.intl_friendliness_grade : null,
    retention_grade: typeof row.retention_grade === "string" ? row.retention_grade : null,
    numeric_score: toFiniteNumber(row.numeric_score),
    min_toefl_ibt: toFiniteNumber(row.min_toefl_ibt),
    min_ielts: toFiniteNumber(row.min_ielts),
    duolingo_accepted: Boolean(row.duolingo_accepted),
    duolingo_min_score: toFiniteNumber(row.duolingo_min_score),
    english_waiver_available: Boolean(row.english_waiver_available),
    recommended_gpa_us: toFiniteNumber(row.recommended_gpa_us),
    requires_wes_evaluation: Boolean(row.requires_wes_evaluation),
    accepts_enem: Boolean(row.accepts_enem),
    intl_scholarships_available: Boolean(row.intl_scholarships_available),
    scholarship_notes_pt:
      typeof row.scholarship_notes_pt === "string" ? row.scholarship_notes_pt : null,
    application_deadline_fall:
      row.application_deadline_fall instanceof Date ||
      typeof row.application_deadline_fall === "string"
        ? row.application_deadline_fall
        : null,
    curator_notes_pt:
      typeof row.curator_notes_pt === "string" ? row.curator_notes_pt : null,
  };
}

/**
 * Parses and sanitizes comma-separated institution `unitid` tokens.
 * Rejects non-numeric, zero, negative, or fractional values, deduplicates
 * preserving order, and caps at 4 items.
 */
export function parseCompareIds(rawIds: string | null): number[] {
  if (!rawIds || typeof rawIds !== "string") {
    return [];
  }

  const result: number[] = [];
  const seen = new Set<number>();

  for (const token of rawIds.split(",")) {
    const trimmed = token.trim();
    if (!/^\d+$/.test(trimmed)) {
      continue;
    }

    const parsed = Number(trimmed);
    if (!Number.isSafeInteger(parsed) || parsed <= 0 || seen.has(parsed)) {
      continue;
    }

    seen.add(parsed);
    result.push(parsed);

    if (result.length >= MAX_COMPARE_IDS) {
      break;
    }
  }

  return result;
}

/**
 * Fetches full institution records from `v_institutions_current` for up to 4
 * sanitized `unitid`s, preserving the caller's requested order.
 */
export async function getComparedInstitutions(
  ids: number[],
  sql?: postgres.Sql
): Promise<InstitutionFull[]> {
  const validIds: number[] = [];
  const seen = new Set<number>();

  for (const rawId of ids) {
    if (
      typeof rawId === "number" &&
      Number.isInteger(rawId) &&
      rawId > 0 &&
      rawId <= PG_INT4_MAX &&
      !seen.has(rawId)
    ) {
      seen.add(rawId);
      validIds.push(rawId);
      if (validIds.length >= MAX_COMPARE_IDS) {
        break;
      }
    }
  }

  if (validIds.length === 0) {
    return [];
  }

  const db = sql ?? getDb();
  const rows = await db<Record<string, unknown>[]>`
    SELECT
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
      updated_at,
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
      requires_wes_evaluation,
      accepts_enem,
      intl_scholarships_available,
      scholarship_notes_pt,
      application_deadline_fall,
      curator_notes_pt
    FROM v_institutions_current
    WHERE unitid = ANY(${validIds})
  `;

  const byId = new Map<number, InstitutionFull>();
  for (const rawRow of rows) {
    const normalized = normalizeInstitutionRow(rawRow);
    if (Number.isInteger(normalized.unitid) && normalized.unitid > 0) {
      byId.set(normalized.unitid, normalized);
    }
  }

  const ordered: InstitutionFull[] = [];
  for (const id of validIds) {
    const match = byId.get(id);
    if (match) {
      ordered.push(match);
    }
  }

  return ordered;
}

function formatUsdBrlPair(
  usdAmount: number | null,
  fxRate: number
): { usd: number | null; usdLabel: string; brlLabel: string } {
  if (usdAmount === null || !Number.isFinite(usdAmount)) {
    return {
      usd: null,
      usdLabel: "Não informado",
      brlLabel: "Não informado",
    };
  }
  const brl = usdToBrl(usdAmount, fxRate);
  return {
    usd: usdAmount,
    usdLabel: formatUsd(usdAmount),
    brlLabel: formatBrl(brl),
  };
}

export function buildComparisonInstitution(
  inst: InstitutionFull,
  fxRate: number
): ComparisonInstitution {
  const safeRate = Number.isFinite(fxRate) && fxRate > 0 ? fxRate : 5.8;
  const tuition = formatUsdBrlPair(toFiniteNumber(inst.out_of_state_tuition_usd), safeRate);
  const roomBoard = formatUsdBrlPair(toFiniteNumber(inst.room_and_board_usd), safeRate);

  const aidEstimates = parseIntlAidEstimates(inst.intl_aid_estimates_usd);
  const estimatedNetUsd =
    aidEstimates?.avg_grant ?? toFiniteNumber(inst.out_of_state_tuition_usd);
  const netCost = formatUsdBrlPair(estimatedNetUsd, safeRate);

  const overallGrade = inst.overall_grade ?? "N/D";
  const academicsGrade = inst.academics_grade ?? "N/D";
  const valueGrade = inst.value_grade ?? "N/D";
  const intlGrade = inst.intl_friendliness_grade ?? "N/D";
  const retentionGrade = inst.retention_grade ?? "N/D";

  const toefl = toFiniteNumber(inst.min_toefl_ibt);
  const ielts = toFiniteNumber(inst.min_ielts);
  const duolingoScore = toFiniteNumber(inst.duolingo_min_score);
  const deadlineInfo = formatFallDeadline(inst.application_deadline_fall);

  return {
    unitid: inst.unitid,
    slug: inst.slug,
    instName: inst.inst_name,
    city: inst.city,
    stateAbbr: inst.state_abbr,
    controlLabel: controlLabelPt(inst.inst_control, false),
    overallGrade,
    overallTier: gradeToTier(inst.overall_grade),
    academicsGrade,
    academicsTier: gradeToTier(inst.academics_grade),
    valueGrade,
    valueTier: gradeToTier(inst.value_grade),
    intlFriendlinessGrade: intlGrade,
    intlFriendlinessTier: gradeToTier(inst.intl_friendliness_grade),
    retentionGrade,
    retentionTier: gradeToTier(inst.retention_grade),
    tuitionUsd: tuition.usd,
    tuitionUsdLabel: tuition.usdLabel,
    tuitionBrlLabel: tuition.brlLabel,
    roomBoardUsdLabel: roomBoard.usdLabel,
    roomBoardBrlLabel: roomBoard.brlLabel,
    netCostUsd: netCost.usd,
    netCostUsdLabel: netCost.usdLabel,
    netCostBrlLabel: netCost.brlLabel,
    acceptanceRateLabel: formatAcceptanceRate(inst.acceptance_rate),
    satLabel: formatTestScore75th(inst.sat_75th_total),
    actLabel: formatTestScore75th(inst.act_75th_composite),
    retentionLabel: formatRetentionRate(inst.retention_rate),
    gpaLabel: formatBrazilianGpaEquivalent(inst.recommended_gpa_us),
    toeflLabel: toefl !== null ? `${Math.round(toefl)}+ pts` : "Não informado",
    ieltsLabel: ielts !== null ? `${ielts.toFixed(1).replace(".", ",")}+` : "Não informado",
    duolingoLabel: inst.duolingo_accepted
      ? duolingoScore !== null
        ? `Aceito (${Math.round(duolingoScore)}+ pts)`
        : "Aceito"
      : "Não aceito / Não confirmado",
    englishWaiverLabel: inst.english_waiver_available ? "Disponível" : "Não confirmada",
    wesLabel: inst.requires_wes_evaluation ? "Exigida / Recomendada" : "Não exigida",
    enemLabel: inst.accepts_enem ? "Aceita ENEM" : "Não informado / Não aceita",
    scholarshipsLabel: inst.intl_scholarships_available
      ? "Disponíveis"
      : "Limitadas / Não informadas",
    scholarshipNotes: inst.scholarship_notes_pt,
    deadlineLabel: deadlineInfo.formattedDate,
    topMajors: Array.isArray(inst.top_majors_pt) ? inst.top_majors_pt.slice(0, 4) : [],
  };
}
