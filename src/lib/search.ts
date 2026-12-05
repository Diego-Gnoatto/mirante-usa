import { MeiliSearch } from "meilisearch";
import type postgres from "postgres";
import { getDb, type InstitutionFull, type IntlAidEstimatesUsd } from "./db";

export const INSTITUTIONS_INDEX = "institutions_index";
export const DEFAULT_MEILI_HOST = "http://127.0.0.1:7700";
export const DEFAULT_PAGE_LIMIT = 12;
export const MAX_PAGE_LIMIT = 50;

export const INDEX_SETTINGS = {
  searchableAttributes: ["inst_name", "city", "state_abbr", "top_majors_pt"],
  filterableAttributes: [
    "state_abbr",
    "inst_control",
    "out_of_state_tuition_usd",
    "acceptance_rate",
    "duolingo_accepted",
    "english_waiver_available",
    "intl_scholarships_available",
    "overall_grade",
  ],
  sortableAttributes: [
    "numeric_score",
    "out_of_state_tuition_usd",
    "acceptance_rate",
  ],
};

export const DIRECTORY_FACETS = [
  "state_abbr",
  "inst_control",
  "duolingo_accepted",
  "english_waiver_available",
  "intl_scholarships_available",
  "overall_grade",
  "has_stem_opt_majors",
  "no_application_fee",
  "test_optional",
  "offers_pathway_program",
  "campus_setting",
  "carnegie_tier",
] as const;

export type DirectorySortOption =
  | "numeric_score_v2:desc"
  | "numeric_score:desc"
  | "out_of_state_tuition_usd:asc"
  | "median_earnings_10yr_usd:desc"
  | "acceptance_rate:desc";

const VALID_SORTS = new Set<DirectorySortOption>([
  "numeric_score_v2:desc",
  "numeric_score:desc",
  "out_of_state_tuition_usd:asc",
  "median_earnings_10yr_usd:desc",
  "acceptance_rate:desc",
]);

const VALID_CAMPUS_SETTINGS = new Set(["urban", "suburban", "rural"]);

const VALID_GRADES = new Set([
  "A+",
  "A",
  "A-",
  "B+",
  "B",
  "B-",
  "C+",
  "C",
  "C-",
  "D+",
  "D",
  "D-",
]);

export interface DirectoryFilterParams {
  q?: string;
  state?: string;
  control?: 1 | 2 | 3;
  maxTuition?: number;
  maxAcceptanceRate?: number;
  duolingo?: boolean;
  waiver?: boolean;
  scholarships?: boolean;
  stemOpt?: boolean;
  noFee?: boolean;
  testOptional?: boolean;
  pathway?: boolean;
  campusSetting?: "urban" | "suburban" | "rural";
  carnegie?: string;
  grade?: string;
  sort?: DirectorySortOption;
  page?: number;
  limit?: number;
}

export interface NormalizedDirectoryParams extends DirectoryFilterParams {
  sort: DirectorySortOption;
  page: number;
  limit: number;
}

export type FacetDistributionMap = Record<string, Record<string, number>>;

export interface DirectorySearchFallbackResult {
  hits: InstitutionFull[];
  totalHits: number;
  facetDistribution: FacetDistributionMap;
}

export type SearchEngineUsed = "meilisearch" | "postgres-fallback";

export interface DirectorySearchResult extends DirectorySearchFallbackResult {
  engine: SearchEngineUsed;
  page: number;
  limit: number;
  totalPages: number;
}

export interface InstitutionSearchDocument {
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
  updated_at: string;
  academic_year: number | null;
  out_of_state_tuition_usd: number | null;
  room_and_board_usd: number | null;
  books_supplies_usd: number | null;
  avg_net_price_usd: number | null;
  intl_aid_estimates_usd: IntlAidEstimatesUsd | null;
  acceptance_rate: number | null;
  sat_75th_total: number | null;
  act_75th_composite: number | null;
  retention_rate: number | null;
  total_enrollment: number | null;
  overall_grade: string | null;
  academics_grade: string | null;
  value_grade: string | null;
  intl_friendliness_grade: string | null;
  retention_grade: string | null;
  numeric_score: number | null;
  min_toefl_ibt: number | null;
  min_ielts: number | null;
  duolingo_accepted: boolean;
  duolingo_min_score: number | null;
  english_waiver_available: boolean;
  recommended_gpa_us: number | null;
  requires_wes_evaluation: boolean;
  accepts_enem: boolean;
  intl_scholarships_available: boolean;
  scholarship_notes_pt: string | null;
  application_deadline_fall: string | null;
  curator_notes_pt: string | null;
}

