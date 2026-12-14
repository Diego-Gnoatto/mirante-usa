import type { IntlAidEstimatesUsd } from "../src/lib/db";

const IPEDS_BASE_URL =
  "https://educationdata.urban.org/api/v1/college-university/ipeds";
const DEFAULT_YEAR_CANDIDATES = [2023, 2022, 2021] as const;

export interface RawDirectoryRecord {
  unitid?: number;
  year?: number;
  inst_name?: string | null;
  city?: string | null;
  state_abbr?: string | null;
  inst_control?: number | null;
  url_school?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

export interface RawTuitionRecord {
  unitid?: number;
  year?: number;
  level_of_study?: number | null;
  tuition_type?: number | null;
  tuition_fees_ft?: number | null;
  room_board?: number | null;
  books_supplies?: number | null;
}

export interface RawInstitutionalCharacteristicsRecord {
  unitid?: number;
  year?: number;
  typical_room_charge?: number | null;
  typical_board_charge?: number | null;
  room_board_charge?: number | null;
}

export interface RawAdmissionsRecord {
  unitid?: number;
  year?: number;
  sex?: number | null;
  number_applied?: number | null;
  number_admitted?: number | null;
  sat_crit_read_75?: number | null;
  sat_math_75?: number | null;
  act_composite_75?: number | null;
  sat_crit_read_75_pctl?: number | null;
  sat_math_75_pctl?: number | null;
  act_composite_75_pctl?: number | null;
}

export interface RawRetentionRecord {
  unitid?: number;
  year?: number;
  ftpt?: number | null;
  retention_rate?: number | null;
  full_time_enrollment?: number | null;
  est_fte?: number | null;
  rep_fte?: number | null;
}

export interface RawCompletionRecord {
  unitid?: number;
  year?: number;
  cipcode?: number | null;
  cipcode_6digit?: number | null;
  award_level?: number | null;
  awards?: number | null;
  awards_6digit?: number | null;
  majornum?: number | null;
  race?: number | null;
  sex?: number | null;
}

export interface RawIpedsRecords {
  unitid: number;
  academicYear?: number;
  directory: RawDirectoryRecord;
  tuition?: RawTuitionRecord | null;
  admissions?: RawAdmissionsRecord | null;
  retention?: RawRetentionRecord | null;
  financeGrantRatio?: number | null;
  completions?: RawCompletionRecord[] | null;
}

export interface NormalizedInstitutionRecord {
  unitid: number;
  slug: string;
  inst_name: string;
  city: string;
  state_abbr: string;
  inst_control: number;
  website_url: string | null;
  latitude: number | null;
  longitude: number | null;
  top_majors_pt: string[];
  is_curated_mvp: boolean;
}

export interface NormalizedMetricsRecord {
  unitid: number;
  academic_year: number;
  out_of_state_tuition_usd: number | null;
  room_and_board_usd: number | null;
  books_supplies_usd: number | null;
  avg_net_price_usd: number | null;
  intl_aid_estimates_usd: IntlAidEstimatesUsd;
  acceptance_rate: number | null;
  sat_75th_total: number | null;
  act_75th_composite: number | null;
  retention_rate: number | null;
  total_enrollment: number | null;
}

export interface NormalizedMajorRecord {
  unitid: number;
  academic_year: number;
  cipcode: number;
  major_name_pt: string;
  award_level: number;
  awards_count: number;
}

export interface NormalizedInstitutionBundle {
  institution: NormalizedInstitutionRecord;
  metrics: NormalizedMetricsRecord;
  majors: NormalizedMajorRecord[];
  topMajorsPt: string[];
}

const CIP6_TO_PT: Record<number, string> = {
  40201: "Arquitetura",
  90101: "Comunicação Social",
  90401: "Jornalismo",
  90903: "Publicidade e Propaganda",
  110101: "Ciência da Computação e Informação",
  110103: "Tecnologia da Informação",
  110401: "Ciência da Informação",
  110701: "Ciência da Computação",
  110801: "Design e Desenvolvimento Web",
  111003: "Segurança Cibernética",
  130101: "Educação e Pedagogia",
  140101: "Engenharia Geral",
  140201: "Engenharia Aeroespacial",
  140501: "Engenharia Biomédica",
  140701: "Engenharia Química",
  140801: "Engenharia Civil",
  140901: "Engenharia de Computação",
  141001: "Engenharia Elétrica e Eletrônica",
  141901: "Engenharia Mecânica",
  143501: "Engenharia Industrial e de Produção",
  160101: "Línguas Estrangeiras e Literatura",
  220101: "Direito",
  230101: "Letras e Literatura Inglesa",
  240101: "Artes Liberais e Ciências",
  260101: "Biologia",
  260202: "Bioquímica",
  261501: "Neurociência",
  270101: "Matemática",
  270501: "Estatística",
  307001: "Ciência de Dados",
  310505: "Cinesiologia e Ciência do Exercício",
  400501: "Química",
  400801: "Física",
  420101: "Psicologia",
  430104: "Justiça Criminal",
  440501: "Políticas Públicas",
  450601: "Economia",
  450901: "Relações Internacionais",
  451001: "Ciência Política",
  451101: "Sociologia",
  500409: "Design Gráfico",
  500701: "Artes Visuais",
  500901: "Música",
  500903: "Performance Musical",
  510000: "Ciências da Saúde",
  511102: "Ciências Médicas (Pré-Medicina)",
  512001: "Farmácia",
  513801: "Enfermagem",
  520101: "Negócios e Comércio",
  520201: "Administração de Empresas",
  520301: "Contabilidade",
  520801: "Finanças",
  521101: "Negócios Internacionais",
  521301: "Gestão e Análise de Negócios",
  521401: "Marketing",
  540101: "História",
};

const CIP2_TO_PT: Record<number, string> = {
  1: "Agronomia e Ciências Agrárias",
  3: "Ciências Ambientais",
  4: "Arquitetura e Urbanismo",
  5: "Estudos Culturais e Regionais",
  9: "Comunicação e Mídia",
  11: "Computação e Tecnologia da Informação",
  13: "Educação",
  14: "Engenharia",
  15: "Tecnologias de Engenharia",
  16: "Línguas e Literatura",
  19: "Ciências Humanas e Consumo",
  22: "Direito e Estudos Jurídicos",
  23: "Letras e Literatura",
  24: "Artes Liberais",
  26: "Ciências Biológicas",
  27: "Matemática e Estatística",
  30: "Estudos Interdisciplinares",
  31: "Esportes e Lazer",
  38: "Filosofia e Estudos Religiosos",
  40: "Ciências Físicas",
  42: "Psicologia",
  43: "Segurança e Justiça Criminal",
  44: "Serviço Social e Políticas Públicas",
  45: "Ciências Sociais e Economia",
  49: "Aviação e Transporte",
  50: "Artes Visuais e Cênicas",
  51: "Saúde e Ciências Médicas",
  52: "Negócios, Gestão e Marketing",
  54: "História",
};

/**
 * Maps an IPEDS CIP-6 (or CIP-2) numeric code to a Brazilian Portuguese major label.
 */
export function mapCipToPortuguese(cipcode: number): string {
  if (!Number.isFinite(cipcode) || cipcode <= 0) {
    return "Área Interdisciplinar";
  }

  const normalized = Math.trunc(cipcode);
  if (CIP6_TO_PT[normalized]) {
    return CIP6_TO_PT[normalized];
  }

  const cip2 = normalized >= 100 ? Math.floor(normalized / 10000) : normalized;
  if (CIP2_TO_PT[cip2]) {
    return CIP2_TO_PT[cip2];
  }

  return "Área Interdisciplinar";
}

/**
 * Generates a URL-safe lowercase slug for an institution, appending `-unitid` on collisions.
 */
export function slugifyInstitution(
  name: string,
  unitid: number,
  usedSlugs?: Set<string>
): string {
  const base = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’`]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");

  const candidate = base.length > 0 ? base : `institution-${unitid}`;
  if (!usedSlugs) {
    return candidate;
  }

  if (!usedSlugs.has(candidate)) {
    usedSlugs.add(candidate);
    return candidate;
  }

  const collisionSafe = `${candidate}-${unitid}`;
  usedSlugs.add(collisionSafe);
  return collisionSafe;
}

function sanitizeNumber(
  value: number | null | undefined,
  options: { allowZero?: boolean; round?: boolean } = {}
): number | null {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return null;
  }
  if (options.allowZero ? value < 0 : value <= 0) {
    return null;
  }
  return options.round ? Math.round(value) : value;
}

function sanitizeWebsiteUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed === "-2" || trimmed === "-1") return null;
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function computeIntlAidEstimates(
  tuitionUsd: number | null,
  roomBoardUsd: number | null,
  booksSuppliesUsd: number | null,
  financeGrantRatio: number | null | undefined
): IntlAidEstimatesUsd {
  if (tuitionUsd === null) {
    return {
      no_aid: null,
      avg_grant: null,
      merit_scholarship: null,
    };
  }

  const noAid = Math.round(
    tuitionUsd + (roomBoardUsd ?? 0) + (booksSuppliesUsd ?? 0)
  );

  if (
    financeGrantRatio === null ||
    financeGrantRatio === undefined ||
    !Number.isFinite(financeGrantRatio) ||
    financeGrantRatio < 0
  ) {
    return {
      no_aid: noAid,
      avg_grant: null,
      merit_scholarship: null,
    };
  }

  const clampedRatio = clamp(financeGrantRatio, 0, 0.75);
  const avgGrant = Math.max(0, Math.round(noAid * (1 - clampedRatio)));
  const meritDiscount = clamp(clampedRatio * 1.4 + 0.05, 0.05, 0.8);
  const meritScholarship = Math.max(
    0,
    Math.min(avgGrant, Math.round(noAid * (1 - meritDiscount)))
  );

  return {
    no_aid: noAid,
    avg_grant: avgGrant,
    merit_scholarship: meritScholarship,
  };
}

/**
 * Normalizes raw IPEDS API records for one institution into PostgreSQL-ready records.
 */
export function normalizeIpedsBundle(
  raw: RawIpedsRecords,
  usedSlugs?: Set<string>
): NormalizedInstitutionBundle {
  const unitid = raw.unitid;
  const academicYear = raw.academicYear ?? raw.directory.year ?? 2023;
  const instName = raw.directory.inst_name?.trim() || `Institution ${unitid}`;
  const slug = slugifyInstitution(instName, unitid, usedSlugs);

  const outOfStateTuition = sanitizeNumber(raw.tuition?.tuition_fees_ft, {
    round: true,
  });
  const roomAndBoard = sanitizeNumber(raw.tuition?.room_board, { round: true });
  const booksSupplies = sanitizeNumber(raw.tuition?.books_supplies, {
    round: true,
  });

  const intlAid = computeIntlAidEstimates(
    outOfStateTuition,
    roomAndBoard,
    booksSupplies,
    raw.financeGrantRatio
  );

  const applied = sanitizeNumber(raw.admissions?.number_applied);
  const admitted = sanitizeNumber(raw.admissions?.number_admitted, {
    allowZero: true,
  });
  const acceptanceRate =
    applied !== null && admitted !== null && applied > 0
      ? clamp(Math.round((admitted / applied) * 10000) / 100, 0, 100)
      : null;

  const satRead75 = sanitizeNumber(
    raw.admissions?.sat_crit_read_75 ?? raw.admissions?.sat_crit_read_75_pctl
  );
  const satMath75 = sanitizeNumber(
    raw.admissions?.sat_math_75 ?? raw.admissions?.sat_math_75_pctl
  );
  const sat75Total =
    satRead75 !== null && satMath75 !== null
      ? Math.round(satRead75 + satMath75)
      : null;

  const act75Composite = sanitizeNumber(
    raw.admissions?.act_composite_75 ?? raw.admissions?.act_composite_75_pctl,
    { round: true }
  );

  const rawRetention = sanitizeNumber(raw.retention?.retention_rate, {
    allowZero: true,
  });
  const retentionRate =
    rawRetention === null
      ? null
      : rawRetention <= 1
        ? clamp(Math.round(rawRetention * 10000) / 100, 0, 100)
        : clamp(Math.round(rawRetention * 100) / 100, 0, 100);

  const totalEnrollment = sanitizeNumber(
    raw.retention?.full_time_enrollment ??
      raw.retention?.rep_fte ??
      raw.retention?.est_fte,
    { round: true }
  );

  // Aggregate CIP-6 completions, ensuring non-null award_level (default 5) for UNIQUE constraint
  const majorMap = new Map<string, NormalizedMajorRecord>();
  for (const item of raw.completions ?? []) {
    const rawCip = item.cipcode ?? item.cipcode_6digit;
    const rawAwards = item.awards ?? item.awards_6digit;
    const cipcode = sanitizeNumber(rawCip, { round: true });
    const awardsCount = sanitizeNumber(rawAwards, { round: true });

    if (cipcode === null || cipcode === 99 || awardsCount === null) {
      continue;
    }

    const awardLevel =
      item.award_level !== null &&
      item.award_level !== undefined &&
      Number.isFinite(item.award_level) &&
      item.award_level > 0
        ? Math.trunc(item.award_level)
        : 5;

    const key = `${cipcode}:${awardLevel}`;
    const existing = majorMap.get(key);
    if (existing) {
      existing.awards_count += awardsCount;
    } else {
      majorMap.set(key, {
        unitid,
        academic_year: academicYear,
        cipcode,
        major_name_pt: mapCipToPortuguese(cipcode),
        award_level: awardLevel,
        awards_count: awardsCount,
      });
    }
  }

  const majors = Array.from(majorMap.values())
    .sort((a, b) => b.awards_count - a.awards_count)
    .slice(0, 10);

  const topMajorsPt: string[] = [];
  for (const major of majors) {
    if (!topMajorsPt.includes(major.major_name_pt)) {
      topMajorsPt.push(major.major_name_pt);
    }
    if (topMajorsPt.length >= 5) {
      break;
    }
  }

  const latitude =
    raw.directory.latitude !== null &&
    raw.directory.latitude !== undefined &&
    Number.isFinite(raw.directory.latitude) &&
    raw.directory.latitude !== -2
      ? raw.directory.latitude
      : null;

  const longitude =
    raw.directory.longitude !== null &&
    raw.directory.longitude !== undefined &&
    Number.isFinite(raw.directory.longitude) &&
    raw.directory.longitude !== -2
      ? raw.directory.longitude
      : null;

  const instControl =
    raw.directory.inst_control && raw.directory.inst_control > 0
      ? Math.trunc(raw.directory.inst_control)
      : 1;

  return {
    institution: {
      unitid,
      slug,
      inst_name: instName,
      city: raw.directory.city?.trim() || "Unknown",
      state_abbr: (raw.directory.state_abbr?.trim() || "US")
        .slice(0, 2)
        .toUpperCase(),
      inst_control: instControl,
      website_url: sanitizeWebsiteUrl(raw.directory.url_school),
      latitude,
      longitude,
      top_majors_pt: topMajorsPt,
      is_curated_mvp: true,
    },
    metrics: {
      unitid,
      academic_year: academicYear,
      out_of_state_tuition_usd: outOfStateTuition,
      room_and_board_usd: roomAndBoard,
      books_supplies_usd: booksSupplies,
      avg_net_price_usd: intlAid.avg_grant ?? intlAid.no_aid,
      intl_aid_estimates_usd: intlAid,
      acceptance_rate: acceptanceRate,
      sat_75th_total: sat75Total,
      act_75th_composite: act75Composite,
      retention_rate: retentionRate,
      total_enrollment: totalEnrollment,
    },
    majors,
    topMajorsPt,
  };
}

interface UrbanApiResponse<T> {
  count?: number;
  next?: string | null;
  results?: T[];
}

async function fetchJsonWithRetry<T>(url: string, retries = 2): Promise<T | null> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) {
        if (response.status === 404) return null;
        throw new Error(`HTTP ${response.status} for ${url}`);
      }
      return (await response.json()) as T;
    } catch (err) {
      if (attempt === retries) {
        console.warn(`[ipeds-client] Request failed (${url}):`, err);
        return null;
      }
      await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
    }
  }
  return null;
}

/**
 * Probes Urban Institute IPEDS endpoint across candidate years (2023 -> 2022 -> 2021)
 * and returns the newest year with non-empty valid results.
 */
export async function probeEndpointYear<T>(
  endpoint: string,
  queryParams: string,
  options: {
    years?: readonly number[];
    isValid?: (results: T[]) => boolean;
  } = {}
): Promise<{ year: number; results: T[] }> {
  const years = options.years ?? DEFAULT_YEAR_CANDIDATES;
  const isValid = options.isValid ?? ((rows: T[]) => rows.length > 0);

  for (const year of years) {
    const url = `${IPEDS_BASE_URL}/${endpoint}/${year}/?${queryParams}`;
    const data = await fetchJsonWithRetry<UrbanApiResponse<T>>(url);
    const results = data?.results ?? [];
    if (results.length > 0 && isValid(results)) {
      return { year, results };
    }
  }

  return { year: years[years.length - 1], results: [] };
}

function pickOutOfStateTuition(rows: RawTuitionRecord[]): RawTuitionRecord | null {
  if (rows.length === 0) return null;
  const undergrad = rows.filter((r) => r.level_of_study === 1);
  const pool = undergrad.length > 0 ? undergrad : rows;

  // Prefer tuition_type === 4 (out-of-state), then 3 (in-state / standard private), then highest positive tuition
  const outOfState = pool.find(
    (r) => r.tuition_type === 4 && (r.tuition_fees_ft ?? -1) > 0
  );
  if (outOfState) return outOfState;

  const sorted = [...pool]
    .filter((r) => (r.tuition_fees_ft ?? -1) > 0)
    .sort((a, b) => (b.tuition_fees_ft ?? 0) - (a.tuition_fees_ft ?? 0));
  return sorted[0] ?? pool[0] ?? null;
}

function extractRoomBoard(
  ic: RawInstitutionalCharacteristicsRecord | undefined
): number | null {
  if (!ic) return null;
  const combined = sanitizeNumber(ic.room_board_charge);
  if (combined !== null) return combined;

  const room = sanitizeNumber(ic.typical_room_charge) ?? 0;
  const board = sanitizeNumber(ic.typical_board_charge) ?? 0;
  return room + board > 0 ? room + board : null;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIndex = 0;

  async function worker(): Promise<void> {
    while (nextIndex < items.length) {
      const idx = nextIndex++;
      results[idx] = await fn(items[idx]);
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, items.length) },
    () => worker()
  );
  await Promise.all(workers);
  return results;
}

/**
 * Fetches all required IPEDS datasets from the Urban Institute Education Data API
 * for a list of UNITIDs using year-fallback probing (2023 -> 2022 -> 2021).
 */
export async function fetchIpedsBundlesForUnitids(
  unitids: number[]
): Promise<RawIpedsRecords[]> {
  if (unitids.length === 0) return [];
  const BATCH_SIZE = 25;
  const all: RawIpedsRecords[] = [];
  for (let i = 0; i < unitids.length; i += BATCH_SIZE) {
    const chunk = unitids.slice(i, i + BATCH_SIZE);
    const partial = await fetchIpedsBundlesChunk(chunk);
    all.push(...partial);
  }
  return all;
}

async function fetchIpedsBundlesChunk(
  unitids: number[]
): Promise<RawIpedsRecords[]> {
  if (unitids.length === 0) return [];

  const unitidParam = `unitid=${unitids.join(",")}&limit=1000`;

  const [
    dirRes,
    tuitionRes,
    icRes,
    admEnrollRes,
    admReqRes,
    retentionRes,
    fallEnrollRes,
    financeRes,
  ] = await Promise.all([
    probeEndpointYear<RawDirectoryRecord>("directory", unitidParam),
    probeEndpointYear<RawTuitionRecord>("academic-year-tuition", unitidParam, {
      isValid: (rows) => rows.some((r) => (r.tuition_fees_ft ?? -1) > 0),
    }),
    probeEndpointYear<RawInstitutionalCharacteristicsRecord>(
      "institutional-characteristics",
      unitidParam
    ),
    probeEndpointYear<RawAdmissionsRecord>(
      "admissions-enrollment",
      `${unitidParam}&sex=99`,
      {
        isValid: (rows) => rows.some((r) => (r.number_applied ?? -1) > 0),
      }
    ),
    probeEndpointYear<RawAdmissionsRecord>(
      "admissions-requirements",
      unitidParam,
      {
        isValid: (rows) =>
          rows.some(
            (r) =>
              (r.sat_math_75_pctl ?? -1) > 0 ||
              (r.act_composite_75_pctl ?? -1) > 0
          ),
      }
    ),
    probeEndpointYear<RawRetentionRecord>("fall-retention", `${unitidParam}&ftpt=1`, {
      isValid: (rows) => rows.some((r) => (r.retention_rate ?? -1) >= 0),
    }),
    probeEndpointYear<RawRetentionRecord>("fall-enrollment", unitidParam, {
      isValid: (rows) =>
        rows.some((r) => (r.rep_fte ?? r.est_fte ?? -1) > 0),
    }),
    probeEndpointYear<
      { unitid?: number; rev_tuition_fees_gross?: number | null; sch_grants_institutional?: number | null }
    >("finance", unitidParam, {
      isValid: (rows) =>
        rows.some((r) => (r.rev_tuition_fees_gross ?? -1) > 0),
    }),
  ]);

  // Fetch CIP-6 completions per institution with bounded concurrency
  const completionsByUnitid = new Map<number, RawCompletionRecord[]>();
  await mapWithConcurrency(unitids, 5, async (unitid) => {
    const compRes = await probeEndpointYear<RawCompletionRecord>(
      "completions-cip-6",
      `unitid=${unitid}&race=99&sex=99&majornum=1&limit=1000`,
      {
        isValid: (rows) =>
          rows.some(
            (r) =>
              (r.cipcode_6digit ?? 0) !== 99 && (r.awards_6digit ?? 0) > 0
          ),
      }
    );
    // Prefer Bachelor's (award_level === 7) if available, otherwise all degree levels
    const bachelors = compRes.results.filter(
      (r) => r.award_level === 7 && (r.cipcode_6digit ?? 0) !== 99
    );
    completionsByUnitid.set(
      unitid,
      bachelors.length > 0 ? bachelors : compRes.results
    );
  });

  const dirMap = new Map<number, RawDirectoryRecord>();
  for (const row of dirRes.results) {
    if (row.unitid) dirMap.set(row.unitid, row);
  }

  const tuitionByUnitid = new Map<number, RawTuitionRecord[]>();
  for (const row of tuitionRes.results) {
    if (!row.unitid) continue;
    const list = tuitionByUnitid.get(row.unitid) ?? [];
    list.push(row);
    tuitionByUnitid.set(row.unitid, list);
  }

  const icMap = new Map<number, RawInstitutionalCharacteristicsRecord>();
  for (const row of icRes.results) {
    if (row.unitid) icMap.set(row.unitid, row);
  }

  const admEnrollMap = new Map<number, RawAdmissionsRecord>();
  for (const row of admEnrollRes.results) {
    if (row.unitid) admEnrollMap.set(row.unitid, row);
  }

  const admReqMap = new Map<number, RawAdmissionsRecord>();
  for (const row of admReqRes.results) {
    if (row.unitid) admReqMap.set(row.unitid, row);
  }

  const retentionMap = new Map<number, RawRetentionRecord>();
  for (const row of retentionRes.results) {
    if (row.unitid) retentionMap.set(row.unitid, row);
  }

  const enrollmentTotals = new Map<number, number>();
  for (const row of fallEnrollRes.results) {
    if (!row.unitid) continue;
    const fte = sanitizeNumber(row.rep_fte ?? row.est_fte);
    if (fte !== null) {
      enrollmentTotals.set(
        row.unitid,
        (enrollmentTotals.get(row.unitid) ?? 0) + fte
      );
    }
  }

  const financeRatioMap = new Map<number, number>();
  for (const row of financeRes.results) {
    if (!row.unitid) continue;
    const gross = sanitizeNumber(row.rev_tuition_fees_gross);
    const instGrants = sanitizeNumber(row.sch_grants_institutional, {
      allowZero: true,
    });
    if (gross !== null && gross > 0 && instGrants !== null) {
      financeRatioMap.set(row.unitid, clamp(instGrants / gross, 0, 0.75));
    }
  }

  const academicYear = Math.max(
    dirRes.year,
    tuitionRes.year,
    admEnrollRes.year,
    retentionRes.year
  );

  return unitids
    .map((unitid): RawIpedsRecords | null => {
      const directory = dirMap.get(unitid);
      if (!directory) {
        console.warn(`[ipeds-client] Missing directory record for UNITID ${unitid}`);
        return null;
      }

      const tuitionChoice = pickOutOfStateTuition(
        tuitionByUnitid.get(unitid) ?? []
      );
      const roomBoard = extractRoomBoard(icMap.get(unitid));
      const enrollRow = admEnrollMap.get(unitid);
      const reqRow = admReqMap.get(unitid);
      const retRow = retentionMap.get(unitid);
      const totalFte = enrollmentTotals.get(unitid) ?? null;

      return {
        unitid,
        academicYear,
        directory,
        tuition: {
          tuition_fees_ft: tuitionChoice?.tuition_fees_ft ?? null,
          room_board: roomBoard,
          books_supplies: tuitionChoice?.books_supplies ?? null,
        },
        admissions: {
          number_applied: enrollRow?.number_applied ?? null,
          number_admitted: enrollRow?.number_admitted ?? null,
          sat_crit_read_75_pctl: reqRow?.sat_crit_read_75_pctl ?? null,
          sat_math_75_pctl: reqRow?.sat_math_75_pctl ?? null,
          act_composite_75_pctl: reqRow?.act_composite_75_pctl ?? null,
        },
        retention: {
          retention_rate: retRow?.retention_rate ?? null,
          full_time_enrollment: totalFte,
        },
        financeGrantRatio: financeRatioMap.get(unitid) ?? null,
        completions: completionsByUnitid.get(unitid) ?? [],
      };
    })
    .filter((bundle): bundle is RawIpedsRecords => bundle !== null);
}
