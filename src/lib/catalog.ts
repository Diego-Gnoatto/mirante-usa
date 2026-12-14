export type CatalogSortOption =
  | "numeric_score:desc"
  | "out_of_state_tuition_usd:asc"
  | "acceptance_rate:desc";

export interface CatalogInstitution {
  unitid: number;
  slug: string;
  inst_name: string;
  city: string;
  state_abbr: string;
  inst_control: number;
  website_url: string | null;
  top_majors_pt: string[];
  is_curated_mvp: boolean;
  academic_year: number | null;
  out_of_state_tuition_usd: number | null;
  room_and_board_usd: number | null;
  books_supplies_usd: number | null;
  avg_net_price_usd: number | null;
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
  accepts_enem: boolean;
  intl_scholarships_available: boolean;
}

export interface CatalogFilterInput {
  q?: string;
  state?: string;
  control?: 1 | 2 | 3;
  maxTuition?: number;
  maxAcceptanceRate?: number;
  duolingo?: boolean;
  waiver?: boolean;
  scholarships?: boolean;
  grade?: string;
  sort?: CatalogSortOption;
  page?: number;
  limit?: number;
}

export interface CatalogFilterResult {
  hits: CatalogInstitution[];
  totalHits: number;
  totalPages: number;
  page: number;
  limit: number;
  facetDistribution: Record<string, Record<string, number>>;
  engine: "memory-catalog";
}

