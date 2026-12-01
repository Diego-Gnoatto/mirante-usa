import { z } from "zod";
import { DEFAULT_USD_BRL_RATE, usdToBrl } from "./currency";
import type { IntlAidEstimatesUsd } from "./db";

export type TargetDegree = "undergrad" | "grad" | "english";
export type EnglishLevel = "beginner" | "intermediate" | "advanced" | "fluent";
export type AdmissionTier = "Safety" | "Target" | "Reach";
export type BudgetFit = "within_budget" | "stretch_budget" | "above_budget" | "unknown";
export type EnglishFit = "compatible" | "duolingo_or_waiver" | "needs_improvement";

export interface MatchQueryInput {
  target_degree: TargetDegree;
  gpa_brazil: number | null;
  english_level: EnglishLevel;
  annual_budget_brl: number;
  preferred_unitid?: number | null;
}

export interface MatchCandidate {
  unitid: number;
  slug: string;
  inst_name: string;
  city?: string;
  state_abbr: string;
  inst_control?: number;
  acceptance_rate: number | null;
  recommended_gpa_us: number | null;
  est_net_usd?: number | null;
  out_of_state_tuition_usd?: number | null;
  room_and_board_usd?: number | null;
  books_supplies_usd?: number | null;
  avg_net_price_usd?: number | null;
  intl_aid_estimates_usd?: IntlAidEstimatesUsd | null;
  duolingo_accepted: boolean;
  english_waiver_available: boolean;
  intl_scholarships_available?: boolean;
  min_toefl_ibt?: number | null;
  min_ielts?: number | null;
  duolingo_min_score?: number | null;
  overall_grade: string | null;
  numeric_score?: number | null;
}

export interface UniversityMatchResult {
  unitid: number;
  slug: string;
  inst_name: string;
  city: string;
  state_abbr: string;
  overall_grade: string | null;
  acceptance_rate: number | null;
  recommended_gpa_us: number | null;
  tier: AdmissionTier;
  admissionScore: number;
  estNetUsd: number | null;
  estNetBrl: number | null;
  budgetFit: BudgetFit;
  financialStretch: boolean;
  englishFit: EnglishFit;
  englishNote: string;
  duolingo_accepted: boolean;
  english_waiver_available: boolean;
  intl_scholarships_available: boolean;
  is_preferred: boolean;
}

export interface MatchSummary {
  totalMatches: number;
  safetyCount: number;
  targetCount: number;
  reachCount: number;
  withinBudgetCount: number;
  stretchBudgetCount: number;
  aboveBudgetCount: number;
}

export interface MatchResponse {
  mode: "undergrad_matches" | "advisor_routing";
  gpaUs: number | null;
  fxRate: number;
  annualBudgetUsd: number;
  advisorReason?: string;
  summary: MatchSummary;
  matches: UniversityMatchResult[];
}

export const leadPayloadSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Informe seu nome completo (mínimo 2 caracteres).")
    .max(120, "Nome muito longo."),
  whatsapp: z
    .string()
    .trim()
    .min(8, "Informe seu WhatsApp com DDD.")
    .max(30, "WhatsApp inválido.")
    .refine(
      (val) => val.replace(/\D/g, "").length >= 10,
      "Informe um número de WhatsApp válido com DDD."
    ),
  email: z
    .string()
    .trim()
    .email("Informe um e-mail válido.")
    .max(160, "E-mail muito longo."),
  target_degree: z.enum(["undergrad", "grad", "english"]),
  gpa_brazil: z
    .number()
    .min(0, "A média deve ser entre 0 e 10.")
    .max(10, "A média deve ser entre 0 e 10.")
    .nullable()
    .optional(),
  english_level: z
    .enum(["beginner", "intermediate", "advanced", "fluent"])
    .nullable()
    .optional(),
  annual_budget_brl: z
    .number()
    .int("Informe um orçamento inteiro em reais.")
    .min(0, "O orçamento não pode ser negativo.")
    .max(5_000_000, "Valor de orçamento inválido.")
    .nullable()
    .optional(),
  matched_unitids: z
    .array(z.number().int().positive())
    .max(50)
    .optional()
    .default([]),
  utm_params: z
    .record(z.string().max(200))
    .optional()
    .default({}),
  preferred_unitid: z.number().int().positive().nullable().optional(),
}).superRefine((data, ctx) => {
  if (
    data.target_degree === "undergrad" &&
    (typeof data.gpa_brazil !== "number" || !Number.isFinite(data.gpa_brazil))
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["gpa_brazil"],
      message: "Informe sua média escolar brasileira (0 a 10) para graduação.",
    });
  }
});

