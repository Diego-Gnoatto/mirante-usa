export interface GradeInput {
  acceptance_rate: number | null;
  sat_75th_total: number | null;
  act_75th_composite: number | null;
  retention_rate: number | null;
  avg_net_price_usd: number | null;
  out_of_state_tuition_usd: number | null;
  duolingo_accepted: boolean;
  english_waiver_available: boolean;
  intl_scholarships_available: boolean;
  accepts_enem: boolean;
}

export interface ComputedGrades {
  overall_grade: string;
  academics_grade: string;
  value_grade: string;
  intl_friendliness_grade: string;
  retention_grade: string;
  numeric_score: number;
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

function normalizeWeighted(parts: WeightedPart[], fallback = NEUTRAL_SCORE): number {
  let weightedSum = 0;
  let totalWeight = 0;

  for (const part of parts) {
    if (part.score !== null && Number.isFinite(part.score) && part.weight > 0) {
      weightedSum += part.score * part.weight;
      totalWeight += part.weight;
    }
  }

  if (totalWeight <= 0) {
    return fallback;
  }

  return clamp(weightedSum / totalWeight, 0, 100);
}

/**
 * Maps a numeric 0–100 score to Niche-style A+ through D- letter grades.
 */
export function scoreToLetterGrade(score: number): string {
  if (!Number.isFinite(score)) {
    return "C";
  }

  if (score >= 93) return "A+";
  if (score >= 88) return "A";
  if (score >= 84) return "A-";
  if (score >= 80) return "B+";
  if (score >= 75) return "B";
  if (score >= 70) return "B-";
  if (score >= 65) return "C+";
  if (score >= 60) return "C";
  if (score >= 55) return "C-";
  if (score >= 50) return "D+";
  if (score >= 45) return "D";
  return "D-";
}

function scoreAcceptanceRate(acceptanceRate: number | null): number | null {
  if (acceptanceRate === null || !Number.isFinite(acceptanceRate)) {
    return null;
  }
  const bounded = clamp(acceptanceRate, 1, 100);
  // 5% acceptance -> 100, 50% -> ~71.6, 100% -> 40
  return clamp(100 - ((bounded - 5) / 95) * 60, 40, 100);
}

function scoreSat75th(sat75th: number | null): number | null {
  if (sat75th === null || !Number.isFinite(sat75th) || sat75th <= 0) {
    return null;
  }
  const bounded = clamp(sat75th, 800, 1600);
  return clamp(((bounded - 800) / 800) * 65 + 35, 35, 100);
}

function scoreAct75th(act75th: number | null): number | null {
  if (act75th === null || !Number.isFinite(act75th) || act75th <= 0) {
    return null;
  }
  const bounded = clamp(act75th, 12, 36);
  return clamp(((bounded - 12) / 24) * 65 + 35, 35, 100);
}

function scoreAnnualCostUsd(costUsd: number | null): number | null {
  if (costUsd === null || !Number.isFinite(costUsd) || costUsd < 0) {
    return null;
  }
  // $8,000 -> 96, $65,000 -> 38
  return clamp(96 - ((costUsd - 8000) / (65000 - 8000)) * 58, 35, 98);
}

/**
 * Computes Niche-style report-card grades for an institution with null-safe
 * weight re-normalization across optional IPEDS metrics.
 */
export function computeInstitutionGrades(input: GradeInput): ComputedGrades {
  const acceptanceScore = scoreAcceptanceRate(input.acceptance_rate);
  const satScore = scoreSat75th(input.sat_75th_total);
  const actScore = scoreAct75th(input.act_75th_composite);
  const hasAcademicsData =
    acceptanceScore !== null || satScore !== null || actScore !== null;

  const academicsScore = normalizeWeighted(
    [
      { score: acceptanceScore, weight: 0.45 },
      { score: satScore, weight: 0.3 },
      { score: actScore, weight: 0.25 },
    ],
    NEUTRAL_SCORE
  );

  const netPriceScore = scoreAnnualCostUsd(input.avg_net_price_usd);
  const tuitionScore = scoreAnnualCostUsd(input.out_of_state_tuition_usd);
  const hasValueData = netPriceScore !== null || tuitionScore !== null;

  let valueScore: number;
  if (!hasValueData) {
    valueScore = input.intl_scholarships_available ? 70 : NEUTRAL_SCORE;
  } else {
    const baseCostScore = normalizeWeighted(
      [
        { score: netPriceScore, weight: 0.65 },
        { score: tuitionScore, weight: 0.35 },
      ],
      NEUTRAL_SCORE
    );
    valueScore = clamp(
      baseCostScore + (input.intl_scholarships_available ? 6 : 0),
      0,
      100
    );
  }

  const hasRetentionData =
    input.retention_rate !== null && Number.isFinite(input.retention_rate);
  const retentionScore = hasRetentionData
    ? clamp(input.retention_rate as number, 0, 100)
    : NEUTRAL_SCORE;

  const intlFriendlinessScore = clamp(
    50 +
      (input.duolingo_accepted ? 16 : 0) +
      (input.english_waiver_available ? 14 : 0) +
      (input.intl_scholarships_available ? 12 : 0) +
      (input.accepts_enem ? 8 : 0),
    0,
    100
  );

  const ipedsPillarCount =
    (hasAcademicsData ? 1 : 0) +
    (hasValueData ? 1 : 0) +
    (hasRetentionData ? 1 : 0);

  // When fewer than 2 IPEDS pillars have reported data (e.g. all IPEDS fields null),
  // keep missing IPEDS pillars at NEUTRAL_SCORE instead of collapsing overall_grade
  // onto intl_friendliness_grade alone, preventing unreported schools from ranking B+/A+.
  const useNeutralMissingPillars = ipedsPillarCount < 2;

  const numericScore = roundTwo(
    normalizeWeighted(
      [
        {
          score: hasAcademicsData
            ? academicsScore
            : useNeutralMissingPillars
              ? NEUTRAL_SCORE
              : null,
          weight: 0.35,
        },
        {
          score: hasValueData
            ? valueScore
            : useNeutralMissingPillars
              ? NEUTRAL_SCORE
              : null,
          weight: 0.25,
        },
        { score: intlFriendlinessScore, weight: 0.2 },
        {
          score: hasRetentionData
            ? retentionScore
            : useNeutralMissingPillars
              ? NEUTRAL_SCORE
              : null,
          weight: 0.2,
        },
      ],
      NEUTRAL_SCORE
    )
  );

  return {
    overall_grade: scoreToLetterGrade(numericScore),
    academics_grade: scoreToLetterGrade(academicsScore),
    value_grade: scoreToLetterGrade(valueScore),
    intl_friendliness_grade: scoreToLetterGrade(intlFriendlinessScore),
    retention_grade: scoreToLetterGrade(retentionScore),
    numeric_score: numericScore,
  };
}
