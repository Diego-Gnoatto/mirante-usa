import { describe, expect, test } from "bun:test";
import { computeInstitutionGrades, scoreToLetterGrade } from "../src/lib/grading";
import {
  buildBrazilGuideSeed,
  TOP_10_BRAZIL_GUIDE_PRESETS,
} from "../scripts/seed-sample-guides";

describe("proprietary A+ to D- grading engine", () => {
  test("maps numeric scores to A+ through D- letter grades", () => {
    expect(scoreToLetterGrade(95)).toBe("A+");
    expect(scoreToLetterGrade(93)).toBe("A+");
    expect(scoreToLetterGrade(88)).toBe("A");
    expect(scoreToLetterGrade(85)).toBe("A-");
    expect(scoreToLetterGrade(80)).toBe("B+");
    expect(scoreToLetterGrade(75)).toBe("B");
    expect(scoreToLetterGrade(72)).toBe("B-");
    expect(scoreToLetterGrade(65)).toBe("C+");
    expect(scoreToLetterGrade(60)).toBe("C");
    expect(scoreToLetterGrade(55)).toBe("C-");
    expect(scoreToLetterGrade(50)).toBe("D+");
    expect(scoreToLetterGrade(45)).toBe("D");
    expect(scoreToLetterGrade(40)).toBe("D-");
  });

  test("handles missing SAT, ACT, and retention without NaN (Review Focus #1)", () => {
    const result = computeInstitutionGrades({
      acceptance_rate: 45,
      sat_75th_total: null,
      act_75th_composite: null,
      retention_rate: null,
      avg_net_price_usd: 22000,
      out_of_state_tuition_usd: 28000,
      duolingo_accepted: true,
      english_waiver_available: false,
      intl_scholarships_available: true,
      accepts_enem: false,
    });

    expect(Number.isFinite(result.numeric_score)).toBe(true);
    expect(result.numeric_score).toBeGreaterThanOrEqual(0);
    expect(result.numeric_score).toBeLessThanOrEqual(100);
    expect(result.retention_grade).toBe("C");
    expect(result.overall_grade).toBe(scoreToLetterGrade(result.numeric_score));
  });

  test("handles all nullable IPEDS metrics missing without NaN or rank inflation", () => {
    const baseNull = computeInstitutionGrades({
      acceptance_rate: null,
      sat_75th_total: null,
      act_75th_composite: null,
      retention_rate: null,
      avg_net_price_usd: null,
      out_of_state_tuition_usd: null,
      duolingo_accepted: false,
      english_waiver_available: false,
      intl_scholarships_available: false,
      accepts_enem: false,
    });

    expect(Number.isFinite(baseNull.numeric_score)).toBe(true);
    expect(baseNull.numeric_score).toBeGreaterThanOrEqual(55);
    expect(baseNull.numeric_score).toBeLessThan(70);
    expect(baseNull.retention_grade).toBe("C");
    expect(baseNull.academics_grade).toBe("C");
    expect(baseNull.value_grade).toBe("C");
    expect(["C-", "C", "C+"]).toContain(baseNull.overall_grade);

    // Even with all 4 Brazil-friendly flags enabled, an unreported IPEDS school
    // must stay in the neutral C band instead of inflating to B+ / A+.
    const friendlyNull = computeInstitutionGrades({
      acceptance_rate: null,
      sat_75th_total: null,
      act_75th_composite: null,
      retention_rate: null,
      avg_net_price_usd: null,
      out_of_state_tuition_usd: null,
      duolingo_accepted: true,
      english_waiver_available: true,
      intl_scholarships_available: true,
      accepts_enem: true,
    });

    expect(friendlyNull.intl_friendliness_grade).toBe("A+");
    expect(friendlyNull.numeric_score).toBeLessThan(70);
    expect(["C-", "C", "C+"]).toContain(friendlyNull.overall_grade);
  });

  test("scores selective high-retention institutions strongly on academics and retention", () => {
    const elite = computeInstitutionGrades({
      acceptance_rate: 8,
      sat_75th_total: 1560,
      act_75th_composite: 35,
      retention_rate: 98,
      avg_net_price_usd: 38000,
      out_of_state_tuition_usd: 62000,
      duolingo_accepted: true,
      english_waiver_available: false,
      intl_scholarships_available: true,
      accepts_enem: false,
    });

    expect(["A+", "A"]).toContain(elite.academics_grade);
    expect(["A+", "A"]).toContain(elite.retention_grade);
    expect(["A+", "A", "A-", "B+"]).toContain(elite.overall_grade);
    expect(elite.numeric_score).toBeGreaterThanOrEqual(79);
  });

  test("rewards affordable tuition and Brazil-friendly admissions policies", () => {
    const affordableFriendly = computeInstitutionGrades({
      acceptance_rate: 72,
      sat_75th_total: null,
      act_75th_composite: null,
      retention_rate: 76,
      avg_net_price_usd: 9500,
      out_of_state_tuition_usd: 11000,
      duolingo_accepted: true,
      english_waiver_available: true,
      intl_scholarships_available: true,
      accepts_enem: true,
    });

    const expensiveUnfriendly = computeInstitutionGrades({
      acceptance_rate: 72,
      sat_75th_total: null,
      act_75th_composite: null,
      retention_rate: 76,
      avg_net_price_usd: 58000,
      out_of_state_tuition_usd: 64000,
      duolingo_accepted: false,
      english_waiver_available: false,
      intl_scholarships_available: false,
      accepts_enem: false,
    });

    expect(["A+", "A", "A-"]).toContain(affordableFriendly.value_grade);
    expect(["A+", "A"]).toContain(affordableFriendly.intl_friendliness_grade);
    expect(affordableFriendly.numeric_score).toBeGreaterThan(expensiveUnfriendly.numeric_score);
  });

  test("seed-sample-guides produces curated presets (including Akron) and pt-BR defaults with null partner_affiliate_url", () => {
    expect(Object.keys(TOP_10_BRAZIL_GUIDE_PRESETS).length).toBeGreaterThanOrEqual(11);
    expect(TOP_10_BRAZIL_GUIDE_PRESETS[200800]).toBeDefined();

    const ufGuide = buildBrazilGuideSeed({
      unitid: 134130,
      inst_name: "University of Florida",
      inst_control: 1,
      state_abbr: "FL",
    });
    expect(ufGuide.partner_affiliate_url).toBeNull();
    expect(ufGuide.scholarship_notes_pt).toBeTruthy();
    expect(ufGuide.curator_notes_pt).toContain("Flórida");

    const fallbackGuide = buildBrazilGuideSeed({
      unitid: 999999,
      inst_name: "Example State University",
      inst_control: 1,
      state_abbr: "TX",
    });
    expect(fallbackGuide.partner_affiliate_url).toBeNull();
    expect(fallbackGuide.curator_notes_pt).toContain("Example State University");
    expect(fallbackGuide.scholarship_notes_pt).toBeTruthy();
  });
});
