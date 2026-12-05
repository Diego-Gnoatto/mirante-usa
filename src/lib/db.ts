import postgres from "postgres";

export interface IntlAidEstimatesUsd {
  no_aid: number | null;
  avg_grant: number | null;
  merit_scholarship: number | null;
}

export interface GradeV2PillarBreakdown {
  key: "academics" | "roi_value" | "research" | "retention" | "intl_support";
  label: string;
  score: number | null;
  grade: string;
  weight: number;
  effective_weight: number;
  sources: string[];
  summary_pt: string;
}

export interface GradeV2BreakdownJson {
  version: string;
  pillars: GradeV2PillarBreakdown[];
  roi_multiple: number | null;
  data_completeness_pct: number;
}

export interface EnglishEntryTier {
  tier: string;
  label_pt: string;
  toefl: string;
  ielts: string;
  duolingo: string;
  note_pt: string;
}

export interface EnglishEntryMatrixJson {
  brazil_diploma_rule_pt: string;
  tiers: EnglishEntryTier[];
}

export interface InstitutionRow {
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
  updated_at: Date | string;
}

export interface BrazilGuideRow {
  unitid: number;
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
  application_deadline_fall: string | Date | null;
  partner_affiliate_url: string | null;
  curator_notes_pt: string | null;
  updated_at: Date | string;
}

export interface InstitutionFull extends InstitutionRow {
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
  application_deadline_fall: string | Date | null;
  curator_notes_pt: string | null;
  graduation_rate_6yr?: number | null;
  median_earnings_10yr_usd?: number | null;
  // v2 enrichment & Rating v2 fields
  alternate_names?: string[];
  campus_setting?: string | null;
  carnegie_tier?: string | null;
  openalex_id?: string | null;
  openalex_works_count?: number | null;
  openalex_cited_by_count?: number | null;
  openalex_h_index?: number | null;
  intl_student_share?: number | null;
  student_faculty_ratio?: number | null;
  has_stem_opt_majors?: boolean;
  stem_majors_count?: number | null;
  overall_grade_v2?: string | null;
  academics_grade_v2?: string | null;
  roi_value_grade_v2?: string | null;
  research_grade_v2?: string | null;
  intl_support_grade_v2?: string | null;
  retention_grade_v2?: string | null;
  numeric_score_v2?: number | null;
  score_breakdown?: GradeV2BreakdownJson | null;
  data_completeness_pct?: number | null;
  no_application_fee?: boolean;
  test_optional?: boolean;
  no_essay_required?: boolean;
  no_recommendation_required?: boolean;
  offers_pathway_program?: boolean;
  pathway_notes_pt?: string | null;
  english_entry_matrix?: EnglishEntryMatrixJson | null;
  brazil_gpa_min_10?: number | null;
  i20_deadline_fall?: string | Date | null;
  arrival_date_fall?: string | Date | null;
  commonapp_member_id?: string | null;
  virtual_tour_url?: string | null;
}

export interface StudentLeadRow {
  id: string;
  full_name: string;
  whatsapp: string;
  email: string;
  gpa_brazil: number | null;
  gpa_us_converted: number | null;
  english_level: string | null;
  annual_budget_brl: number | null;
  target_degree: string | null;
  matched_unitids: number[];
  utm_params: Record<string, string>;
  espocrm_lead_id: string | null;
  created_at: Date | string;
}

let cachedSql: postgres.Sql | null = null;
let cachedDatabaseUrl: string | null = null;

const PG_NUMERIC_OID = 1700;

function shouldUseSsl(databaseUrl: string): "require" | false {
  try {
    const parsed = new URL(databaseUrl);
    const sslMode = parsed.searchParams.get("sslmode")?.toLowerCase();
    if (sslMode === "disable") return false;
    if (sslMode === "require" || sslMode === "verify-full" || sslMode === "verify-ca") {
      return "require";
    }
    const host = parsed.hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]") {
      return false;
    }
    return "require";
  } catch {
    return databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1")
      ? false
      : "require";
  }
}

export function readEnv(name: string): string | undefined {
  const fromProcess = process.env[name];
  if (typeof fromProcess === "string" && fromProcess.length > 0) {
    return fromProcess;
  }
  const viteEnv = (import.meta as { env?: Record<string, unknown> }).env;
  const fromImportMeta = viteEnv?.[name];
  return typeof fromImportMeta === "string" && fromImportMeta.length > 0
    ? fromImportMeta
    : undefined;
}

export function getDb(): postgres.Sql {
  const databaseUrl = readEnv("DATABASE_URL")?.trim();
  if (!databaseUrl) {
    throw new Error(
      "DATABASE_URL is missing. Configure a dedicated niche-edu PostgreSQL/Supabase connection string in .env."
    );
  }

  if (cachedSql && cachedDatabaseUrl === databaseUrl) {
    return cachedSql;
  }

  cachedDatabaseUrl = databaseUrl;
  cachedSql = postgres(databaseUrl, {
    ssl: shouldUseSsl(databaseUrl),
    max: 10,
    idle_timeout: 20,
    connect_timeout: 10,
    transform: {
      value: {
        from: (value, column) => {
          if (column.type === PG_NUMERIC_OID && typeof value === "string") {
            const parsed = Number(value);
            return Number.isFinite(parsed) ? parsed : value;
          }
          return value;
        },
      },
    },
  });

  return cachedSql;
}
