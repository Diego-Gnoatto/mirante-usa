import { scoreToLetterGrade } from "./grading";

export interface TwoTierGradingInput {
  unitid: number;
  inst_control: number;
  is_community_college?: boolean;
  // Tier 1: Public U.S. Academic & Outcome Metrics (Federal + OpenAlex ONLY)
  acceptance_rate: number | null;
  sat_75th_total: number | null;
  act_75th_composite: number | null;
  student_faculty_ratio: number | null;
  retention_rate: number | null;
  graduation_rate_150: number | null;
  median_earnings_10yr_usd: number | null;
  out_of_state_tuition_usd: number | null;
  openalex_works_count?: number | null;
  openalex_cited_by_count?: number | null;
  carnegie_tier?: string | null;

  // Tier 2: Mirante Brazil Access Index (Affordability + Local COL + CDS H6 + Low Friction + Mobility + STEM OPT)
  room_and_board_usd?: number | null;
  estimated_annual_living_usd?: number | null;
  bea_rpp_index?: number | null;
  cds_verification_status?: "cds_verified" | "official_site_verified" | "federal_estimate" | null;
  cds_avg_intl_aid_award_usd?: number | null;
  cds_pct_intl_ug_awarded?: number | null;
  cds_need_blind_intl?: boolean | null;
  cds_meets_full_need_intl?: boolean | null;
  cds_merit_aid_available_intl?: boolean | null;
  intl_scholarships_available?: boolean | null;
  duolingo_accepted?: boolean | null;
  duolingo_min_score?: number | null;
  min_toefl_ibt?: number | null;
  english_waiver_available?: boolean | null;
  test_policy?: string | null;
  accepts_enem?: boolean | null;
  brasa_chapter_active?: boolean | null;
  is_top5_in_state?: boolean | null;
  state_brazil_share_pct?: number | null;
  stem_awards_share_pct?: number | null;
  stem_majors_count?: number | null;
  curator_verified?: boolean | null;

  // Commercial / Partnership status — MUST NEVER AFFECT ANY SCORE (Strict Editorial Firewall!)
  is_verified_partner?: boolean | null;
  partner_tier?: string | null;
}

export interface TwoTierGradingResult {
  us_objective_score: number;
  us_objective_grade: string;
  br_access_score: number;
  br_access_grade: string;
  br_data_confidence: "high" | "medium" | "baseline";
  effective_f1_net_annual_usd: number | null;
  tier_breakdown: {
    editorial_firewall_partner_bonus: 0;
    tier1_us_objective: {
      academics_faculty: number;
      outcomes_roi: number;
      retention_completion: number;
      research_impact: number;
      is_2yr_reweighted: boolean;
    };
    tier2_brazil_access: {
      true_f1_affordability: number;
      admissions_low_friction: number;
      brazil_community_mobility: number;
      stem_opt_career_viability: number;
      data_transparency_support: number;
      aid_source_used: "cds_verified" | "official_site_verified" | "conservative_baseline";
    };
  };
}

function clamp(val: number, min = 0, max = 100): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

function linearScale(val: number, low: number, high: number): number {
  if (high === low) return 50;
  return clamp(((val - low) / (high - low)) * 100, 0, 100);
}

/**
 * Computes the Two-Tier MiranteUSA v3 Rating:
 * - Tier 1 (`us_objective_score`): 100% public U.S. federal + OpenAlex metrics.
 * - Tier 2 (`br_access_score`): Brazilian F-1 total cost (incl. HUD/BEA local COL & verified CDS H6 aid),
 *   low-friction admissions accessibility, Brazilian/BRASA mobility, STEM OPT viability, and transparency.
 * - STRICT EDITORIAL FIREWALL: `is_verified_partner` and `partner_tier` are intentionally ignored (0.00 delta).
 */