export interface SearchInstitutionsOptions {
  meiliHost?: string;
  meiliApiKey?: string;
  meiliClient?: MeiliSearch;
  sql?: postgres.Sql;
  sqlFallback?: (
    params: NormalizedDirectoryParams
  ) => Promise<DirectorySearchFallbackResult>;
  timeoutMs?: number;
}

export interface SyncSearchOptions {
  meiliHost?: string;
  meiliApiKey?: string;
  meiliClient?: MeiliSearch;
  sql?: postgres.Sql;
  timeoutMs?: number;
}

function parseClampedInt(
  raw: string | null | undefined,
  fallback: number,
  min: number,
  max: number
): number {
  if (!raw || raw.trim() === "") return fallback;
  const parsed = Number.parseInt(raw.trim(), 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function parseOptionalNonNegativeNumber(
  raw: string | null | undefined,
  max?: number
): number | undefined {
  if (!raw || raw.trim() === "") return undefined;
  const parsed = Number(raw.trim());
  if (!Number.isFinite(parsed) || parsed < 0) return undefined;
  if (max !== undefined && parsed > max) return undefined;
  return parsed;
}

function parseBooleanFlag(raw: string | null | undefined): boolean | undefined {
  if (!raw) return undefined;
  const normalized = raw.trim().toLowerCase();
  if (normalized === "true" || normalized === "1") return true;
  return undefined;
}

function quoteMeiliString(value: string): string {
  const escaped = value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  return `"${escaped}"`;
}

function formatIsoTimestamp(value: Date | string): string {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? "" : value.toISOString();
  }
  return value;
}

function formatIsoDate(value: Date | string | null): string | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime())
      ? null
      : value.toISOString().slice(0, 10);
  }
  return value;
}

/**
 * Parses URL search parameters into normalized, validated directory filters
 * with clamped pagination and safe sort defaults.
 */
export function parseDirectoryQuery(
  searchParams: URLSearchParams
): NormalizedDirectoryParams {
  const q = searchParams.get("q")?.trim() || undefined;

  const rawState = searchParams.get("state")?.trim().toUpperCase();
  const state = rawState && /^[A-Z]{2}$/.test(rawState) ? rawState : undefined;

  const rawControl = searchParams.get("control")?.trim();
  const controlNum = rawControl ? Number.parseInt(rawControl, 10) : NaN;
  const control =
    controlNum === 1 || controlNum === 2 || controlNum === 3
      ? controlNum
      : undefined;

  const maxTuition = parseOptionalNonNegativeNumber(
    searchParams.get("maxTuition")
  );
  const maxAcceptanceRate = parseOptionalNonNegativeNumber(
    searchParams.get("maxAcceptanceRate"),
    100
  );

  const duolingo = parseBooleanFlag(searchParams.get("duolingo"));
  const waiver = parseBooleanFlag(searchParams.get("waiver"));
  const scholarships = parseBooleanFlag(searchParams.get("scholarships"));
  const stemOpt = parseBooleanFlag(searchParams.get("stemOpt"));
  const noFee = parseBooleanFlag(searchParams.get("noFee"));
  const testOptional = parseBooleanFlag(searchParams.get("testOptional"));
  const pathway = parseBooleanFlag(searchParams.get("pathway"));

  const rawSetting = searchParams.get("campusSetting")?.trim().toLowerCase();
  const campusSetting =
    rawSetting && VALID_CAMPUS_SETTINGS.has(rawSetting)
      ? (rawSetting as "urban" | "suburban" | "rural")
      : undefined;

  const carnegie = searchParams.get("carnegie")?.trim() || undefined;

  const rawGrade = searchParams.get("grade")?.trim().toUpperCase();
  const grade = rawGrade && VALID_GRADES.has(rawGrade) ? rawGrade : undefined;

  const rawSort = searchParams.get("sort")?.trim() as DirectorySortOption | undefined;
  const sort: DirectorySortOption =
    rawSort && VALID_SORTS.has(rawSort) ? rawSort : "numeric_score:desc";

  const page = parseClampedInt(searchParams.get("page"), 1, 1, 10_000);
  const limit = parseClampedInt(
    searchParams.get("limit"),
    DEFAULT_PAGE_LIMIT,
    1,
    MAX_PAGE_LIMIT
  );

  return {
    q,
    state,
    control,
    maxTuition,
    maxAcceptanceRate,
    duolingo,
    waiver,
    scholarships,
    stemOpt,
    noFee,
    testOptional,
    pathway,
    campusSetting,
    carnegie,
    grade,
    sort,
    page,
    limit,
  };
}

