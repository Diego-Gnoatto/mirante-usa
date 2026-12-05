import { describe, expect, test } from "bun:test";
import { computeInstitutionGradesV2 } from "../src/lib/grading-v2";

describe("Rating v2 multi-source engine", () => {
  test("produces transparent 5-pillar breakdown with source citations and ROI multiple", () => {
    const eliteR1 = computeInstitutionGradesV2({
      acceptance_rate: 5.2,
      sat_75th_total: 1570,
      act_75th_composite: 36,
      retention_rate: 99,
      graduation_rate_6yr: 96,
      median_earnings_10yr_usd: 112000,
      avg_net_price_usd: 36000,
      out_of_state_tuition_usd: 62000,
      carnegie_tier: "R1 (Alta Pesquisa)",
      openalex_h_index: 1721,
      openalex_cited_by_count: 14_000_000,
      intl_student_share: 12.5,
      duolingo_accepted: true,
      english_waiver_available: false,
      intl_scholarships_available: true,
      accepts_enem: false,
      no_application_fee: false,
      test_optional: false,
      offers_pathway_program: false,
    });

    expect(eliteR1.numeric_score_v2).toBeGreaterThanOrEqual(88);
    expect(["A+", "A"]).toContain(eliteR1.overall_grade_v2);
    expect(eliteR1.academics_grade_v2).toBe("A+");
    expect(eliteR1.research_grade_v2).toBe("A+");
    expect(eliteR1.data_completeness_pct).toBe(100);
    expect(eliteR1.score_breakdown.roi_multiple).toBeCloseTo(3.11, 1);
    expect(eliteR1.score_breakdown.pillars).toHaveLength(5);

    const sumEffectiveWeights = eliteR1.score_breakdown.pillars.reduce(
      (sum, p) => sum + p.effective_weight,
      0
    );
    expect(sumEffectiveWeights).toBeCloseTo(1, 1);
  });

  test("gracefully omits research penalty for Associate / Community colleges and reweights active pillars", () => {
    const communityCollege = computeInstitutionGradesV2({
      acceptance_rate: null,
      sat_75th_total: null,
      act_75th_composite: null,
      retention_rate: 72,
      graduation_rate_6yr: 38,
      median_earnings_10yr_usd: 39000,
      avg_net_price_usd: 13500,
      out_of_state_tuition_usd: 15000,
      carnegie_tier: "Associate / Community",
      openalex_h_index: 47,
      openalex_cited_by_count: 18000,
      intl_student_share: 8.3,
      duolingo_accepted: true,
      english_waiver_available: true,
      intl_scholarships_available: true,
      accepts_enem: false,
      no_application_fee: false,
      test_optional: true,
      offers_pathway_program: true,
    });

    expect(communityCollege.research_grade_v2).toBe("NA");
    const researchPillar = communityCollege.score_breakdown.pillars.find(
      (p) => p.key === "research"
    );
    expect(researchPillar?.score).toBeNull();
    expect(researchPillar?.effective_weight).toBe(0);
    expect(communityCollege.numeric_score_v2).toBeGreaterThan(60);
    expect(communityCollege.score_breakdown.roi_multiple).toBeGreaterThan(2.5);
  });
});
