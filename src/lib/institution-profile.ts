import type postgres from "postgres";
import { formatBrl, formatUsd, usdToBrl } from "./currency";
import {
  getDb,
  type EnglishEntryMatrixJson,
  type GradeV2BreakdownJson,
  type InstitutionFull,
  type IntlAidEstimatesUsd,
} from "./db";

export interface InstitutionMajorRow {
  cipcode: number;
  major_name_pt: string;
  award_level: number | null;
  awards_count: number;
  academic_year: number;
  is_stem_opt?: boolean;
}

export interface InstitutionProfileData extends InstitutionFull {
  majors: InstitutionMajorRow[];
}

export type CollegeJsonLdInput = Pick<
  InstitutionFull,
  "unitid" | "slug" | "inst_name" | "city" | "state_abbr" | "inst_control"
> &
  Partial<
    Omit<
      InstitutionFull,
      "unitid" | "slug" | "inst_name" | "city" | "state_abbr" | "inst_control"
    >
  >;

export interface CostLineItem {
  key: "tuition" | "room_and_board" | "books" | "total_sticker";
  label: string;
  usd: number | null;
  brl: number | null;
  usdLabel: string;
  brlLabel: string;
}

export interface InternationalCostTier {
  key: "no_aid" | "avg_grant" | "merit_scholarship";
  label: string;
  description: string;
  usd: number | null;
  brl: number | null;
  monthlyBrlLabel: string;
  usdLabel: string;
  brlLabel: string;
}

export interface CostBreakdownData {
  lineItems: CostLineItem[];
  tiers: InternationalCostTier[];
  fxRate: number;
}

export interface FallDeadlineInfo {
  formattedDate: string;
  countdownLabel: string;
  isPast: boolean;
  daysRemaining: number | null;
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

function parseJsonObject<T>(value: unknown): T | null {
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
  return raw as T;
}

function normalizeProfileRow(
  row: Record<string, unknown>,
  majors: InstitutionMajorRow[]
): InstitutionProfileData {
  const topMajorsRaw = row.top_majors_pt;
  const topMajorsPt = Array.isArray(topMajorsRaw)
    ? topMajorsRaw.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    : [];
  const altNamesRaw = row.alternate_names;
  const alternateNames = Array.isArray(altNamesRaw)
    ? altNamesRaw.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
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
    alternate_names: alternateNames,
    campus_setting: typeof row.campus_setting === "string" ? row.campus_setting : null,
    carnegie_tier: typeof row.carnegie_tier === "string" ? row.carnegie_tier : null,
    openalex_id: typeof row.openalex_id === "string" ? row.openalex_id : null,
    openalex_works_count: toFiniteNumber(row.openalex_works_count),
    openalex_cited_by_count: toFiniteNumber(row.openalex_cited_by_count),
    openalex_h_index: toFiniteNumber(row.openalex_h_index),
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
    graduation_rate_6yr: toFiniteNumber(row.graduation_rate_6yr),
    median_earnings_10yr_usd: toFiniteNumber(row.median_earnings_10yr_usd),
    intl_student_share: toFiniteNumber(row.intl_student_share),
    student_faculty_ratio: toFiniteNumber(row.student_faculty_ratio),
    has_stem_opt_majors: Boolean(row.has_stem_opt_majors),
    stem_majors_count: toFiniteNumber(row.stem_majors_count),
    overall_grade: typeof row.overall_grade === "string" ? row.overall_grade : null,
    academics_grade: typeof row.academics_grade === "string" ? row.academics_grade : null,
    value_grade: typeof row.value_grade === "string" ? row.value_grade : null,
    intl_friendliness_grade:
      typeof row.intl_friendliness_grade === "string" ? row.intl_friendliness_grade : null,
    retention_grade: typeof row.retention_grade === "string" ? row.retention_grade : null,
    numeric_score: toFiniteNumber(row.numeric_score),
    overall_grade_v2: typeof row.overall_grade_v2 === "string" ? row.overall_grade_v2 : null,
    academics_grade_v2: typeof row.academics_grade_v2 === "string" ? row.academics_grade_v2 : null,
    roi_value_grade_v2: typeof row.roi_value_grade_v2 === "string" ? row.roi_value_grade_v2 : null,
    research_grade_v2: typeof row.research_grade_v2 === "string" ? row.research_grade_v2 : null,
    intl_support_grade_v2:
      typeof row.intl_support_grade_v2 === "string" ? row.intl_support_grade_v2 : null,
    retention_grade_v2: typeof row.retention_grade_v2 === "string" ? row.retention_grade_v2 : null,
    numeric_score_v2: toFiniteNumber(row.numeric_score_v2),
    score_breakdown: parseJsonObject<GradeV2BreakdownJson>(row.score_breakdown),
    data_completeness_pct: toFiniteNumber(row.data_completeness_pct),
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
    no_application_fee: Boolean(row.no_application_fee),
    test_optional: row.test_optional === undefined ? true : Boolean(row.test_optional),
    no_essay_required: Boolean(row.no_essay_required),
    no_recommendation_required: Boolean(row.no_recommendation_required),
    offers_pathway_program: Boolean(row.offers_pathway_program),
    pathway_notes_pt:
      typeof row.pathway_notes_pt === "string" ? row.pathway_notes_pt : null,
    english_entry_matrix: parseJsonObject<EnglishEntryMatrixJson>(row.english_entry_matrix),
    brazil_gpa_min_10: toFiniteNumber(row.brazil_gpa_min_10),
    i20_deadline_fall:
      row.i20_deadline_fall instanceof Date || typeof row.i20_deadline_fall === "string"
        ? row.i20_deadline_fall
        : null,
    arrival_date_fall:
      row.arrival_date_fall instanceof Date || typeof row.arrival_date_fall === "string"
        ? row.arrival_date_fall
        : null,
    commonapp_member_id:
      typeof row.commonapp_member_id === "string" ? row.commonapp_member_id : null,
    virtual_tour_url: toSafeWebsiteUrl(row.virtual_tour_url),
    majors,
  };
}