/**
 * Normalizes a programmatic DirectoryFilterParams object (clamping pagination
 * and validating sort).
 */
export function normalizeDirectoryParams(
  params: DirectoryFilterParams
): NormalizedDirectoryParams {
  const page =
    typeof params.page === "number" && Number.isFinite(params.page)
      ? Math.max(1, Math.trunc(params.page))
      : 1;
  const limit =
    typeof params.limit === "number" && Number.isFinite(params.limit)
      ? Math.min(MAX_PAGE_LIMIT, Math.max(1, Math.trunc(params.limit)))
      : DEFAULT_PAGE_LIMIT;
  const sort: DirectorySortOption =
    params.sort && VALID_SORTS.has(params.sort)
      ? params.sort
      : "numeric_score:desc";

  return {
    ...params,
    q: params.q?.trim() || undefined,
    state: params.state?.trim() || undefined,
    grade: params.grade?.trim() || undefined,
    sort,
    page,
    limit,
  };
}

/**
 * Builds escaped Meilisearch filter expressions from directory filter params.
 */
export function buildMeiliFilterArray(query: DirectoryFilterParams): string[] {
  const filters: string[] = [];

  if (query.state && query.state.trim() !== "") {
    filters.push(`state_abbr = ${quoteMeiliString(query.state.trim())}`);
  }
  if (query.control === 1 || query.control === 2 || query.control === 3) {
    filters.push(`inst_control = ${query.control}`);
  }
  if (
    typeof query.maxTuition === "number" &&
    Number.isFinite(query.maxTuition) &&
    query.maxTuition >= 0
  ) {
    filters.push(`out_of_state_tuition_usd <= ${query.maxTuition}`);
  }
  if (
    typeof query.maxAcceptanceRate === "number" &&
    Number.isFinite(query.maxAcceptanceRate) &&
    query.maxAcceptanceRate >= 0 &&
    query.maxAcceptanceRate <= 100
  ) {
    filters.push(`acceptance_rate <= ${query.maxAcceptanceRate}`);
  }
  if (query.duolingo === true) {
    filters.push("duolingo_accepted = true");
  }
  if (query.waiver === true) {
    filters.push("english_waiver_available = true");
  }
  if (query.scholarships === true) {
    filters.push("intl_scholarships_available = true");
  }
  if (query.grade && query.grade.trim() !== "") {
    filters.push(`overall_grade = ${quoteMeiliString(query.grade.trim())}`);
  }

  return filters;
}

/**
 * Maps a `v_institutions_current` row into a Meilisearch document.
 * Explicitly excludes `partner_affiliate_url` per Phase 1 isolation constraints.
 */