export type LeadPayloadInput = z.infer<typeof leadPayloadSchema>;

function toFiniteNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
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
  const rec = raw as Record<string, unknown>;
  const noAid = toFiniteNumber(rec.no_aid);
  const avgGrant = toFiniteNumber(rec.avg_grant);
  const meritScholarship = toFiniteNumber(rec.merit_scholarship);
  if (noAid === null && avgGrant === null && meritScholarship === null) {
    return null;
  }
  return {
    no_aid: noAid,
    avg_grant: avgGrant,
    merit_scholarship: meritScholarship,
  };
}

/**
 * Converts a 0–10 Brazilian GPA scale into the 0.00–4.00 US GPA scale using
 * a calibrated 50/50 blend of linear scaling and a WES-aligned piecewise curve,
 * rounded to 2 decimal places. Rejects NaN and out-of-range values.
 */
export function convertBrazilGpaToUs(gpaBrazil: number): number {
  if (
    typeof gpaBrazil !== "number" ||
    !Number.isFinite(gpaBrazil) ||
    gpaBrazil < 0 ||
    gpaBrazil > 10
  ) {
    throw new RangeError(
      "A média escolar brasileira deve ser um número válido entre 0 e 10."
    );
  }
  const linear = (gpaBrazil / 10) * 4;
  let wes: number;
  if (gpaBrazil >= 9.0) {
    wes = 4.0;
  } else if (gpaBrazil >= 8.0) {
    wes = 3.5 + (gpaBrazil - 8.0) * 0.5;
  } else if (gpaBrazil >= 7.0) {
    wes = 3.0 + (gpaBrazil - 7.0) * 0.5;
  } else if (gpaBrazil >= 6.0) {
    wes = 2.3 + (gpaBrazil - 6.0) * 0.7;
  } else {
    wes = (gpaBrazil / 6.0) * 2.3;
  }
  return Math.round(((linear + wes) / 2 + Number.EPSILON) * 100) / 100;
}

/**
 * Resolves an approximated international (F-1) annual net cost estimate in USD.
 * Never uses domestic US Pell Grant subsidies.
 */
export function resolveEstimatedNetUsd(candidate: MatchCandidate): number | null {
  const direct = toFiniteNumber(candidate.est_net_usd);
  if (direct !== null && direct >= 0) {
    return Math.round(direct);
  }

  const aid = parseIntlAidEstimates(candidate.intl_aid_estimates_usd);
  if (aid?.avg_grant !== null && aid?.avg_grant !== undefined && aid.avg_grant >= 0) {
    return Math.round(aid.avg_grant);
  }

  const avgNet = toFiniteNumber(candidate.avg_net_price_usd);
  if (avgNet !== null && avgNet >= 0) {
    return Math.round(avgNet);
  }

  const tuition = toFiniteNumber(candidate.out_of_state_tuition_usd);
  if (tuition !== null && tuition >= 0) {
    const room = toFiniteNumber(candidate.room_and_board_usd) ?? 0;
    const books = toFiniteNumber(candidate.books_supplies_usd) ?? 0;
    const sticker = tuition + room + books;
    if (candidate.intl_scholarships_available) {
      // Conservative institutional international grant estimate (~15% tuition offset)
      return Math.max(0, Math.round(sticker - tuition * 0.15));
    }
    return Math.round(sticker);
  }

  return null;
}

function inferThresholdGpaUs(acceptanceRate: number | null): number {
  if (acceptanceRate === null) return 3.0;
  if (acceptanceRate < 20) return 3.85;
  if (acceptanceRate < 40) return 3.5;
  if (acceptanceRate < 65) return 3.1;
  return 2.7;
}

export function classifyAdmissionTier(
  gpaUs: number,
  candidate: MatchCandidate
): { tier: AdmissionTier; admissionScore: number } {
  const recommendedGpa =
    toFiniteNumber(candidate.recommended_gpa_us) ??
    inferThresholdGpaUs(candidate.acceptance_rate);
  const acceptanceRate = toFiniteNumber(candidate.acceptance_rate);
  const gpaDelta = gpaUs - recommendedGpa;

  let tier: AdmissionTier;
  if (acceptanceRate !== null && acceptanceRate < 25) {
    tier = "Reach";
  } else if (
    gpaDelta >= 0.25 &&
    (acceptanceRate === null || acceptanceRate >= 55)
  ) {
    tier = "Safety";
  } else if (gpaDelta < -0.25) {
    tier = "Reach";
  } else {
    tier = "Target";
  }

  const baseFromAcceptance = acceptanceRate !== null ? acceptanceRate : 50;
  const gpaBonus = gpaDelta * 25;
  const admissionScore = Math.max(
    5,
    Math.min(98, Math.round(baseFromAcceptance * 0.55 + 30 + gpaBonus))
  );

  return { tier, admissionScore };
}

