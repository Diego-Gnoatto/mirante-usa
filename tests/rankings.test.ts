import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  buildRankingItemListJsonLd,
  getRankingDefinition,
  getRankingPageData,
  RANKING_CATEGORIES,
} from "../src/lib/rankings";
import { serializeJsonLd } from "../src/lib/institution-profile";
import type { InstitutionFull } from "../src/lib/db";

function makeInstitutionRow(overrides: Partial<InstitutionFull> = {}): InstitutionFull {
  return {
    unitid: 134130,
    slug: "university-of-florida",
    inst_name: "University of Florida",
    city: "Gainesville",
    state_abbr: "FL",
    inst_control: 1,
    website_url: "https://www.ufl.edu",
    latitude: 29.6436,
    longitude: -82.3549,
    top_majors_pt: ["Ciência da Computação", "Engenharia"],
    is_curated_mvp: true,
    updated_at: "2026-11-27T00:00:00.000Z",
    academic_year: 2024,
    out_of_state_tuition_usd: 28658,
    room_and_board_usd: 11600,
    books_supplies_usd: 1200,
    avg_net_price_usd: 24500,
    intl_aid_estimates_usd: {
      no_aid: 41458,
      avg_grant: 34458,
      merit_scholarship: 27458,
    },
    acceptance_rate: 23.0,
    sat_75th_total: 1470,
    act_75th_composite: 33,
    retention_rate: 97.0,
    total_enrollment: 54814,
    overall_grade: "A+",
    academics_grade: "A+",
    value_grade: "A",
    intl_friendliness_grade: "B+",
    retention_grade: "A+",
    numeric_score: 93.4,
    min_toefl_ibt: 80,
    min_ielts: 6.5,
    duolingo_accepted: true,
    duolingo_min_score: 110,
    english_waiver_available: false,
    recommended_gpa_us: 3.6,
    requires_wes_evaluation: true,
    accepts_enem: false,
    intl_scholarships_available: true,
    scholarship_notes_pt: "Bolsas por mérito para calouros internacionais.",
    application_deadline_fall: "2027-01-15",
    curator_notes_pt: "Excelente custo-benefício entre públicas de pesquisa.",
    ...overrides,
  };
}