export function toMeiliDocument(
  row: InstitutionFull
): InstitutionSearchDocument {
  return {
    unitid: Number(row.unitid),
    slug: row.slug,
    inst_name: row.inst_name,
    city: row.city,
    state_abbr: row.state_abbr,
    inst_control: Number(row.inst_control),
    website_url: row.website_url ?? null,
    latitude: row.latitude ?? null,
    longitude: row.longitude ?? null,
    top_majors_pt: Array.isArray(row.top_majors_pt) ? row.top_majors_pt : [],
    is_curated_mvp: Boolean(row.is_curated_mvp),
    updated_at: formatIsoTimestamp(row.updated_at),
    academic_year: row.academic_year ?? null,
    out_of_state_tuition_usd: row.out_of_state_tuition_usd ?? null,
    room_and_board_usd: row.room_and_board_usd ?? null,
    books_supplies_usd: row.books_supplies_usd ?? null,
    avg_net_price_usd: row.avg_net_price_usd ?? null,
    intl_aid_estimates_usd: row.intl_aid_estimates_usd ?? null,
    acceptance_rate: row.acceptance_rate ?? null,
    sat_75th_total: row.sat_75th_total ?? null,
    act_75th_composite: row.act_75th_composite ?? null,
    retention_rate: row.retention_rate ?? null,
    total_enrollment: row.total_enrollment ?? null,
    overall_grade: row.overall_grade ?? null,
    academics_grade: row.academics_grade ?? null,
    value_grade: row.value_grade ?? null,
    intl_friendliness_grade: row.intl_friendliness_grade ?? null,
    retention_grade: row.retention_grade ?? null,
    numeric_score: row.numeric_score ?? null,
    min_toefl_ibt: row.min_toefl_ibt ?? null,
    min_ielts: row.min_ielts ?? null,
    duolingo_accepted: Boolean(row.duolingo_accepted),
    duolingo_min_score: row.duolingo_min_score ?? null,
    english_waiver_available: Boolean(row.english_waiver_available),
    recommended_gpa_us: row.recommended_gpa_us ?? null,
    requires_wes_evaluation: Boolean(row.requires_wes_evaluation),
    accepts_enem: Boolean(row.accepts_enem),
    intl_scholarships_available: Boolean(row.intl_scholarships_available),
    scholarship_notes_pt: row.scholarship_notes_pt ?? null,
    application_deadline_fall: formatIsoDate(row.application_deadline_fall),
    curator_notes_pt: row.curator_notes_pt ?? null,
  };
}

export function createMeiliClient(options?: {
  meiliHost?: string;
  meiliApiKey?: string;
  meiliClient?: MeiliSearch;
  timeoutMs?: number;
}): MeiliSearch {
  if (options?.meiliClient) {
    return options.meiliClient;
  }
  const viteEnv = (import.meta as { env?: Record<string, unknown> }).env;
  const host =
    options?.meiliHost?.trim() ||
    process.env.MEILISEARCH_HOST?.trim() ||
    (typeof viteEnv?.MEILISEARCH_HOST === "string" ? viteEnv.MEILISEARCH_HOST.trim() : "") ||
    DEFAULT_MEILI_HOST;
  const rawApiKey =
    options?.meiliApiKey ??
    (process.env.MEILISEARCH_API_KEY?.trim() ||
      (typeof viteEnv?.MEILISEARCH_API_KEY === "string" ? viteEnv.MEILISEARCH_API_KEY.trim() : undefined));
  const apiKey = rawApiKey;

  return new MeiliSearch({
    host,
    apiKey: apiKey || undefined,
    timeout: options?.timeoutMs ?? 2000,
  });
}

function escapeSqlLikePattern(term: string): string {
  return `%${term.replace(/[\\%_]/g, "\\$&")}%`;
}

interface FacetSourceRow {
  state_abbr: string;
  inst_control: number;
  duolingo_accepted: boolean;
  english_waiver_available: boolean;
  intl_scholarships_available: boolean;
  overall_grade: string | null;
  has_stem_opt_majors?: boolean;
  no_application_fee?: boolean;
  test_optional?: boolean;
  offers_pathway_program?: boolean;
  campus_setting?: string | null;
  carnegie_tier?: string | null;
}

function incrementFacet(
  dist: FacetDistributionMap,
  facet: string,
  value: string | number | boolean | null | undefined
): void {
  if (value === null || value === undefined || value === "") return;
  const key = String(value);
  dist[facet] ??= {};
  dist[facet][key] = (dist[facet][key] ?? 0) + 1;
}

/**
 * Parameterized PostgreSQL fallback query against `v_institutions_v2`.
 */
