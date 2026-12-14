import { scoreToLetterGrade } from "./grading";

export interface GradeV2Input {
  acceptance_rate: number | null;
  sat_75th_total: number | null;
  act_75th_composite: number | null;
  retention_rate: number | null;
  graduation_rate_6yr: number | null;
  median_earnings_10yr_usd: number | null;
  avg_net_price_usd: number | null;
  out_of_state_tuition_usd: number | null;
  carnegie_tier: string | null;
  openalex_h_index: number | null;
  openalex_cited_by_count: number | null;
  intl_student_share: number | null;
  duolingo_accepted: boolean;
  english_waiver_available: boolean;
  intl_scholarships_available: boolean;
  accepts_enem: boolean;
  no_application_fee?: boolean;
  test_optional?: boolean;
  offers_pathway_program?: boolean;
}

export interface PillarBreakdown {
  key: "academics" | "roi_value" | "research" | "retention" | "intl_support";
  label: string;
  score: number | null;
  grade: string;
  weight: number;
  effective_weight: number;
  sources: string[];
  summary_pt: string;
}

export interface GradeV2Breakdown {
  version: "v2.0";
  pillars: PillarBreakdown[];
  roi_multiple: number | null;
  data_completeness_pct: number;
}

export interface ComputedGradesV2 {
  overall_grade_v2: string;
  academics_grade_v2: string;
  roi_value_grade_v2: string;
  research_grade_v2: string;
  intl_support_grade_v2: string;
  retention_grade_v2: string;
  numeric_score_v2: number;
  data_completeness_pct: number;
  score_breakdown: GradeV2Breakdown;
}

interface WeightedPart {
  score: number | null;
  weight: number;
}

const NEUTRAL_SCORE = 62;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function roundTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

function normalizeWeighted(parts: WeightedPart[], fallback: number): number {
  let sum = 0;
  let totalWeight = 0;
  for (const p of parts) {
    if (p.score !== null && Number.isFinite(p.score) && p.weight > 0) {
      sum += p.score * p.weight;
      totalWeight += p.weight;
    }
  }
  if (totalWeight <= 0) return fallback;
  return clamp(sum / totalWeight, 0, 100);
}

function scoreAcceptance(rate: number | null): number | null {
  if (rate === null || !Number.isFinite(rate)) return null;
  const bounded = clamp(rate, 1, 100);
  return clamp(100 - ((bounded - 5) / 95) * 58, 42, 100);
}

function scoreSat(sat75th: number | null): number | null {
  if (sat75th === null || !Number.isFinite(sat75th) || sat75th <= 0) return null;
  const bounded = clamp(sat75th, 850, 1600);
  return clamp(((bounded - 850) / 750) * 62 + 38, 38, 100);
}

function scoreAct(act75th: number | null): number | null {
  if (act75th === null || !Number.isFinite(act75th) || act75th <= 0) return null;
  const bounded = clamp(act75th, 14, 36);
  return clamp(((bounded - 14) / 22) * 62 + 38, 38, 100);
}

function scoreCarnegieTier(tier: string | null): number | null {
  if (!tier) return null;
  if (tier.startsWith("R1")) return 95;
  if (tier.startsWith("R2")) return 85;
  if (tier.includes("Doutoral")) return 78;
  if (tier.includes("Negócios")) return 84;
  if (tier.includes("Mestrado")) return 75;
  if (tier.includes("Bacharelado")) return 78;
  if (tier.includes("Associate")) return 66;
  return 72;
}

function scoreAffordability(costUsd: number | null): number | null {
  if (costUsd === null || !Number.isFinite(costUsd) || costUsd <= 0) return null;
  // $6,000 -> 97, $65,000 -> 38
  return clamp(97 - ((costUsd - 6000) / 59000) * 59, 36, 98);
}

function scoreRoiMultiple(
  earnings10yr: number | null,
  annualCostUsd: number | null
): { score: number | null; multiple: number | null } {
  if (
    earnings10yr === null ||
    !Number.isFinite(earnings10yr) ||
    earnings10yr <= 0 ||
    annualCostUsd === null ||
    !Number.isFinite(annualCostUsd) ||
    annualCostUsd <= 0
  ) {
    return { score: null, multiple: null };
  }
  // Ratio of 10-yr median salary vs 1-yr out-of-state cost:
  // ~1.0x -> 48, ~2.0x -> 75, >= 3.2x -> 98
  const multiple = roundTwo(earnings10yr / annualCostUsd);
  const score = clamp(48 + ((multiple - 1.0) / 2.2) * 50, 42, 99);
  return { score, multiple };
}

