import postgres from "postgres";

export interface IntlAidEstimatesUsd {
  no_aid: number | null;
  avg_grant: number | null;
  merit_scholarship: number | null;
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
      "DATABASE_URL is missing. Configure a dedicated MiranteUSA PostgreSQL/Supabase connection string in .env."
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