export async function searchInstitutionsInPostgres(
  params: DirectoryFilterParams,
  sql: postgres.Sql = getDb()
): Promise<DirectorySearchFallbackResult> {
  const normalized = normalizeDirectoryParams(params);
  const qTerm = normalized.q ?? null;
  const qPattern = qTerm ? escapeSqlLikePattern(qTerm) : null;
  const state = normalized.state ?? null;
  const control = normalized.control ?? null;
  const maxTuition =
    typeof normalized.maxTuition === "number" &&
    Number.isFinite(normalized.maxTuition) &&
    normalized.maxTuition >= 0
      ? normalized.maxTuition
      : null;
  const maxAcceptanceRate =
    typeof normalized.maxAcceptanceRate === "number" &&
    Number.isFinite(normalized.maxAcceptanceRate) &&
    normalized.maxAcceptanceRate >= 0 &&
    normalized.maxAcceptanceRate <= 100
      ? normalized.maxAcceptanceRate
      : null;
  const duolingoOnly = normalized.duolingo === true;
  const waiverOnly = normalized.waiver === true;
  const scholarshipsOnly = normalized.scholarships === true;
  const stemOptOnly = normalized.stemOpt === true;
  const noFeeOnly = normalized.noFee === true;
  const testOptionalOnly = normalized.testOptional === true;
  const pathwayOnly = normalized.pathway === true;
  const campusSetting = normalized.campusSetting ?? null;
  const carnegie = normalized.carnegie ?? null;
  const grade = normalized.grade ?? null;
  const offset = (normalized.page - 1) * normalized.limit;

  const [hits, countRows, facetRows] = await Promise.all([
    sql<InstitutionFull[]>`
      SELECT *
      FROM v_institutions_v2
      WHERE
        (${qPattern}::text IS NULL OR (
          inst_name ILIKE ${qPattern} ESCAPE '\\'
          OR city ILIKE ${qPattern} ESCAPE '\\'
          OR state_abbr ILIKE ${qPattern} ESCAPE '\\'
          OR array_to_string(top_majors_pt, ' ') ILIKE ${qPattern} ESCAPE '\\'
          OR array_to_string(alternate_names, ' ') ILIKE ${qPattern} ESCAPE '\\'
          OR inst_name % ${qTerm}
          OR city % ${qTerm}
          OR to_tsvector('simple', COALESCE(inst_name, '') || ' ' || COALESCE(city, '') || ' ' || COALESCE(state_abbr, '')) @@ websearch_to_tsquery('simple', ${qTerm})
        ))
        AND (${state}::text IS NULL OR state_abbr = ${state})
        AND (${control}::smallint IS NULL OR inst_control = ${control})
        AND (${maxTuition}::numeric IS NULL OR (out_of_state_tuition_usd IS NOT NULL AND out_of_state_tuition_usd <= ${maxTuition}))
        AND (${maxAcceptanceRate}::numeric IS NULL OR (acceptance_rate IS NOT NULL AND acceptance_rate <= ${maxAcceptanceRate}))
        AND (${duolingoOnly}::boolean = FALSE OR duolingo_accepted = TRUE)
        AND (${waiverOnly}::boolean = FALSE OR english_waiver_available = TRUE)
        AND (${scholarshipsOnly}::boolean = FALSE OR intl_scholarships_available = TRUE)
        AND (${stemOptOnly}::boolean = FALSE OR has_stem_opt_majors = TRUE)
        AND (${noFeeOnly}::boolean = FALSE OR no_application_fee = TRUE)
        AND (${testOptionalOnly}::boolean = FALSE OR test_optional = TRUE)
        AND (${pathwayOnly}::boolean = FALSE OR offers_pathway_program = TRUE)
        AND (${campusSetting}::text IS NULL OR campus_setting = ${campusSetting})
        AND (${carnegie}::text IS NULL OR carnegie_tier = ${carnegie})
        AND (${grade}::text IS NULL OR COALESCE(overall_grade_v2, overall_grade) = ${grade})
      ORDER BY
        CASE WHEN ${normalized.sort} = 'numeric_score_v2:desc' THEN numeric_score_v2 END DESC NULLS LAST,
        CASE WHEN ${normalized.sort} = 'out_of_state_tuition_usd:asc' THEN out_of_state_tuition_usd END ASC NULLS LAST,
        CASE WHEN ${normalized.sort} = 'median_earnings_10yr_usd:desc' THEN median_earnings_10yr_usd END DESC NULLS LAST,
        CASE WHEN ${normalized.sort} = 'acceptance_rate:desc' THEN acceptance_rate END DESC NULLS LAST,
        COALESCE(numeric_score_v2, numeric_score) DESC NULLS LAST,
        acceptance_rate ASC NULLS LAST,
        inst_name ASC
      LIMIT ${normalized.limit}
      OFFSET ${offset}
    `,
    sql<{ total: number }[]>`
      SELECT COUNT(*)::int AS total
      FROM v_institutions_v2
      WHERE
        (${qPattern}::text IS NULL OR (
          inst_name ILIKE ${qPattern} ESCAPE '\\'
          OR city ILIKE ${qPattern} ESCAPE '\\'
          OR state_abbr ILIKE ${qPattern} ESCAPE '\\'
          OR array_to_string(top_majors_pt, ' ') ILIKE ${qPattern} ESCAPE '\\'
          OR array_to_string(alternate_names, ' ') ILIKE ${qPattern} ESCAPE '\\'
          OR inst_name % ${qTerm}
          OR city % ${qTerm}
          OR to_tsvector('simple', COALESCE(inst_name, '') || ' ' || COALESCE(city, '') || ' ' || COALESCE(state_abbr, '')) @@ websearch_to_tsquery('simple', ${qTerm})
        ))
        AND (${state}::text IS NULL OR state_abbr = ${state})
        AND (${control}::smallint IS NULL OR inst_control = ${control})
        AND (${maxTuition}::numeric IS NULL OR (out_of_state_tuition_usd IS NOT NULL AND out_of_state_tuition_usd <= ${maxTuition}))
        AND (${maxAcceptanceRate}::numeric IS NULL OR (acceptance_rate IS NOT NULL AND acceptance_rate <= ${maxAcceptanceRate}))
        AND (${duolingoOnly}::boolean = FALSE OR duolingo_accepted = TRUE)
        AND (${waiverOnly}::boolean = FALSE OR english_waiver_available = TRUE)
        AND (${scholarshipsOnly}::boolean = FALSE OR intl_scholarships_available = TRUE)
        AND (${stemOptOnly}::boolean = FALSE OR has_stem_opt_majors = TRUE)
        AND (${noFeeOnly}::boolean = FALSE OR no_application_fee = TRUE)
        AND (${testOptionalOnly}::boolean = FALSE OR test_optional = TRUE)
        AND (${pathwayOnly}::boolean = FALSE OR offers_pathway_program = TRUE)
        AND (${campusSetting}::text IS NULL OR campus_setting = ${campusSetting})
        AND (${carnegie}::text IS NULL OR carnegie_tier = ${carnegie})
        AND (${grade}::text IS NULL OR COALESCE(overall_grade_v2, overall_grade) = ${grade})
    `,
    sql<FacetSourceRow[]>`
      SELECT
        state_abbr,
        inst_control,
        duolingo_accepted,
        english_waiver_available,
        intl_scholarships_available,
        COALESCE(overall_grade_v2, overall_grade) AS overall_grade,
        has_stem_opt_majors,
        no_application_fee,
        test_optional,
        offers_pathway_program,
        campus_setting,
        carnegie_tier
      FROM v_institutions_v2
      WHERE
        (${qPattern}::text IS NULL OR (
          inst_name ILIKE ${qPattern} ESCAPE '\\'
          OR city ILIKE ${qPattern} ESCAPE '\\'
          OR state_abbr ILIKE ${qPattern} ESCAPE '\\'
          OR array_to_string(top_majors_pt, ' ') ILIKE ${qPattern} ESCAPE '\\'
          OR array_to_string(alternate_names, ' ') ILIKE ${qPattern} ESCAPE '\\'
          OR inst_name % ${qTerm}
          OR city % ${qTerm}
          OR to_tsvector('simple', COALESCE(inst_name, '') || ' ' || COALESCE(city, '') || ' ' || COALESCE(state_abbr, '')) @@ websearch_to_tsquery('simple', ${qTerm})
        ))
        AND (${state}::text IS NULL OR state_abbr = ${state})
        AND (${control}::smallint IS NULL OR inst_control = ${control})
        AND (${maxTuition}::numeric IS NULL OR (out_of_state_tuition_usd IS NOT NULL AND out_of_state_tuition_usd <= ${maxTuition}))
        AND (${maxAcceptanceRate}::numeric IS NULL OR (acceptance_rate IS NOT NULL AND acceptance_rate <= ${maxAcceptanceRate}))
        AND (${duolingoOnly}::boolean = FALSE OR duolingo_accepted = TRUE)
        AND (${waiverOnly}::boolean = FALSE OR english_waiver_available = TRUE)
        AND (${scholarshipsOnly}::boolean = FALSE OR intl_scholarships_available = TRUE)
        AND (${stemOptOnly}::boolean = FALSE OR has_stem_opt_majors = TRUE)
        AND (${noFeeOnly}::boolean = FALSE OR no_application_fee = TRUE)
        AND (${testOptionalOnly}::boolean = FALSE OR test_optional = TRUE)
        AND (${pathwayOnly}::boolean = FALSE OR offers_pathway_program = TRUE)
        AND (${campusSetting}::text IS NULL OR campus_setting = ${campusSetting})
        AND (${carnegie}::text IS NULL OR carnegie_tier = ${carnegie})
        AND (${grade}::text IS NULL OR COALESCE(overall_grade_v2, overall_grade) = ${grade})
    `,
  ]);

  const facetDistribution: FacetDistributionMap = {};
  for (const row of facetRows) {
    incrementFacet(facetDistribution, "state_abbr", row.state_abbr);
    incrementFacet(facetDistribution, "inst_control", row.inst_control);
    incrementFacet(
      facetDistribution,
      "duolingo_accepted",
      Boolean(row.duolingo_accepted)
    );
    incrementFacet(
      facetDistribution,
      "english_waiver_available",
      Boolean(row.english_waiver_available)
    );
    incrementFacet(
      facetDistribution,
      "intl_scholarships_available",
      Boolean(row.intl_scholarships_available)
    );
    incrementFacet(facetDistribution, "overall_grade", row.overall_grade);
    incrementFacet(facetDistribution, "has_stem_opt_majors", Boolean(row.has_stem_opt_majors));
    incrementFacet(facetDistribution, "no_application_fee", Boolean(row.no_application_fee));
    incrementFacet(facetDistribution, "test_optional", Boolean(row.test_optional));
    incrementFacet(facetDistribution, "offers_pathway_program", Boolean(row.offers_pathway_program));
    incrementFacet(facetDistribution, "campus_setting", row.campus_setting);
    incrementFacet(facetDistribution, "carnegie_tier", row.carnegie_tier);
  }

  return {
    hits,
    totalHits: Number(countRows[0]?.total ?? hits.length),
    facetDistribution,
  };
}

