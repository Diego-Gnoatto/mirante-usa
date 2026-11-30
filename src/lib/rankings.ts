import type postgres from "postgres";
import { getDb, type InstitutionFull, type IntlAidEstimatesUsd } from "./db";

export type RankingCategorySlug =
  | "melhores-universidades-eua"
  | "mais-acessiveis-eua"
  | "melhores-universidades-florida"
  | "sem-toefl-ou-com-duolingo";

export type RankingViewName =
  | "v_ranking_best_overall"
  | "v_ranking_most_affordable"
  | "v_ranking_florida"
  | "v_ranking_english_waiver";

export interface RankingCategoryDefinition {
  slug: RankingCategorySlug;
  viewName: RankingViewName;
  badge: string;
  shortLabel: string;
  title: string;
  metaDescription: string;
  h1: string;
  intro: string;
  methodologyNote: string;
  canonicalPath: `/rankings/${RankingCategorySlug}`;
}

export interface RankingPageData {
  definition: RankingCategoryDefinition;
  institutions: InstitutionFull[];
  totalCount: number;
}

export interface GetRankingPageDataOptions {
  sql?: postgres.Sql;
  limit?: number;
}

export const DEFAULT_RANKING_LIMIT = 50;
export const MAX_RANKING_LIMIT = 100;

export const RANKING_CATEGORIES: Record<
  RankingCategorySlug,
  RankingCategoryDefinition
> = {
  "melhores-universidades-eua": {
    slug: "melhores-universidades-eua",
    viewName: "v_ranking_best_overall",
    badge: "Ranking Geral · Dados EUA + Guia Brasil",
    shortLabel: "Melhores dos EUA",
    title:
      "Melhores Universidades dos EUA para Brasileiros (Custos em BRL) | MiranteUSA",
    metaDescription:
      "Ranking das melhores universidades americanas para brasileiros com base em qualidade acadêmica, custo-benefício, retenção e suporte internacional (dados oficiais dos EUA).",
    h1: "Melhores Universidades dos EUA para Brasileiros",
    intro:
      "Instituições ordenadas pela pontuação composta MiranteUSA, combinando desempenho acadêmico, custo-benefício para estudantes internacionais, taxa de retenção e estrutura de acolhimento.",
    methodologyNote:
      "Ordenação por nota geral (numeric_score), desempate por seletividade e ordem alfabética a partir da view oficial v_ranking_best_overall.",
    canonicalPath: "/rankings/melhores-universidades-eua",
  },
  "mais-acessiveis-eua": {
    slug: "mais-acessiveis-eua",
    viewName: "v_ranking_most_affordable",
    badge: "Menor Custo Estimado · USD e BRL",
    shortLabel: "Mais Acessíveis",
    title:
      "Universidades Mais Acessíveis dos EUA em Reais (BRL) | MiranteUSA",
    metaDescription:
      "Descubra as faculdades americanas com menor anuidade out-of-state e menor custo líquido estimado em dólar e real para estudantes brasileiros.",
    h1: "Universidades Mais Acessíveis nos EUA para Brasileiros",
    intro:
      "Opções com menor custo anual estimado para estudantes com visto F-1, comparando anuidade out-of-state e custo líquido estimado convertido para reais.",
    methodologyNote:
      "Ordenação crescente pelo menor custo líquido estimado ou anuidade out-of-state (v_ranking_most_affordable). Valores líquidos são estimativas para estudantes internacionais sem Pell Grant.",
    canonicalPath: "/rankings/mais-acessiveis-eua",
  },
  "melhores-universidades-florida": {
    slug: "melhores-universidades-florida",
    viewName: "v_ranking_florida",
    badge: "Destaque Regional · Flórida (FL)",
    shortLabel: "Flórida (FL)",
    title:
      "Melhores Universidades da Flórida para Brasileiros | MiranteUSA",
    metaDescription:
      "Compare as melhores universidades públicas e privadas da Flórida: custos em USD e BRL, taxa de aceitação, SAT/ACT, TOEFL/Duolingo e bolsas.",
    h1: "Melhores Universidades da Flórida para Brasileiros",
    intro:
      "Seleção completa das instituições da Flórida com dados oficiais do governo americano, conversão direta para BRL e requisitos práticos para quem vem do Brasil.",
    methodologyNote:
      "Instituições localizadas no estado da Flórida (FL) ordenadas por nota geral MiranteUSA e menor anuidade out-of-state (v_ranking_florida).",
    canonicalPath: "/rankings/melhores-universidades-florida",
  },
  "sem-toefl-ou-com-duolingo": {
    slug: "sem-toefl-ou-com-duolingo",
    viewName: "v_ranking_english_waiver",
    badge: "Flexibilidade de Inglês · Duolingo & Waiver",
    shortLabel: "Duolingo / Sem TOEFL",
    title:
      "Universidades nos EUA Sem TOEFL ou com Duolingo English Test | MiranteUSA",
    metaDescription:
      "Lista de universidades americanas que oferecem isenção de exame de inglês (waiver) ou aceitam o Duolingo English Test na admissão de brasileiros.",
    h1: "Universidades nos EUA Sem TOEFL ou que Aceitam Duolingo",
    intro:
      "Instituições que facilitam a comprovação de proficiência em inglês para estudantes brasileiros, aceitando Duolingo English Test ou oferecendo isenção (English waiver).",
    methodologyNote:
      "Prioriza universidades com isenção de inglês disponível ou aceitação confirmada de Duolingo na curadoria Brasil (v_ranking_english_waiver).",
    canonicalPath: "/rankings/sem-toefl-ou-com-duolingo",
  },
};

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