export async function getInstitutionBySlug(
  slug: string,
  sql?: postgres.Sql
): Promise<InstitutionProfileData | null> {
  const normalizedSlug = slug.trim().toLowerCase();
  if (!normalizedSlug) {
    return null;
  }

  const db = sql ?? getDb();

  const rows = await db<Record<string, unknown>[]>`
    SELECT *
    FROM v_institutions_v2
    WHERE slug = ${normalizedSlug}
    LIMIT 1
  `;

  const row = rows[0];
  if (!row) {
    return null;
  }

  const unitid = Number(row.unitid);
  const rawMajors = await db<Record<string, unknown>[]>`
    SELECT
      cipcode,
      major_name_pt,
      award_level,
      awards_count,
      academic_year,
      COALESCE(is_stem_opt, FALSE) AS is_stem_opt
    FROM institution_majors
    WHERE unitid = ${unitid}
    ORDER BY academic_year DESC, awards_count DESC
    LIMIT 12
  `;

  const parsedMajors: InstitutionMajorRow[] = rawMajors
    .map((m) => ({
      cipcode: Number(m.cipcode ?? 0),
      major_name_pt: String(m.major_name_pt ?? "").trim(),
      award_level: toFiniteNumber(m.award_level),
      awards_count: Number(m.awards_count ?? 0),
      academic_year: Number(m.academic_year ?? 0),
      is_stem_opt: Boolean(m.is_stem_opt),
    }))
    .filter((m) => m.major_name_pt.length > 0);

  const latestYear = parsedMajors[0]?.academic_year;
  const majors = latestYear
    ? parsedMajors.filter((m) => m.academic_year === latestYear).slice(0, 8)
    : [];

  return normalizeProfileRow(row, majors);
}

export function buildCollegeJsonLd(
  inst: CollegeJsonLdInput,
  canonicalUrl?: string
): Record<string, unknown> {
  const safeWebsite = toSafeWebsiteUrl(inst.website_url);
  const primaryUrl = canonicalUrl || safeWebsite || undefined;
  const lat = toFiniteNumber(inst.latitude);
  const lng = toFiniteNumber(inst.longitude);

  const payload: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "CollegeOrUniversity",
    name: inst.inst_name,
    address: {
      "@type": "PostalAddress",
      addressLocality: inst.city,
      addressRegion: inst.state_abbr,
      addressCountry: "US",
    },
  };

  if (primaryUrl) {
    payload.url = primaryUrl;
  }
  if (safeWebsite && primaryUrl !== safeWebsite) {
    payload.sameAs = safeWebsite;
  }
  if (lat !== null && lng !== null) {
    payload.geo = {
      "@type": "GeoCoordinates",
      latitude: lat,
      longitude: lng,
    };
  }

  return payload;
}

/**
 * Serializes JSON-LD safely for embedding inside `<script type="application/ld+json">`
 * by escaping HTML-significant characters so `</script>` cannot break out of the tag.
 */
export function serializeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}

export function formatBrazilianGpaEquivalent(
  gpaUs: number | null | undefined
): string {
  if (gpaUs === null || gpaUs === undefined || !Number.isFinite(gpaUs) || gpaUs <= 0) {
    return "Não informado";
  }
  const boundedUs = Math.min(4, Math.max(0, gpaUs));
  const brScale = (boundedUs / 4) * 10;
  return `${brScale.toFixed(1)} / 10 (GPA ${boundedUs.toFixed(1)})`;
}

