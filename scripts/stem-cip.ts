/**
 * Official DHS STEM Designated Degree Program CIP matching & US federal
 * Carnegie / NCES Locale classification mappers for MiranteUSA v2.
 */

const EXACT_STEM_CIPS = new Set<number>([
  30104, // Environmental Science
  300601, // Systems Science and Theory
  300801, // Mathematics and Computer Science
  302501, // Cognitive Science
  302701, // Human Biology
  307101, // Data Analytics, General
  307104, // Financial Analytics
  422704, // Experimental Psychology
  422706, // Behavioral Neuroscience
  450603, // Econometrics and Quantitative Economics
  521301, // Management Science (Business Analytics)
  521399, // Management Sciences and Quantitative Methods
]);

const STEM_TWO_DIGIT_FAMILIES = new Set<number>([
  11, // Computer and Information Sciences
  14, // Engineering
  15, // Engineering Technologies
  26, // Biological and Biomedical Sciences
  27, // Mathematics and Statistics
  40, // Physical Sciences
  41, // Science Technologies / Technicians
]);

/**
 * Returns true if a 6-digit NCES CIP code qualifies under the official
 * US DHS STEM OPT Designated Degree Program List (3-year OPT eligibility).
 */
export function isStemOptCip(cipcode: number | null | undefined): boolean {
  if (cipcode === null || cipcode === undefined || !Number.isFinite(cipcode)) {
    return false;
  }
  const normalized = Math.trunc(cipcode);
  if (normalized <= 0) return false;

  if (EXACT_STEM_CIPS.has(normalized)) {
    return true;
  }

  const twoDigit = Math.floor(normalized / 10000);
  return STEM_TWO_DIGIT_FAMILIES.has(twoDigit);
}

/**
 * Maps College Scorecard `school.carnegie_basic` integer codes into
 * readable institutional research/degree profiles in Portuguese.
 */
export function mapCarnegieTier(code: number | null | undefined): string | null {
  if (code === null || code === undefined || !Number.isFinite(code)) {
    return null;
  }
  const c = Math.trunc(code);
  if (c === 15) return "R1 (Alta Pesquisa)";
  if (c === 16) return "R2 (Pesquisa)";
  if (c === 17) return "Doutoral / Profissional";
  if (c >= 18 && c <= 20) return "Mestrado / Especializada";
  if (c >= 21 && c <= 23) return "Bacharelado / Artes Liberais";
  if (c >= 1 && c <= 14) return "Associate / Community";
  if (c === 29) return "Especializada em Negócios";
  if (c >= 24 && c <= 33) return "Especializada";
  return null;
}

/**
 * Maps NCES `school.locale` integer codes into `urban` | `suburban` | `rural`.
 */
export function mapCampusSetting(
  locale: number | null | undefined
): "urban" | "suburban" | "rural" | null {
  if (locale === null || locale === undefined || !Number.isFinite(locale)) {
    return null;
  }
  const code = Math.trunc(locale);
  if (code >= 11 && code <= 13) return "urban";
  if (code >= 21 && code <= 23) return "suburban";
  if (code >= 31 && code <= 43) return "rural";
  return null;
}

export function campusSettingLabelPt(setting: string | null | undefined): string {
  if (setting === "urban") return "Campus Urbano";
  if (setting === "suburban") return "Campus Suburbano";
  if (setting === "rural") return "Campus Rural / Cidade Universitária";
  return "Não informado";
}