function normalizeRankingRow(row: Record<string, unknown>): InstitutionFull {
  const topMajorsRaw = row.top_majors_pt;
  const topMajorsPt = Array.isArray(topMajorsRaw)
    ? topMajorsRaw.filter(
        (item): item is string =>
          typeof item === "string" && item.trim().length > 0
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
    overall_grade:
      typeof row.overall_grade === "string" ? row.overall_grade : null,
    academics_grade:
      typeof row.academics_grade === "string" ? row.academics_grade : null,
    value_grade: typeof row.value_grade === "string" ? row.value_grade : null,
    intl_friendliness_grade:
      typeof row.intl_friendliness_grade === "string"
        ? row.intl_friendliness_grade
        : null,
    retention_grade:
      typeof row.retention_grade === "string" ? row.retention_grade : null,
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
      typeof row.scholarship_notes_pt === "string"
        ? row.scholarship_notes_pt
        : null,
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
 * Resolves a ranking slug against the allowlisted registry (`RANKING_CATEGORIES`).
 * Rejects unknown slugs and prototype property names safely.
 */
export function getRankingDefinition(
  category: string
): RankingCategoryDefinition | null {
  const normalized = category.trim().toLowerCase();
  if (!normalized || !Object.hasOwn(RANKING_CATEGORIES, normalized)) {
    return null;
  }
  return RANKING_CATEGORIES[normalized as RankingCategorySlug];
}

async function queryRankingView(
  viewName: RankingViewName,
  sql: postgres.Sql,
  limit: number
): Promise<Record<string, unknown>[]> {
  switch (viewName) {
    case "v_ranking_best_overall":
      return sql<Record<string, unknown>[]>`
        SELECT *
        FROM v_ranking_best_overall
        LIMIT ${limit}
      `;
    case "v_ranking_most_affordable":
      return sql<Record<string, unknown>[]>`
        SELECT *
        FROM v_ranking_most_affordable
        LIMIT ${limit}
      `;
    case "v_ranking_florida":
      return sql<Record<string, unknown>[]>`
        SELECT *
        FROM v_ranking_florida
        LIMIT ${limit}
      `;
    case "v_ranking_english_waiver":
      return sql<Record<string, unknown>[]>`
        SELECT *
        FROM v_ranking_english_waiver
        LIMIT ${limit}
      `;
  }
}

/**
 * Fetches ranked institutions for an allowlisted category slug using its
 * corresponding PostgreSQL view (`v_ranking_*`). Returns `null` immediately
 * without touching the database for unknown slugs.
 */
export async function getRankingPageData(
  category: string,
  options?: GetRankingPageDataOptions
): Promise<RankingPageData | null> {
  const definition = getRankingDefinition(category);
  if (!definition) {
    return null;
  }

  const safeLimit =
    typeof options?.limit === "number" && Number.isFinite(options.limit)
      ? Math.min(MAX_RANKING_LIMIT, Math.max(1, Math.trunc(options.limit)))
      : DEFAULT_RANKING_LIMIT;

  const db = options?.sql ?? getDb();
  const rows = await queryRankingView(definition.viewName, db, safeLimit);
  const institutions = rows.map(normalizeRankingRow);

  return {
    definition,
    institutions,
    totalCount: institutions.length,
  };
}

/**
 * Builds Schema.org `ItemList` JSON-LD for a programmatic ranking page.
 */
export function buildRankingItemListJsonLd(
  definition: RankingCategoryDefinition,
  institutions: InstitutionFull[],
  canonicalUrl: string,
  origin: string
): Record<string, unknown> {
  const baseOrigin = origin.replace(/\/+$/, "");

  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: definition.h1,
    description: definition.metaDescription,
    url: canonicalUrl,
    numberOfItems: institutions.length,
    itemListOrder: "https://schema.org/ItemListOrderAscending",
    itemListElement: institutions.map((inst, index) => {
      const profileUrl = `${baseOrigin}/universidade/${inst.slug}`;
      return {
        "@type": "ListItem",
        position: index + 1,
        url: profileUrl,
        name: inst.inst_name,
        item: {
          "@type": "CollegeOrUniversity",
          name: inst.inst_name,
          url: profileUrl,
          address: {
            "@type": "PostalAddress",
            addressLocality: inst.city,
            addressRegion: inst.state_abbr,
            addressCountry: "US",
          },
        },
      };
    }),
  };
}