export function formatTestScore75th(score: number | null | undefined): string {
  if (score === null || score === undefined || !Number.isFinite(score) || score <= 0) {
    return "Não informado";
  }
  return String(Math.round(score));
}

export function formatRetentionRate(rate: number | null | undefined): string {
  if (rate === null || rate === undefined || !Number.isFinite(rate) || rate < 0) {
    return "Não informado";
  }
  return `${rate.toFixed(1).replace(".", ",")}%`;
}

export function formatEnrollmentCount(count: number | null | undefined): string {
  if (count === null || count === undefined || !Number.isFinite(count) || count <= 0) {
    return "Não informado";
  }
  return new Intl.NumberFormat("pt-BR").format(Math.round(count));
}

function buildCurrencyPair(
  usdAmount: number | null,
  fxRate: number
): { usd: number | null; brl: number | null; usdLabel: string; brlLabel: string } {
  if (usdAmount === null || !Number.isFinite(usdAmount)) {
    return {
      usd: null,
      brl: null,
      usdLabel: "Não informado",
      brlLabel: "Não informado",
    };
  }
  const brl = usdToBrl(usdAmount, fxRate);
  return {
    usd: usdAmount,
    brl,
    usdLabel: formatUsd(usdAmount),
    brlLabel: formatBrl(brl),
  };
}

export function buildCostBreakdownData(
  inst: Pick<
    InstitutionFull,
    | "out_of_state_tuition_usd"
    | "room_and_board_usd"
    | "books_supplies_usd"
    | "avg_net_price_usd"
    | "intl_aid_estimates_usd"
  >,
  fxRate: number
): CostBreakdownData {
  const safeRate = Number.isFinite(fxRate) && fxRate > 0 ? fxRate : 5.8;
  const tuition = toFiniteNumber(inst.out_of_state_tuition_usd);
  const roomAndBoard = toFiniteNumber(inst.room_and_board_usd);
  const books = toFiniteNumber(inst.books_supplies_usd);
  const totalSticker =
    tuition !== null && roomAndBoard !== null
      ? tuition + roomAndBoard + (books ?? 0)
      : null;

  const lineItems: CostLineItem[] = [
    {
      key: "tuition",
      label: "Anuidade (Out-of-State)",
      ...buildCurrencyPair(tuition, safeRate),
    },
    {
      key: "room_and_board",
      label: "Moradia & Alimentação",
      ...buildCurrencyPair(roomAndBoard, safeRate),
    },
    {
      key: "books",
      label: "Livros & Materiais",
      ...buildCurrencyPair(books, safeRate),
    },
    {
      key: "total_sticker",
      label: "Custo Bruto Total Estimado (COA)",
      ...buildCurrencyPair(totalSticker, safeRate),
    },
  ];

  const aidEstimates = parseIntlAidEstimates(inst.intl_aid_estimates_usd);
  const noAidUsd = aidEstimates?.no_aid ?? totalSticker ?? null;
  const avgGrantUsd = aidEstimates?.avg_grant ?? toFiniteNumber(inst.avg_net_price_usd);
  const meritUsd = aidEstimates?.merit_scholarship ?? null;

  const makeTier = (
    key: InternationalCostTier["key"],
    label: string,
    description: string,
    usdVal: number | null
  ): InternationalCostTier => {
    const pair = buildCurrencyPair(usdVal, safeRate);
    return {
      key,
      label,
      description,
      ...pair,
      monthlyBrlLabel:
        pair.brl !== null ? `${formatBrl(pair.brl / 12)}/mês` : "Não informado",
    };
  };

  const tiers: InternationalCostTier[] = [
    makeTier(
      "no_aid",
      "Sem bolsa",
      "Estimativa anual para estudante F-1 arcando com anuidade integral e custo de vida.",
      noAidUsd
    ),
    makeTier(
      "avg_grant",
      "Bolsa média estimada",
      "Estimativa aproximada para aluno internacional com bolsa parcial institucional (não usa Pell Grant).",
      avgGrantUsd
    ),
    makeTier(
      "merit_scholarship",
      "Mérito competitivo",
      "Cenário estimado para candidatos internacionais com forte perfil acadêmico e bolsa de mérito.",
      meritUsd
    ),
  ];

  return {
    lineItems,
    tiers,
    fxRate: safeRate,
  };
}