function scoreResearch(
  hIndex: number | null,
  citedBy: number | null,
  carnegieTier: string | null
): number | null {
  // Teaching/community colleges are evaluated on academics, ROI, retention, and intl access
  // rather than being penalized for not having doctoral research labs.
  if (carnegieTier && carnegieTier.startsWith("Associate")) {
    return null;
  }
  const hScore =
    hIndex !== null && Number.isFinite(hIndex) && hIndex > 0
      ? clamp(35 + (Math.min(hIndex, 1300) / 1300) * 65, 40, 100)
      : null;
  const citScore =
    citedBy !== null && Number.isFinite(citedBy) && citedBy > 0
      ? clamp(35 + ((Math.log10(citedBy) - 3) / 4.5) * 65, 40, 100)
      : null;

  if (hScore === null && citScore === null) return null;
  return normalizeWeighted(
    [
      { score: hScore, weight: 0.6 },
      { score: citScore, weight: 0.4 },
    ],
    NEUTRAL_SCORE
  );
}

/**
 * Computes transparent Rating v2 grades combining NCES federal metrics,
 * College Scorecard 6-yr completion & 10-yr earnings ROI, Carnegie classification,
 * OpenAlex scholarly impact, and verified Brazilian admissions support.
 */
export function computeInstitutionGradesV2(input: GradeV2Input): ComputedGradesV2 {
  // Track data completeness across 10 core federal/open indicators
  const indicatorChecks = [
    input.acceptance_rate !== null,
    input.sat_75th_total !== null || input.act_75th_composite !== null,
    input.retention_rate !== null,
    input.graduation_rate_6yr !== null,
    input.out_of_state_tuition_usd !== null,
    input.median_earnings_10yr_usd !== null,
    input.carnegie_tier !== null,
    input.openalex_h_index !== null,
    input.intl_student_share !== null,
    input.duolingo_accepted || input.intl_scholarships_available || input.english_waiver_available,
  ];
  const presentCount = indicatorChecks.filter(Boolean).length;
  const dataCompletenessPct = roundTwo((presentCount / indicatorChecks.length) * 100);

  // 1. Academics Pillar (25%)
  const academicsScore = normalizeWeighted(
    [
      { score: scoreAcceptance(input.acceptance_rate), weight: 0.35 },
      { score: scoreSat(input.sat_75th_total), weight: 0.2 },
      { score: scoreAct(input.act_75th_composite), weight: 0.15 },
      { score: input.graduation_rate_6yr !== null ? clamp(input.graduation_rate_6yr, 25, 100) : null, weight: 0.18 },
      { score: scoreCarnegieTier(input.carnegie_tier), weight: 0.12 },
    ],
    NEUTRAL_SCORE
  );

  // 2. ROI & Cost-Benefit Pillar (25%) — F-1 international sticker/tuition only (never domestic Pell)
  const effectiveCost = input.out_of_state_tuition_usd;
  const { score: roiMultipleScore, multiple: roiMultiple } = scoreRoiMultiple(
    input.median_earnings_10yr_usd,
    effectiveCost
  );
  const earningsAbsoluteScore =
    input.median_earnings_10yr_usd !== null && input.median_earnings_10yr_usd > 0
      ? clamp(42 + ((input.median_earnings_10yr_usd - 38000) / 72000) * 58, 40, 100)
      : null;

  const baseValueScore = normalizeWeighted(
    [
      { score: roiMultipleScore, weight: 0.45 },
      { score: scoreAffordability(effectiveCost), weight: 0.35 },
      { score: earningsAbsoluteScore, weight: 0.2 },
    ],
    NEUTRAL_SCORE
  );
  const roiValueScore = clamp(
    baseValueScore + (input.intl_scholarships_available ? 4 : 0),
    0,
    100
  );

  // 3. Research & Academic Ecosystem Pillar (15% — omitted & reweighted gracefully for Associate colleges)
  const researchScore = scoreResearch(
    input.openalex_h_index,
    input.openalex_cited_by_count,
    input.carnegie_tier
  );

  // 4. Retention & Completion Pillar (15%)
  const retentionScore = normalizeWeighted(
    [
      {
        score:
          input.retention_rate !== null && Number.isFinite(input.retention_rate)
            ? clamp(input.retention_rate, 25, 100)
            : null,
        weight: 0.55,
      },
      {
        score:
          input.graduation_rate_6yr !== null && Number.isFinite(input.graduation_rate_6yr)
            ? clamp(input.graduation_rate_6yr, 25, 100)
            : null,
        weight: 0.45,
      },
    ],
    NEUTRAL_SCORE
  );

  // 5. International Openness & Support Pillar (20%)
  // Real federal international student share (0%..15%+ -> 48..92) + Brazilian access rules
  const intlShareScore =
    input.intl_student_share !== null && Number.isFinite(input.intl_student_share)
      ? clamp(48 + (Math.min(input.intl_student_share, 15) / 15) * 44, 48, 94)
      : null;

  const brazilPolicyScore = clamp(
    45 +
      (input.duolingo_accepted ? 14 : 0) +
      (input.english_waiver_available ? 11 : 0) +
      (input.intl_scholarships_available ? 12 : 0) +
      (input.accepts_enem ? 6 : 0) +
      (input.offers_pathway_program ? 6 : 0) +
      (input.no_application_fee ? 4 : 0) +
      (input.test_optional ? 2 : 0),
    0,
    100
  );

  const intlSupportScore = normalizeWeighted(
    [
      { score: intlShareScore, weight: 0.45 },
      { score: brazilPolicyScore, weight: 0.55 },
    ],
    brazilPolicyScore
  );

  // Compute effective weights across active pillars
  const rawPillars: Array<{
    key: PillarBreakdown["key"];
    label: string;
    score: number | null;
    baseWeight: number;
    sources: string[];
    summary_pt: string;
  }> = [
    {
      key: "academics",
      label: "Acadêmico & Seletividade",
      score: academicsScore,
      baseWeight: 0.25,
      sources: ["NCES Federal", "College Scorecard", "Carnegie"],
      summary_pt: "Taxa de aceitação, SAT/ACT 75º percentil, conclusão em 6 anos e perfil Carnegie.",
    },
    {
      key: "roi_value",
      label: "ROI Real & Custo",
      score: roiValueScore,
      baseWeight: 0.25,
      sources: ["College Scorecard", "NCES Federal"],
      summary_pt:
        roiMultiple !== null
          ? `Retorno mediano em 10 anos de ${roiMultiple.toFixed(1)}x sobre o custo anual estimado.`
          : "Equilíbrio entre anuidade out-of-state, bolsas e retorno profissional.",
    },
    {
      key: "research",
      label: "Pesquisa & Impacto",
      score: researchScore,
      baseWeight: researchScore !== null ? 0.15 : 0,
      sources: ["OpenAlex", "Carnegie"],
      summary_pt:
        researchScore !== null
          ? "Volume de citações científicas e h-index institucional verificados via OpenAlex."
          : "Foco em ensino prático e transferência (peso redistribuído aos demais pilares).",
    },
    {
      key: "retention",
      label: "Retenção & Conclusão",
      score: retentionScore,
      baseWeight: 0.15,
      sources: ["NCES Federal", "College Scorecard"],
      summary_pt: "Permanência do 1º para o 2º ano e taxa real de formatura em até 6 anos.",
    },
    {
      key: "intl_support",
      label: "Abertura Internacional",
      score: intlSupportScore,
      baseWeight: 0.2,
      sources: ["College Scorecard", "Curadoria Brasil"],
      summary_pt:
        "Percentual real de alunos internacionais, bolsas F-1, Duolingo, pathway/ESL e ENEM.",
    },
  ];

  const activeWeightSum = rawPillars.reduce((acc, p) => acc + p.baseWeight, 0) || 1;
  const pillars: PillarBreakdown[] = rawPillars.map((p) => {
    const effectiveWeight = roundTwo(p.baseWeight / activeWeightSum);
    const roundedScore = p.score !== null ? roundTwo(p.score) : null;
    return {
      key: p.key,
      label: p.label,
      score: roundedScore,
      grade: roundedScore !== null ? scoreToLetterGrade(roundedScore) : "NA",
      weight: p.baseWeight,
      effective_weight: effectiveWeight,
      sources: p.sources,
      summary_pt: p.summary_pt,
    };
  });

  const numericScoreV2 = roundTwo(
    pillars.reduce(
      (sum, p) => sum + (p.score !== null ? p.score * p.effective_weight : 0),
      0
    )
  );

  const displayResearchGrade =
    researchScore !== null ? scoreToLetterGrade(researchScore) : "NA";

  return {
    overall_grade_v2: scoreToLetterGrade(numericScoreV2),
    academics_grade_v2: scoreToLetterGrade(academicsScore),
    roi_value_grade_v2: scoreToLetterGrade(roiValueScore),
    research_grade_v2: displayResearchGrade,
    intl_support_grade_v2: scoreToLetterGrade(intlSupportScore),
    retention_grade_v2: scoreToLetterGrade(retentionScore),
    numeric_score_v2: numericScoreV2,
    data_completeness_pct: dataCompletenessPct,
    score_breakdown: {
      version: "v2.0",
      pillars,
      roi_multiple: roiMultiple,
      data_completeness_pct: dataCompletenessPct,
    },
  };
}