export function computeTwoTierGrades(
  input: TwoTierGradingInput
): TwoTierGradingResult {
  // =========================================================================
  // TIER 1: Public U.S. Academic & Outcome Score
  // Weights: Academics/Faculty 30%, Outcomes/ROI 30%, Retention/Completion 20%, Research 20%
  // (For 2-year / Community Colleges, Research 20% is redistributed proportionally across the 3 pillars)
  // =========================================================================
  const acadParts: number[] = [];
  if (typeof input.sat_75th_total === "number" && input.sat_75th_total > 0) {
    acadParts.push(linearScale(input.sat_75th_total, 980, 1560));
  } else if (
    typeof input.act_75th_composite === "number" &&
    input.act_75th_composite > 0
  ) {
    acadParts.push(linearScale(input.act_75th_composite, 18, 35));
  }
  if (
    typeof input.student_faculty_ratio === "number" &&
    input.student_faculty_ratio > 0
  ) {
    // Lower ratio (e.g. 6:1) -> 100, higher ratio (28:1) -> 35
    acadParts.push(clamp(100 - linearScale(input.student_faculty_ratio, 6, 30) * 0.65, 35, 100));
  }
  if (typeof input.acceptance_rate === "number" && input.acceptance_rate > 0) {
    acadParts.push(clamp(100 - linearScale(input.acceptance_rate, 5, 95) * 0.55, 45, 100));
  }
  const academicsFaculty =
    acadParts.length > 0
      ? acadParts.reduce((a, b) => a + b, 0) / acadParts.length
      : 68;

  const outcomeParts: number[] = [];
  if (
    typeof input.median_earnings_10yr_usd === "number" &&
    input.median_earnings_10yr_usd > 0
  ) {
    outcomeParts.push(linearScale(input.median_earnings_10yr_usd, 36000, 110000));
    if (
      typeof input.out_of_state_tuition_usd === "number" &&
      input.out_of_state_tuition_usd > 0
    ) {
      const earningsToTuitionRatio =
        input.median_earnings_10yr_usd / input.out_of_state_tuition_usd;
      outcomeParts.push(linearScale(earningsToTuitionRatio, 0.85, 3.2));
    }
  }
  const outcomesRoi =
    outcomeParts.length > 0
      ? outcomeParts.reduce((a, b) => a + b, 0) / outcomeParts.length
      : 66;

  const retParts: number[] = [];
  if (typeof input.retention_rate === "number" && input.retention_rate > 0) {
    retParts.push(linearScale(input.retention_rate, 58, 98));
  }
  if (
    typeof input.graduation_rate_150 === "number" &&
    input.graduation_rate_150 > 0
  ) {
    retParts.push(linearScale(input.graduation_rate_150, 35, 95));
  }
  const retentionCompletion =
    retParts.length > 0
      ? retParts.reduce((a, b) => a + b, 0) / retParts.length
      : 65;

  const isTwoYear =
    Boolean(input.is_community_college) ||
    (input.carnegie_tier ?? "").toLowerCase().includes("associate");

  let researchImpact = 55;
  if (!isTwoYear) {
    const works = input.openalex_works_count ?? 0;
    const citations = input.openalex_cited_by_count ?? 0;
    const tierStr = (input.carnegie_tier ?? "").toUpperCase();
    if (works > 0 || citations > 0) {
      const logWorks = Math.log10(Math.max(1, works));
      const logCit = Math.log10(Math.max(1, citations));
      researchImpact = clamp(
        linearScale(logWorks, 2.2, 5.4) * 0.5 + linearScale(logCit, 3.0, 6.8) * 0.5,
        40,
        100
      );
    } else if (tierStr.includes("R1")) {
      researchImpact = 90;
    } else if (tierStr.includes("R2")) {
      researchImpact = 76;
    } else {
      researchImpact = 58;
    }
  }

  const usScoreRaw = isTwoYear
    ? academicsFaculty * 0.375 + outcomesRoi * 0.375 + retentionCompletion * 0.25
    : academicsFaculty * 0.3 +
      outcomesRoi * 0.3 +
      retentionCompletion * 0.2 +
      researchImpact * 0.2;

  const usObjectiveScore = round2(clamp(usScoreRaw, 40, 99.5));
  const usObjectiveGrade = scoreToLetterGrade(usObjectiveScore);

  // =========================================================================
  // TIER 2: Mirante Brazil Access Index
  // Weights:
  // - True F-1 Total Cost + Local COL + Verified CDS H6 Aid: 30%
  // - Admissions Accessibility & Low Friction for Brazilians: 25%
  // - Brazilian & International Mobility / BRASA Community: 15%
  // - Career & STEM OPT / Co-op Viability: 15%
  // - International Data Transparency & Support: 15%
  // =========================================================================
  const tuition = input.out_of_state_tuition_usd;
  const livingCost =
    typeof input.estimated_annual_living_usd === "number" &&
    input.estimated_annual_living_usd > 0
      ? input.estimated_annual_living_usd
      : typeof input.room_and_board_usd === "number" && input.room_and_board_usd > 0
        ? input.room_and_board_usd + 2400
        : 15000;

  let expectedIntlAid = 0;
  let aidSourceUsed:
    | "cds_verified"
    | "official_site_verified"
    | "conservative_baseline" = "conservative_baseline";

  if (
    input.cds_verification_status === "cds_verified" ||
    input.cds_verification_status === "official_site_verified"
  ) {
    aidSourceUsed = input.cds_verification_status;
    const avgAward = input.cds_avg_intl_aid_award_usd ?? 0;
    const pctAwarded =
      typeof input.cds_pct_intl_ug_awarded === "number"
        ? clamp(input.cds_pct_intl_ug_awarded, 0, 100) / 100
        : input.cds_merit_aid_available_intl
          ? 0.35
          : 0;
    // Expected probability-weighted international award so rare lottery aid doesn't mask sticker price,
    // while broad merit scholarships (e.g. Akron 65% awarded, ASU 55%, USF 45%) or need-blind full-need schools shine!
    expectedIntlAid = Math.round(avgAward * Math.min(1, pctAwarded * 1.15));
  } else if (input.intl_scholarships_available) {
    expectedIntlAid = input.inst_control === 2 ? 4000 : 2000;
  }

  const effectiveNetUsd =
    typeof tuition === "number" && tuition > 0
      ? Math.max(6000, tuition + livingCost - expectedIntlAid)
      : null;

  let affordabilityScore = 68;
  if (effectiveNetUsd !== null) {
    // $20k/yr total F-1 COA -> ~98 pts; $45k/yr -> ~70 pts; $80k+/yr -> ~32 pts
    affordabilityScore = clamp(
      100 - linearScale(effectiveNetUsd, 19000, 82000) * 0.68,
      30,
      99
    );
  }
  if (typeof input.bea_rpp_index === "number" && input.bea_rpp_index > 0) {
    // Reward low-cost-of-living college cities (e.g. Akron OH RPP ~89-91 vs NYC/SF ~125+)
    const rppBonus = clamp((102 - input.bea_rpp_index) * 0.35, -6, 6);
    affordabilityScore = clamp(affordabilityScore + rppBonus, 30, 99);
  }

  // Pillar 2: Admissions Accessibility & Low Friction for Brazilians (25%)
  let frictionScore = 52;
  if (typeof input.acceptance_rate === "number") {
    if (input.acceptance_rate >= 55 && input.acceptance_rate <= 92) {
      frictionScore += 20; // Accessible sweet-spot for well-prepared Brazilian students
    } else if (input.acceptance_rate >= 30 && input.acceptance_rate < 55) {
      frictionScore += 14;
    } else if (input.acceptance_rate > 92) {
      frictionScore += 16;
    } else {
      frictionScore += 5; // Hyper-selective lottery (<30%) has high admission friction
    }
  }
  if (input.duolingo_accepted) {
    frictionScore += 14;
    if (
      typeof input.duolingo_min_score === "number" &&
      input.duolingo_min_score <= 110
    ) {
      frictionScore += 4;
    }
  }
  const policy = (input.test_policy ?? "").toLowerCase();
  if (
    policy.includes("optional") ||
    policy.includes("free") ||
    policy.includes("blind") ||
    policy === ""
  ) {
    frictionScore += 6;
  }
  if (input.english_waiver_available) frictionScore += 3;
  if (input.accepts_enem) frictionScore += 4;
  frictionScore = clamp(frictionScore, 35, 98);

  // Pillar 3: Brazilian & International Mobility / BRASA Community (15%)
  let mobilityScore = 58;
  if (input.brasa_chapter_active) mobilityScore += 18;
  if (input.is_top5_in_state) mobilityScore += 10;
  if (
    typeof input.state_brazil_share_pct === "number" &&
    input.state_brazil_share_pct >= 1.5
  ) {
    mobilityScore += Math.min(12, input.state_brazil_share_pct * 2.2);
  }
  mobilityScore = clamp(mobilityScore, 45, 98);

  // Pillar 4: Career & STEM OPT / Co-op Viability (15%)
  let stemCareerScore = 62;
  if (
    typeof input.stem_awards_share_pct === "number" &&
    input.stem_awards_share_pct > 0
  ) {
    stemCareerScore = clamp(52 + linearScale(input.stem_awards_share_pct, 8, 60) * 0.45, 50, 98);
  } else if (
    typeof input.stem_majors_count === "number" &&
    input.stem_majors_count > 0
  ) {
    stemCareerScore = clamp(55 + Math.min(38, input.stem_majors_count * 5.5), 55, 95);
  }

  // Pillar 5: Data Transparency & International Support (15%)
  let transparencyScore = 58;
  if (aidSourceUsed === "cds_verified") transparencyScore += 22;
  else if (aidSourceUsed === "official_site_verified") transparencyScore += 18;
  if (typeof input.estimated_annual_living_usd === "number") transparencyScore += 10;
  if (input.curator_verified) transparencyScore += 6;
  if (typeof input.min_toefl_ibt === "number" || input.duolingo_accepted) {
    transparencyScore += 6;
  }
  transparencyScore = clamp(transparencyScore, 45, 98);

  const brAccessRaw =
    affordabilityScore * 0.3 +
    frictionScore * 0.25 +
    mobilityScore * 0.15 +
    stemCareerScore * 0.15 +
    transparencyScore * 0.15;

  const brAccessScore = round2(clamp(brAccessRaw, 42, 99.5));
  const brAccessGrade = scoreToLetterGrade(brAccessScore);

  const brDataConfidence: "high" | "medium" | "baseline" =
    aidSourceUsed !== "conservative_baseline" &&
    typeof input.estimated_annual_living_usd === "number"
      ? "high"
      : typeof input.estimated_annual_living_usd === "number"
        ? "medium"
        : "baseline";

  return {
    us_objective_score: usObjectiveScore,
    us_objective_grade: usObjectiveGrade,
    br_access_score: brAccessScore,
    br_access_grade: brAccessGrade,
    br_data_confidence: brDataConfidence,
    effective_f1_net_annual_usd: effectiveNetUsd,
    tier_breakdown: {
      editorial_firewall_partner_bonus: 0,
      tier1_us_objective: {
        academics_faculty: round2(academicsFaculty),
        outcomes_roi: round2(outcomesRoi),
        retention_completion: round2(retentionCompletion),
        research_impact: round2(researchImpact),
        is_2yr_reweighted: isTwoYear,
      },
      tier2_brazil_access: {
        true_f1_affordability: round2(affordabilityScore),
        admissions_low_friction: round2(frictionScore),
        brazil_community_mobility: round2(mobilityScore),
        stem_opt_career_viability: round2(stemCareerScore),
        data_transparency_support: round2(transparencyScore),
        aid_source_used: aidSourceUsed,
      },
    },
  };
}
