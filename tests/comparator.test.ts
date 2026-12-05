import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  buildComparisonInstitution,
  getComparedInstitutions,
  parseCompareIds,
} from "../src/lib/comparator";
import type { InstitutionFull } from "../src/lib/db";

function makeInstitution(overrides: Partial<InstitutionFull> = {}): InstitutionFull {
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
    top_majors_pt: ["Ciência da Computação", "Engenharia", "Administração"],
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

describe("comparator query sanitization (Review Focus #5)", () => {
  test("sanitizes non-numeric IDs, deduplicates, and caps at 4", () => {
    expect(parseCompareIds("134130,abc,134130,135726,110635,166027,190150")).toEqual([
      134130, 135726, 110635, 166027,
    ]);
    expect(parseCompareIds("134130,abc,-1,0")).toEqual([134130]);
    expect(parseCompareIds(null)).toEqual([]);
    expect(parseCompareIds("")).toEqual([]);
    expect(parseCompareIds("foo,bar,-1")).toEqual([]);
    expect(parseCompareIds(" 134130 , 135726.5 , 1e5 , 42abc , 0 , 110635 ")).toEqual([
      134130, 110635,
    ]);
  });
});

describe("getComparedInstitutions", () => {
  test("returns empty array for empty or invalid IDs without requiring DB", async () => {
    expect(await getComparedInstitutions([])).toEqual([]);
    expect(await getComparedInstitutions([0, -5, 1.5])).toEqual([]);
  });

  test("queries v_institutions_current and preserves requested ID order", async () => {
    const ufl = makeInstitution({ unitid: 134130, inst_name: "University of Florida" });
    const fsu = makeInstitution({
      unitid: 134097,
      slug: "florida-state-university",
      inst_name: "Florida State University",
    });

    let executedQuery = "";
    const mockSql = ((strings: TemplateStringsArray, ...values: unknown[]) => {
      executedQuery = strings.join(" ");
      expect(values[0]).toEqual([134097, 134130]);
      // Return in reverse order to verify order-preservation logic
      return Promise.resolve([ufl, fsu]);
    }) as unknown as Parameters<typeof getComparedInstitutions>[1];

    const result = await getComparedInstitutions([134097, 134130, 134097], mockSql);
    expect(executedQuery).toContain("v_institutions_current");
    expect(executedQuery).not.toContain("partner_affiliate_url");
    expect(result.map((r) => r.unitid)).toEqual([134097, 134130]);
  });

  test("handles missing/nonexistent unitids cleanly", async () => {
    const ufl = makeInstitution({ unitid: 134130 });
    const mockSql = (() => Promise.resolve([ufl])) as unknown as Parameters<
      typeof getComparedInstitutions
    >[1];

    const result = await getComparedInstitutions([134130, 999999], mockSql);
    expect(result).toHaveLength(1);
    expect(result[0]?.unitid).toBe(134130);
  });
});

describe("buildComparisonInstitution", () => {
  test("formats USD/BRL costs, F-1 estimated net cost, exams, and null fallbacks", () => {
    const complete = buildComparisonInstitution(makeInstitution(), 5.8);
    expect(complete.tuitionUsdLabel).toContain("28");
    expect(complete.tuitionBrlLabel).toContain("R$");
    // Uses F-1 avg_grant (34458) for estimated international net cost
    expect(complete.netCostUsdLabel).toContain("34");
    expect(complete.netCostBrlLabel).toContain("R$");
    expect(complete.acceptanceRateLabel).toBe("23,0%");
    expect(complete.satLabel).toBe("1470");
    expect(complete.actLabel).toBe("33");
    expect(complete.toeflLabel).toBe("80+ pts");
    expect(complete.ieltsLabel).toBe("6,5+");
    expect(complete.duolingoLabel).toBe("Aceito (110+ pts)");
    expect(complete.wesLabel).toBe("Exigida / Recomendada");
    expect(complete.enemLabel).toBe("Não informado / Não aceita");
    expect(complete.scholarshipsLabel).toBe("Disponíveis");
    expect(complete.topMajors).toEqual([
      "Ciência da Computação",
      "Engenharia",
      "Administração",
    ]);

    const sparse = buildComparisonInstitution(
      makeInstitution({
        out_of_state_tuition_usd: null,
        avg_net_price_usd: null,
        intl_aid_estimates_usd: null,
        acceptance_rate: null,
        sat_75th_total: null,
        act_75th_composite: null,
        min_toefl_ibt: null,
        min_ielts: null,
        duolingo_accepted: false,
        duolingo_min_score: null,
        requires_wes_evaluation: false,
        accepts_enem: true,
        intl_scholarships_available: false,
        recommended_gpa_us: null,
        top_majors_pt: [],
      }),
      5.8
    );

    expect(sparse.tuitionUsdLabel).toBe("Não informado");
    expect(sparse.tuitionBrlLabel).toBe("Não informado");
    expect(sparse.netCostUsdLabel).toBe("Não informado");
    expect(sparse.netCostBrlLabel).toBe("Não informado");
    expect(sparse.acceptanceRateLabel).toBe("Não informado");
    expect(sparse.satLabel).toBe("Não informado");
    expect(sparse.actLabel).toBe("Não informado");
    expect(sparse.toeflLabel).toBe("Não informado");
    expect(sparse.ieltsLabel).toBe("Não informado");
    expect(sparse.duolingoLabel).toBe("Não aceito / Não confirmado");
    expect(sparse.wesLabel).toBe("Não exigida");
    expect(sparse.enemLabel).toBe("Aceita ENEM");
    expect(sparse.scholarshipsLabel).toBe("Limitadas / Não informadas");
    expect(sparse.gpaLabel).toBe("Não informado");
  });
});

describe("comparator route and clean-room constraints", () => {
  test("comparator library and page never expose partner_affiliate_url or Pell Grants", () => {
    const libSource = readFileSync("src/lib/comparator.ts", "utf-8");
    const pageSource = readFileSync("src/pages/comparar/index.astro", "utf-8");

    expect(libSource).not.toContain("partner_affiliate_url");
    expect(pageSource).not.toContain("partner_affiliate_url");
    expect(pageSource).toContain("mirante_compare_ids");
    expect(pageSource).toContain("mirante_compare_meta");
    expect(pageSource).toContain("Custo Líquido Estimado");
    expect(pageSource).not.toMatch(/Pell\s+Grant\s+aplic/i);
  });
});