describe("programmatic SEO rankings registry", () => {
  test("includes core MVP ranking categories and rejects unknown slugs", () => {
    expect(Object.keys(RANKING_CATEGORIES)).toContain("melhores-universidades-eua");
    expect(Object.keys(RANKING_CATEGORIES)).toContain("mais-acessiveis-eua");
    expect(Object.keys(RANKING_CATEGORIES)).toContain("melhores-universidades-florida");
    expect(Object.keys(RANKING_CATEGORIES)).toContain("sem-toefl-ou-com-duolingo");
    expect(getRankingDefinition("melhores-universidades-florida")?.viewName).toBe(
      "v_ranking_florida"
    );
    expect(getRankingDefinition("non-existent-slug")).toBeNull();
    expect(getRankingDefinition("__proto__")).toBeNull();
    expect(getRankingDefinition("constructor")).toBeNull();
  });

  test("maps each ranking slug to its exact PostgreSQL view and pt-BR SEO metadata", () => {
    expect(getRankingDefinition("melhores-universidades-eua")?.viewName).toBe(
      "v_ranking_best_overall"
    );
    expect(getRankingDefinition("mais-acessiveis-eua")?.viewName).toBe(
      "v_ranking_most_affordable"
    );
    expect(getRankingDefinition("melhores-universidades-florida")?.viewName).toBe(
      "v_ranking_florida"
    );
    expect(getRankingDefinition("sem-toefl-ou-com-duolingo")?.viewName).toBe(
      "v_ranking_english_waiver"
    );

    for (const def of Object.values(RANKING_CATEGORIES)) {
      expect(def.canonicalPath).toBe(`/rankings/${def.slug}`);
      expect(def.title.length).toBeGreaterThan(15);
      expect(def.metaDescription.length).toBeGreaterThan(30);
      expect(def.h1.length).toBeGreaterThan(10);
    }
  });

  test("getRankingPageData returns null on unknown slug without calling DB", async () => {
    let dbCalled = false;
    const mockSql = (() => {
      dbCalled = true;
      return Promise.resolve([]);
    }) as unknown as Parameters<typeof getRankingPageData>[1] extends { sql?: infer S }
      ? S
      : never;

    const result = await getRankingPageData("melhores-universidades-florida; DROP TABLE institutions", {
      sql: mockSql,
    });
    expect(result).toBeNull();
    expect(dbCalled).toBe(false);
  });

  test("getRankingPageData queries the allowlisted SQL view and normalizes rows", async () => {
    let capturedSql = "";
    let capturedValues: unknown[] = [];
    const mockSql = ((strings: TemplateStringsArray, ...values: unknown[]) => {
      capturedSql = strings.join("?");
      capturedValues = values;
      return Promise.resolve([
        makeInstitutionRow({
          unitid: 134130,
          slug: "university-of-florida",
          inst_name: "University of Florida",
        }),
      ]);
    }) as unknown as NonNullable<Parameters<typeof getRankingPageData>[1]>["sql"];

    const data = await getRankingPageData("melhores-universidades-florida", {
      sql: mockSql,
      limit: 25,
    });

    expect(data).not.toBeNull();
    expect(capturedSql).toContain("FROM v_ranking_florida");
    expect(capturedSql).not.toContain("partner_affiliate_url");
    expect(capturedValues).toEqual([25]);
    expect(data?.definition.slug).toBe("melhores-universidades-florida");
    expect(data?.institutions).toHaveLength(1);
    expect(data?.institutions[0]?.inst_name).toBe("University of Florida");
  });

  test("builds ItemList JSON-LD safely without XSS breakout", () => {
    const def = getRankingDefinition("melhores-universidades-eua")!;
    const inst = makeInstitutionRow({
      inst_name: 'Bad </script><script>alert("xss")</script> & Univ',
      slug: "bad-univ",
    });

    const jsonLd = buildRankingItemListJsonLd(
      def,
      [inst],
      "https://MiranteUSA.com.br/rankings/melhores-universidades-eua",
      "https://MiranteUSA.com.br"
    );

    expect(jsonLd["@context"]).toBe("https://schema.org");
    expect(jsonLd["@type"]).toBe("ItemList");
    expect(jsonLd.numberOfItems).toBe(1);

    const serialized = serializeJsonLd(jsonLd);
    expect(serialized).not.toContain("</script>");
    expect(serialized).not.toContain("<");
    expect(serialized).toContain("\\u003c/script\\u003e");
  });

  test("homepage ranking links match RANKING_CATEGORIES and routes never expose partner_affiliate_url", () => {
    const indexSource = readFileSync("src/pages/index.astro", "utf-8");
    const matches = [...indexSource.matchAll(/\/rankings\/([a-z0-9-]+)/g)];
    expect(matches.length).toBeGreaterThanOrEqual(4);
    for (const match of matches) {
      const slug = match[1]!;
      expect(getRankingDefinition(slug)).not.toBeNull();
    }

    const rankingsLib = readFileSync("src/lib/rankings.ts", "utf-8");
    const rankingsRoute = readFileSync("src/pages/rankings/[category].astro", "utf-8");
    expect(rankingsLib).not.toContain("partner_affiliate_url");
    expect(rankingsLib).not.toContain("sql.unsafe");
    expect(rankingsRoute).not.toContain("partner_affiliate_url");
    expect(rankingsRoute).toContain("serializeJsonLd");
    expect(rankingsRoute).not.toContain("JSON.stringify(jsonLd)");
    expect(rankingsRoute).toContain("Astro.response.status = 404");
    expect(rankingsRoute).toContain("Astro.response.status = 503");
    expect(rankingsRoute).toContain("Astro.response.status === 404");
    expect(rankingsRoute).toContain("Astro.response.status === 503");
    expect(rankingsRoute).toContain(": undefined;");
    expect(rankingsRoute).toContain('<meta name="robots" content="noindex" slot="head" />');
    expect(rankingsRoute).toContain("{canonicalUrl && (");
  });
});