/**
 * Queries Meilisearch `institutions_index` with Spec 04 facets and sorting,
 * falling back automatically to PostgreSQL `v_institutions_current` when
 * Meilisearch is unreachable or fails.
 */
export async function searchInstitutions(
  params: DirectoryFilterParams,
  options?: SearchInstitutionsOptions
): Promise<DirectorySearchResult> {
  const normalized = normalizeDirectoryParams(params);
  const filters = buildMeiliFilterArray(normalized);

  const hasExplicitMeili =
    Boolean(options?.meiliClient) ||
    Boolean(options?.meiliHost?.trim()) ||
    Boolean(process.env.MEILISEARCH_HOST?.trim());

  if (!hasExplicitMeili) {
    const fallback = options?.sqlFallback
      ? await options.sqlFallback(normalized)
      : await searchInstitutionsInPostgres(normalized, options?.sql ?? getDb());

    return {
      hits: fallback.hits,
      totalHits: fallback.totalHits,
      facetDistribution: fallback.facetDistribution,
      engine: "postgres-fallback",
      page: normalized.page,
      limit: normalized.limit,
      totalPages: Math.max(1, Math.ceil(fallback.totalHits / normalized.limit)),
    };
  }

  try {
    const client = createMeiliClient(options);
    const index = client.index<InstitutionFull>(INSTITUTIONS_INDEX);
    const response = await index.search(normalized.q ?? "", {
      filter: filters.length > 0 ? filters : undefined,
      sort: [normalized.sort],
      facets: [...DIRECTORY_FACETS],
      hitsPerPage: normalized.limit,
      page: normalized.page,
    });

    const totalHits = response.totalHits ?? response.hits.length;
    const totalPages =
      response.totalPages ?? Math.max(1, Math.ceil(totalHits / normalized.limit));

    return {
      hits: response.hits,
      totalHits,
      facetDistribution: response.facetDistribution ?? {},
      engine: "meilisearch",
      page: response.page ?? normalized.page,
      limit: normalized.limit,
      totalPages,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(
      `[search] Meilisearch unavailable (${message}); falling back to PostgreSQL.`
    );

    const fallback = options?.sqlFallback
      ? await options.sqlFallback(normalized)
      : await searchInstitutionsInPostgres(normalized, options?.sql ?? getDb());

    return {
      hits: fallback.hits,
      totalHits: fallback.totalHits,
      facetDistribution: fallback.facetDistribution,
      engine: "postgres-fallback",
      page: normalized.page,
      limit: normalized.limit,
      totalPages: Math.max(1, Math.ceil(fallback.totalHits / normalized.limit)),
    };
  }
}

function isIndexNotFoundError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const maybeError = err as { cause?: { code?: string }; code?: string; message?: string };
  return (
    maybeError.code === "index_not_found" ||
    maybeError.cause?.code === "index_not_found" ||
    (typeof maybeError.message === "string" &&
      maybeError.message.includes("not found"))
  );
}