function normalizeFolded(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function buildSearchHaystack(item: CatalogInstitution): string {
  const majors = Array.isArray(item.top_majors_pt) ? item.top_majors_pt.join(" ") : "";
  const initials = item.inst_name
    .split(/[\s-]+/)
    .filter((w) => w.length > 0 && !["of", "the", "and", "at", "in"].includes(w.toLowerCase()))
    .map((w) => w[0])
    .join("");
  return normalizeFolded(
    `${item.inst_name} ${initials} ${item.city} ${item.state_abbr} ${item.slug} ${majors}`
  );
}

function matchesQuery(item: CatalogInstitution, rawQuery: string | undefined): boolean {
  if (!rawQuery || rawQuery.trim() === "") return true;
  const tokens = normalizeFolded(rawQuery)
    .split(/\s+/)
    .filter((t) => t.length > 0);
  if (tokens.length === 0) return true;
  const haystack = buildSearchHaystack(item);
  return tokens.every((tok) => haystack.includes(tok));
}

function incFacet(
  dist: Record<string, Record<string, number>>,
  facet: string,
  val: string | number | boolean | null | undefined
): void {
  if (val === null || val === undefined || val === "") return;
  const key = String(val);
  dist[facet] ??= {};
  dist[facet][key] = (dist[facet][key] ?? 0) + 1;
}

export function toCatalogInstitution(row: Record<string, unknown>): CatalogInstitution {
  const numOrNull = (v: unknown): number | null => {
    if (v === null || v === undefined || v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };

  return {
    unitid: Number(row.unitid),
    slug: String(row.slug ?? ""),
    inst_name: String(row.inst_name ?? ""),
    city: String(row.city ?? ""),
    state_abbr: String(row.state_abbr ?? ""),
    inst_control: Number(row.inst_control ?? 1),
    website_url: typeof row.website_url === "string" ? row.website_url : null,
    top_majors_pt: Array.isArray(row.top_majors_pt)
      ? row.top_majors_pt.filter((m): m is string => typeof m === "string")
      : [],
    is_curated_mvp: Boolean(row.is_curated_mvp),
    academic_year: numOrNull(row.academic_year),
    out_of_state_tuition_usd: numOrNull(row.out_of_state_tuition_usd),
    room_and_board_usd: numOrNull(row.room_and_board_usd),
    books_supplies_usd: numOrNull(row.books_supplies_usd),
    avg_net_price_usd: numOrNull(row.avg_net_price_usd),
    acceptance_rate: numOrNull(row.acceptance_rate),
    sat_75th_total: numOrNull(row.sat_75th_total),
    act_75th_composite: numOrNull(row.act_75th_composite),
    retention_rate: numOrNull(row.retention_rate),
    total_enrollment: numOrNull(row.total_enrollment),
    overall_grade: typeof row.overall_grade === "string" ? row.overall_grade : null,
    academics_grade: typeof row.academics_grade === "string" ? row.academics_grade : null,
    value_grade: typeof row.value_grade === "string" ? row.value_grade : null,
    intl_friendliness_grade:
      typeof row.intl_friendliness_grade === "string" ? row.intl_friendliness_grade : null,
    retention_grade: typeof row.retention_grade === "string" ? row.retention_grade : null,
    numeric_score: numOrNull(row.numeric_score),
    min_toefl_ibt: numOrNull(row.min_toefl_ibt),
    min_ielts: numOrNull(row.min_ielts),
    duolingo_accepted: Boolean(row.duolingo_accepted),
    duolingo_min_score: numOrNull(row.duolingo_min_score),
    english_waiver_available: Boolean(row.english_waiver_available),
    recommended_gpa_us: numOrNull(row.recommended_gpa_us),
    accepts_enem: Boolean(row.accepts_enem),
    intl_scholarships_available: Boolean(row.intl_scholarships_available),
  };
}

export function filterCatalogInMemory(
  catalog: readonly CatalogInstitution[],
  input: CatalogFilterInput
): CatalogFilterResult {
  const stateFilter = input.state?.trim().toUpperCase() || undefined;
  const controlFilter =
    input.control === 1 || input.control === 2 || input.control === 3 ? input.control : undefined;
  const maxTuition =
    typeof input.maxTuition === "number" && Number.isFinite(input.maxTuition) && input.maxTuition >= 0
      ? input.maxTuition
      : undefined;
  const maxAcceptance =
    typeof input.maxAcceptanceRate === "number" &&
    Number.isFinite(input.maxAcceptanceRate) &&
    input.maxAcceptanceRate >= 0 &&
    input.maxAcceptanceRate <= 100
      ? input.maxAcceptanceRate
      : undefined;
  const gradeFilter = input.grade?.trim().toUpperCase() || undefined;
  const sort: CatalogSortOption =
    input.sort === "out_of_state_tuition_usd:asc" || input.sort === "acceptance_rate:desc"
      ? input.sort
      : "numeric_score:desc";
  const limit =
    typeof input.limit === "number" && Number.isFinite(input.limit)
      ? Math.min(50, Math.max(1, Math.trunc(input.limit)))
      : 12;
  const requestedPage =
    typeof input.page === "number" && Number.isFinite(input.page)
      ? Math.max(1, Math.trunc(input.page))
      : 1;

  const matched: CatalogInstitution[] = [];
  const facetDistribution: Record<string, Record<string, number>> = {};

  for (const item of catalog) {
    if (stateFilter && item.state_abbr.toUpperCase() !== stateFilter) continue;
    if (controlFilter !== undefined && item.inst_control !== controlFilter) continue;
    if (
      maxTuition !== undefined &&
      (item.out_of_state_tuition_usd === null || item.out_of_state_tuition_usd > maxTuition)
    ) {
      continue;
    }
    if (
      maxAcceptance !== undefined &&
      (item.acceptance_rate === null || item.acceptance_rate > maxAcceptance)
    ) {
      continue;
    }
    if (input.duolingo === true && !item.duolingo_accepted) continue;
    if (input.waiver === true && !item.english_waiver_available) continue;
    if (input.scholarships === true && !item.intl_scholarships_available) continue;
    if (gradeFilter && (item.overall_grade ?? "").toUpperCase() !== gradeFilter) continue;
    if (!matchesQuery(item, input.q)) continue;

    matched.push(item);
    incFacet(facetDistribution, "state_abbr", item.state_abbr);
    incFacet(facetDistribution, "inst_control", item.inst_control);
    incFacet(facetDistribution, "duolingo_accepted", item.duolingo_accepted);
    incFacet(facetDistribution, "english_waiver_available", item.english_waiver_available);
    incFacet(facetDistribution, "intl_scholarships_available", item.intl_scholarships_available);
    incFacet(facetDistribution, "overall_grade", item.overall_grade);
  }

  matched.sort((a, b) => {
    if (sort === "out_of_state_tuition_usd:asc") {
      const aVal = a.out_of_state_tuition_usd ?? Number.POSITIVE_INFINITY;
      const bVal = b.out_of_state_tuition_usd ?? Number.POSITIVE_INFINITY;
      if (aVal !== bVal) return aVal - bVal;
    } else if (sort === "acceptance_rate:desc") {
      const aVal = a.acceptance_rate ?? Number.NEGATIVE_INFINITY;
      const bVal = b.acceptance_rate ?? Number.NEGATIVE_INFINITY;
      if (aVal !== bVal) return bVal - aVal;
    }

    const aScore = a.numeric_score ?? Number.NEGATIVE_INFINITY;
    const bScore = b.numeric_score ?? Number.NEGATIVE_INFINITY;
    if (aScore !== bScore) return bScore - aScore;

    const aAcc = a.acceptance_rate ?? Number.POSITIVE_INFINITY;
    const bAcc = b.acceptance_rate ?? Number.POSITIVE_INFINITY;
    if (aAcc !== bAcc) return aAcc - bAcc;

    return a.inst_name.localeCompare(b.inst_name, "en-US");
  });

  const totalHits = matched.length;
  const totalPages = Math.max(1, Math.ceil(totalHits / limit));
  const page = Math.min(requestedPage, totalPages);
  const offset = (page - 1) * limit;

  return {
    hits: matched.slice(offset, offset + limit),
    totalHits,
    totalPages,
    page,
    limit,
    facetDistribution,
    engine: "memory-catalog",
  };
}
