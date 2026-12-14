import { describe, expect, test } from "bun:test";
import { computeTwoTierGrades, type TwoTierGradingInput } from "../src/lib/grading-v3";

const BASE_SCHOOL: TwoTierGradingInput = {
  unitid: 200800,
  inst_control: 1,
  acceptance_rate: 83.2,
  sat_75th_total: 1210,
  act_75th_composite: 25,
  student_faculty_ratio: 16,
  retention_rate: 73,
  graduation_rate_150: 54,
  median_earnings_10yr_usd: 51200,
  out_of_state_tuition_usd: 15900,
  openalex_works_count: 14500,
  openalex_cited_by_count: 310000,
  carnegie_tier: "R2",
  estimated_annual_living_usd: 11200,
  bea_rpp_index: 89.4,
  cds_verification_status: "official_site_verified",
  cds_avg_intl_aid_award_usd: 7500,
  cds_pct_intl_ug_awarded: 65,
  cds_merit_aid_available_intl: true,
  duolingo_accepted: true,
  duolingo_min_score: 95,
  test_policy: "test_optional",
  stem_awards_share_pct: 31.5,
};

describe("Two-Tier v3 Rating Engine & Strict Editorial Firewall", () => {
  test("Editorial Firewall: partner status adds 0.00 points to both Tier 1 and Tier 2", () => {
    const nonPartner = computeTwoTierGrades({
      ...BASE_SCHOOL,
      is_verified_partner: false,
      partner_tier: "none",
    });
    const platinumPartner = computeTwoTierGrades({
      ...BASE_SCHOOL,
      is_verified_partner: true,
      partner_tier: "featured_strategic",
    });

    expect(platinumPartner.us_objective_score).toBe(nonPartner.us_objective_score);
    expect(platinumPartner.us_objective_grade).toBe(nonPartner.us_objective_grade);
    expect(platinumPartner.br_access_score).toBe(nonPartner.br_access_score);
    expect(platinumPartner.br_access_grade).toBe(nonPartner.br_access_grade);
    expect(platinumPartner.tier_breakdown.editorial_firewall_partner_bonus).toBe(0);
  });

  test("Affordable accessible public university (Akron archetype) scores higher on Tier 2 Brazil Access than Tier 1", () => {
    const akron = computeTwoTierGrades(BASE_SCHOOL);
    expect(akron.br_access_score).toBeGreaterThan(akron.us_objective_score);
    expect(akron.br_access_score).toBeGreaterThanOrEqual(80);
    expect(akron.br_data_confidence).toBe("high");
  });

  test("Low cost-of-living metro (RPP 89) scores higher on Tier 2 affordability than high-cost metro (RPP 126) at equal tuition", () => {
    const lowCol = computeTwoTierGrades({
      ...BASE_SCHOOL,
      estimated_annual_living_usd: 11200,
      bea_rpp_index: 89.4,
    });
    const highCol = computeTwoTierGrades({
      ...BASE_SCHOOL,
      estimated_annual_living_usd: 22800,
      bea_rpp_index: 126.4,
    });

    expect(
      lowCol.tier_breakdown.tier2_brazil_access.true_f1_affordability
    ).toBeGreaterThan(
      highCol.tier_breakdown.tier2_brazil_access.true_f1_affordability
    );
    expect(lowCol.br_access_score).toBeGreaterThan(highCol.br_access_score);
  });

  test("Verified CDS H6 aid produces higher Tier 2 affordability and confidence than unverified baseline", () => {
    const withVerifiedCds = computeTwoTierGrades({
      ...BASE_SCHOOL,
      out_of_state_tuition_usd: 38000,
      cds_verification_status: "cds_verified",
      cds_avg_intl_aid_award_usd: 18000,
      cds_pct_intl_ug_awarded: 60,
    });
    const unverified = computeTwoTierGrades({
      ...BASE_SCHOOL,
      out_of_state_tuition_usd: 38000,
      cds_verification_status: "federal_estimate",
      cds_avg_intl_aid_award_usd: null,
      cds_pct_intl_ug_awarded: null,
      intl_scholarships_available: false,
    });

    expect(withVerifiedCds.br_data_confidence).toBe("high");
    expect(unverified.br_data_confidence).toBe("medium");
    expect(withVerifiedCds.br_access_score).toBeGreaterThan(unverified.br_access_score);
  });

  test("2-year Community College redistributes Research weight without penalty", () => {
    const cc = computeTwoTierGrades({
      ...BASE_SCHOOL,
      is_community_college: true,
      carnegie_tier: "Associate's Colleges",
      sat_75th_total: null,
      act_75th_composite: null,
      acceptance_rate: null,
      student_faculty_ratio: 14,
      retention_rate: 80,
      graduation_rate_150: 68,
      median_earnings_10yr_usd: 54000,
      openalex_works_count: 0,
      openalex_cited_by_count: 0,
      out_of_state_tuition_usd: 9200,
    });
    expect(cc.tier_breakdown.tier1_us_objective.is_2yr_reweighted).toBe(true);
    expect(Number.isFinite(cc.us_objective_score)).toBe(true);
    expect(cc.us_objective_score).toBeGreaterThan(60);
  });
});