/**
 * Ensures `institutions_index` exists with primaryKey `unitid` and applies
 * Spec 04 `INDEX_SETTINGS`.
 */
export async function ensureMeiliIndexConfigured(
  client: MeiliSearch
): Promise<void> {
  try {
    await client.getRawIndex(INSTITUTIONS_INDEX);
  } catch (err) {
    if (!isIndexNotFoundError(err)) {
      throw err;
    }
    const createTask = await client.createIndex(INSTITUTIONS_INDEX, {
      primaryKey: "unitid",
    });
    const created = await client.tasks.waitForTask(createTask.taskUid);
    if (created.status === "failed") {
      throw new Error(
        `Failed to create Meilisearch index '${INSTITUTIONS_INDEX}': ${
          created.error?.message ?? "unknown error"
        }`
      );
    }
  }

  const index = client.index(INSTITUTIONS_INDEX);
  const settingsTask = await index.updateSettings(INDEX_SETTINGS);
  const completed = await index.waitForTask(settingsTask.taskUid);
  if (completed.status === "failed") {
    throw new Error(
      `Failed to update Meilisearch settings for '${INSTITUTIONS_INDEX}': ${
        completed.error?.message ?? "unknown error"
      }`
    );
  }
}

/**
 * Re-indexes a single institution from `v_institutions_current` into
 * Meilisearch (used after `/admin` Brazil guide edits).
 */
export async function syncInstitutionToSearch(
  unitid: number,
  options?: SyncSearchOptions
): Promise<void> {
  if (!Number.isInteger(unitid) || unitid <= 0) {
    throw new Error(`Invalid unitid for search sync: ${unitid}`);
  }

  const sql = options?.sql ?? getDb();
  const rows = await sql<InstitutionFull[]>`
    SELECT *
    FROM v_institutions_current
    WHERE unitid = ${unitid}
    LIMIT 1
  `;

  const row = rows[0];
  if (!row) {
    return;
  }

  const client = createMeiliClient(options);
  const index = client.index<InstitutionSearchDocument>(INSTITUTIONS_INDEX);
  const task = await index.addDocuments([toMeiliDocument(row)], {
    primaryKey: "unitid",
  });
  const completed = await index.waitForTask(task.taskUid);
  if (completed.status === "failed") {
    throw new Error(
      `Failed to sync unitid ${unitid} to Meilisearch: ${
        completed.error?.message ?? "unknown error"
      }`
    );
  }
}
