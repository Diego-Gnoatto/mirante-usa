export type GradeTier = "A" | "B" | "C" | "D" | "NA";

export const GRADE_OPTIONS = [
  "A+",
  "A",
  "A-",
  "B+",
  "B",
  "B-",
  "C+",
  "C",
  "C-",
  "D+",
  "D",
  "D-",
] as const;

export const CONTROL_OPTIONS = [
  { value: 1, label: "Pública", shortLabel: "Pública" },
  { value: 2, label: "Privada (sem fins lucrativos)", shortLabel: "Privada" },
  { value: 3, label: "Privada (com fins lucrativos)", shortLabel: "Privada" },
] as const;

export const SORT_OPTIONS = [
  { value: "numeric_score:desc", label: "Melhor nota geral" },
  { value: "out_of_state_tuition_usd:asc", label: "Menor anuidade (USD)" },
  { value: "acceptance_rate:desc", label: "Maior taxa de aceitação" },
] as const;

export const US_STATE_NAMES: Record<string, string> = {
  AL: "Alabama",
  AK: "Alaska",
  AZ: "Arizona",
  AR: "Arkansas",
  CA: "Califórnia",
  CO: "Colorado",
  CT: "Connecticut",
  DE: "Delaware",
  DC: "District of Columbia",
  FL: "Flórida",
  GA: "Geórgia",
  HI: "Havaí",
  ID: "Idaho",
  IL: "Illinois",
  IN: "Indiana",
  IA: "Iowa",
  KS: "Kansas",
  KY: "Kentucky",
  LA: "Louisiana",
  ME: "Maine",
  MD: "Maryland",
  MA: "Massachusetts",
  MI: "Michigan",
  MN: "Minnesota",
  MS: "Mississippi",
  MO: "Missouri",
  MT: "Montana",
  NE: "Nebraska",
  NV: "Nevada",
  NH: "New Hampshire",
  NJ: "Nova Jersey",
  NM: "Novo México",
  NY: "Nova York",
  NC: "Carolina do Norte",
  ND: "Dakota do Norte",
  OH: "Ohio",
  OK: "Oklahoma",
  OR: "Oregon",
  PA: "Pensilvânia",
  RI: "Rhode Island",
  SC: "Carolina do Sul",
  SD: "Dakota do Sul",
  TN: "Tennessee",
  TX: "Texas",
  UT: "Utah",
  VT: "Vermont",
  VA: "Virgínia",
  WA: "Washington",
  WV: "Virgínia Ocidental",
  WI: "Wisconsin",
  WY: "Wyoming",
};

export function gradeToTier(grade: string | null | undefined): GradeTier {
  if (!grade) return "NA";
  const prefix = grade.trim().charAt(0).toUpperCase();
  if (prefix === "A" || prefix === "B" || prefix === "C" || prefix === "D") {
    return prefix;
  }
  return "NA";
}

export function controlLabelPt(
  control: number | null | undefined,
  short = true
): string {
  const match = CONTROL_OPTIONS.find((item) => item.value === control);
  if (!match) return "Não informado";
  return short ? match.shortLabel : match.label;
}

export function formatAcceptanceRate(rate: number | null | undefined): string {
  if (rate === null || rate === undefined || !Number.isFinite(rate)) {
    return "Não informado";
  }
  return `${rate.toFixed(1).replace(".", ",")}%`;
}