export function evaluateEnglishFit(
  englishLevel: EnglishLevel,
  candidate: MatchCandidate
): { fit: EnglishFit; note: string } {
  if (englishLevel === "fluent" || englishLevel === "advanced") {
    return {
      fit: "compatible",
      note: candidate.duolingo_accepted
        ? "Perfil compatível (aceita TOEFL/IELTS e Duolingo)."
        : "Perfil compatível para TOEFL/IELTS padrão.",
    };
  }

  if (englishLevel === "intermediate") {
    if (candidate.english_waiver_available) {
      return {
        fit: "duolingo_or_waiver",
        note: "Oferece isenção condicional ou programa EAP no campus.",
      };
    }
    if (candidate.duolingo_accepted) {
      return {
        fit: "duolingo_or_waiver",
        note: "Aceita Duolingo English Test como alternativa acessível.",
      };
    }
    return {
      fit: "needs_improvement",
      note: "Exige TOEFL/IELTS formal; vale preparar a prova antes do envio.",
    };
  }

  // beginner
  if (candidate.english_waiver_available) {
    return {
      fit: "duolingo_or_waiver",
      note: "Aceita ingresso via programa de inglês intensivo (ESL/Pathway).",
    };
  }

  return {
    fit: "needs_improvement",
    note: "Requer evolução do inglês ou pathway antes da matrícula.",
  };
}

function classifyBudgetFit(
  estNetBrl: number | null,
  annualBudgetBrl: number
): BudgetFit {
  if (estNetBrl === null) return "unknown";
  if (annualBudgetBrl <= 0) return "above_budget";
  if (estNetBrl <= annualBudgetBrl) return "within_budget";
  if (estNetBrl <= annualBudgetBrl * 1.2) return "stretch_budget";
  return "above_budget";
}

/**
 * Demotes academic tiers when estimated F-1 net cost stretches or exceeds
 * the student's annual budget so unaffordable schools never appear as Safety.
 */
function applyFinancialTierGate(
  academicTier: AdmissionTier,
  budgetFit: BudgetFit
): AdmissionTier {
  if (budgetFit === "above_budget") {
    return "Reach";
  }
  if (budgetFit === "stretch_budget") {
    return academicTier === "Safety" ? "Target" : "Reach";
  }
  return academicTier;
}

function budgetRank(fit: BudgetFit): number {
  switch (fit) {
    case "within_budget":
      return 0;
    case "stretch_budget":
      return 1;
    case "unknown":
      return 2;
    case "above_budget":
      return 3;
  }
}

function englishRank(fit: EnglishFit): number {
  switch (fit) {
    case "compatible":
      return 0;
    case "duolingo_or_waiver":
      return 1;
    case "needs_improvement":
      return 2;
  }
}

function tierRank(tier: AdmissionTier): number {
  switch (tier) {
    case "Safety":
      return 0;
    case "Target":
      return 1;
    case "Reach":
      return 2;
  }
}