export function formatFallDeadline(
  deadline: string | Date | null | undefined,
  now: Date = new Date()
): FallDeadlineInfo {
  if (!deadline) {
    return {
      formattedDate: "Não informado",
      countdownLabel: "Consulte o calendário oficial da universidade",
      isPast: false,
      daysRemaining: null,
    };
  }

  let utcDate: Date | null = null;
  if (deadline instanceof Date) {
    if (!Number.isNaN(deadline.getTime())) {
      utcDate = new Date(
        Date.UTC(deadline.getUTCFullYear(), deadline.getUTCMonth(), deadline.getUTCDate())
      );
    }
  } else if (typeof deadline === "string") {
    const trimmed = deadline.trim();
    const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
    if (isoMatch) {
      const year = Number(isoMatch[1]);
      const month = Number(isoMatch[2]) - 1;
      const day = Number(isoMatch[3]);
      const candidate = new Date(Date.UTC(year, month, day));
      if (!Number.isNaN(candidate.getTime())) {
        utcDate = candidate;
      }
    } else {
      const parsed = new Date(trimmed);
      if (!Number.isNaN(parsed.getTime())) {
        utcDate = new Date(
          Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate())
        );
      }
    }
  }

  if (!utcDate) {
    return {
      formattedDate: "Não informado",
      countdownLabel: "Consulte o calendário oficial da universidade",
      isPast: false,
      daysRemaining: null,
    };
  }

  const formattedDate = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(utcDate);

  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const diffDays = Math.round((utcDate.getTime() - todayUtc) / (24 * 60 * 60 * 1000));

  let countdownLabel: string;
  if (diffDays > 0) {
    countdownLabel = `Faltam ${diffDays} ${diffDays === 1 ? "dia" : "dias"}`;
  } else if (diffDays === 0) {
    countdownLabel = "Prazo encerra hoje";
  } else {
    const absDays = Math.abs(diffDays);
    countdownLabel = `Ciclo encerrado há ${absDays} ${absDays === 1 ? "dia" : "dias"} (próximo ciclo anual)`;
  }

  return {
    formattedDate,
    countdownLabel,
    isPast: diffDays < 0,
    daysRemaining: diffDays,
  };
}

function toIcsDateDigits(raw: string | Date | null | undefined): string | null {
  if (!raw) return null;
  const iso = raw instanceof Date ? raw.toISOString().slice(0, 10) : String(raw).trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  return iso.replace(/-/g, "");
}

function nextIcsDayDigits(ymd: string): string {
  const y = Number(ymd.slice(0, 4));
  const m = Number(ymd.slice(4, 6)) - 1;
  const d = Number(ymd.slice(6, 8));
  const next = new Date(Date.UTC(y, m, d + 1));
  return next.toISOString().slice(0, 10).replace(/-/g, "");
}

/**
 * Generates an RFC 5545 `.ics` calendar string containing Fall Application,
 * I-20 document submission, and Fall arrival dates for an institution.
 */
export function buildIcsCalendarData(inst: {
  unitid: number;
  inst_name: string;
  city: string;
  state_abbr: string;
  application_deadline_fall?: string | Date | null;
  i20_deadline_fall?: string | Date | null;
  arrival_date_fall?: string | Date | null;
}): string | null {
  const events: Array<{ uid: string; ymd: string; summary: string; description: string }> = [];

  const appYmd = toIcsDateDigits(inst.application_deadline_fall);
  if (appYmd) {
    events.push({
      uid: `mirante-${inst.unitid}-app@miranteusa.com.br`,
      ymd: appYmd,
      summary: `Prazo de Candidatura Fall - ${inst.inst_name}`,
      description: `Prazo limite sugerido para envio de candidatura e documentos em ${inst.inst_name} (${inst.city}, ${inst.state_abbr}).`,
    });
  }

  const i20Ymd = toIcsDateDigits(inst.i20_deadline_fall);
  if (i20Ymd) {
    events.push({
      uid: `mirante-${inst.unitid}-i20@miranteusa.com.br`,
      ymd: i20Ymd,
      summary: `Prazo de Documentos I-20 / Visto F-1 - ${inst.inst_name}`,
      description: `Janela estimada para comprovação financeira e emissão do I-20 antes da entrevista consular F-1.`,
    });
  }

  const arrivalYmd = toIcsDateDigits(inst.arrival_date_fall);
  if (arrivalYmd) {
    events.push({
      uid: `mirante-${inst.unitid}-arrival@miranteusa.com.br`,
      ymd: arrivalYmd,
      summary: `Previsão de Chegada & Orientação Internacional - ${inst.inst_name}`,
      description: `Janela estimada de check-in e orientação obrigatória para alunos internacionais F-1.`,
    });
  }

  if (events.length === 0) return null;

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//MiranteUSA//Admissions Timeline//PT-BR",
    "CALSCALE:GREGORIAN",
  ];

  for (const ev of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${ev.uid}`,
      `DTSTART;VALUE=DATE:${ev.ymd}`,
      `DTEND;VALUE=DATE:${nextIcsDayDigits(ev.ymd)}`,
      `SUMMARY:${ev.summary.replace(/[,;]/g, " ")}`,
      `DESCRIPTION:${ev.description.replace(/[,;]/g, " ")}`,
      "END:VEVENT"
    );
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}