export function computeUniversityMatches(
  input: MatchQueryInput,
  candidates: MatchCandidate[],
  fxRate: number = DEFAULT_USD_BRL_RATE,
  limit = 15
): MatchResponse {
  const safeRate = Number.isFinite(fxRate) && fxRate > 0 ? fxRate : DEFAULT_USD_BRL_RATE;
  const safeBudgetBrl = Math.max(0, Number(input.annual_budget_brl) || 0);
  const annualBudgetUsd = Math.round((safeBudgetBrl / safeRate) * 100) / 100;

  if (input.target_degree === "grad" || input.target_degree === "english") {
    const validGpa =
      typeof input.gpa_brazil === "number" &&
      Number.isFinite(input.gpa_brazil) &&
      input.gpa_brazil >= 0 &&
      input.gpa_brazil <= 10
        ? convertBrazilGpaToUs(input.gpa_brazil)
        : null;

    const advisorReason =
      input.target_degree === "grad"
        ? "Nossa base quantitativa cobre exclusivamente cursos de graduação (undergraduate). Para Mestrado, Doutorado ou MBA, nossos orientadores avaliam seu histórico acadêmico, pesquisa e oportunidades de assistantship."
        : "Nossa base quantitativa cobre exclusivamente cursos de graduação (undergraduate). Para programas de Inglês Intensivo (ESL), nossos orientadores indicam escolas credenciadas com elegibilidade para visto F-1.";

    return {
      mode: "advisor_routing",
      gpaUs: validGpa,
      fxRate: safeRate,
      annualBudgetUsd,
      advisorReason,
      summary: {
        totalMatches: 0,
        safetyCount: 0,
        targetCount: 0,
        reachCount: 0,
        withinBudgetCount: 0,
        stretchBudgetCount: 0,
        aboveBudgetCount: 0,
      },
      matches: [],
    };
  }

  const gpaUs = convertBrazilGpaToUs(
    typeof input.gpa_brazil === "number" ? input.gpa_brazil : Number.NaN
  );
  const preferredUnitid =
    typeof input.preferred_unitid === "number" && Number.isInteger(input.preferred_unitid)
      ? input.preferred_unitid
      : null;

  const evaluated: Array<{ item: UniversityMatchResult; numericScore: number }> =
    candidates.map((candidate) => {
      const { tier: academicTier, admissionScore } = classifyAdmissionTier(
        gpaUs,
        candidate
      );
      const estNetUsd = resolveEstimatedNetUsd(candidate);
      const estNetBrl =
        estNetUsd !== null ? Math.round(usdToBrl(estNetUsd, safeRate)) : null;
      const budgetFit = classifyBudgetFit(estNetBrl, safeBudgetBrl);
      const tier = applyFinancialTierGate(academicTier, budgetFit);
      const english = evaluateEnglishFit(input.english_level, candidate);

      return {
        item: {
          unitid: candidate.unitid,
          slug: candidate.slug,
          inst_name: candidate.inst_name,
          city: candidate.city ?? "",
          state_abbr: candidate.state_abbr,
          overall_grade: candidate.overall_grade,
          acceptance_rate: toFiniteNumber(candidate.acceptance_rate),
          recommended_gpa_us: toFiniteNumber(candidate.recommended_gpa_us),
          tier,
          admissionScore,
          estNetUsd,
          estNetBrl,
          budgetFit,
          financialStretch: budgetFit === "stretch_budget",
          englishFit: english.fit,
          englishNote: english.note,
          duolingo_accepted: Boolean(candidate.duolingo_accepted),
          english_waiver_available: Boolean(candidate.english_waiver_available),
          intl_scholarships_available: Boolean(
            candidate.intl_scholarships_available
          ),
          is_preferred: preferredUnitid !== null && candidate.unitid === preferredUnitid,
        },
        numericScore: toFiniteNumber(candidate.numeric_score) ?? 0,
      };
    });

  evaluated.sort((a, b) => {
    if (a.item.is_preferred !== b.item.is_preferred) {
      return a.item.is_preferred ? -1 : 1;
    }
    const bDiff = budgetRank(a.item.budgetFit) - budgetRank(b.item.budgetFit);
    if (bDiff !== 0) return bDiff;

    const eDiff = englishRank(a.item.englishFit) - englishRank(b.item.englishFit);
    if (eDiff !== 0) return eDiff;

    const tDiff = tierRank(a.item.tier) - tierRank(b.item.tier);
    if (tDiff !== 0) return tDiff;

    const sDiff = b.numericScore - a.numericScore;
    if (sDiff !== 0) return sDiff;

    return a.item.unitid - b.item.unitid;
  });

  const capped = evaluated.slice(0, Math.max(1, limit)).map((entry) => entry.item);

  const summary: MatchSummary = {
    totalMatches: capped.length,
    safetyCount: capped.filter((m) => m.tier === "Safety").length,
    targetCount: capped.filter((m) => m.tier === "Target").length,
    reachCount: capped.filter((m) => m.tier === "Reach").length,
    withinBudgetCount: capped.filter((m) => m.budgetFit === "within_budget").length,
    stretchBudgetCount: capped.filter((m) => m.budgetFit === "stretch_budget").length,
    aboveBudgetCount: capped.filter((m) => m.budgetFit === "above_budget").length,
  };

  return {
    mode: "undergrad_matches",
    gpaUs,
    fxRate: safeRate,
    annualBudgetUsd,
    summary,
    matches: capped,
  };
}
