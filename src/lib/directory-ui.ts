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
  { value: "numeric_score_v2:desc", label: "Melhor Rating v2 (Multi-API)" },
  { value: "numeric_score:desc", label: "Melhor nota geral (Clássica)" },
  { value: "out_of_state_tuition_usd:asc", label: "Menor anuidade (USD)" },
  { value: "median_earnings_10yr_usd:desc", label: "Maior salário em 10 anos (ROI)" },
  { value: "acceptance_rate:desc", label: "Maior taxa de aceitação" },
] as const;

export const CAMPUS_SETTING_OPTIONS = [
  { value: "urban", label: "Urbano" },
  { value: "suburban", label: "Suburbano" },
  { value: "rural", label: "Rural / Cidade Universitária" },
] as const;

export const CARNEGIE_OPTIONS = [
  { value: "R1 (Alta Pesquisa)", label: "R1 (Alta Pesquisa)" },
  { value: "R2 (Pesquisa)", label: "R2 (Pesquisa)" },
  { value: "Doutoral / Profissional", label: "Doutoral / Profissional" },
  { value: "Mestrado / Especializada", label: "Mestrado / Especializada" },
  { value: "Associate / Community", label: "Community College (2+2)" },
  { value: "Especializada em Negócios", label: "Foco em Negócios" },
] as const;

export const POPULAR_MAJOR_CHIPS = [
  { label: "Ciência da Computação", query: "Computação" },
  { label: "Engenharia", query: "Engenharia" },
  { label: "Administração & Negócios", query: "Administração" },
  { label: "Dados & Analytics", query: "Dados" },
  { label: "Saúde & Enfermagem", query: "Enfermagem" },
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

export function formatNetPriceEstimateSubtext(brlFormatted: string | null): string {
  if (!brlFormatted) {
    return "Estimativa anual após bolsas";
  }
  return `Estimativa anual · ≈ ${brlFormatted}/ano`;
}

export interface DirectoryFilterControlLike {
  tagName?: string;
  type?: string;
  name?: string;
  value: string;
  checked?: boolean;
  max?: string;
}

/**
 * Explicitly resets all directory filter controls to unfiltered defaults.
 * Unlike HTMLFormElement.reset(), this clears SSR-preselected `checked` / `selected`
 * attributes from initial URL query parameters.
 */
export function clearDirectoryFilterControls(
  controls: Iterable<DirectoryFilterControlLike>
): void {
  for (const control of controls) {
    const tag = (control.tagName || "").toUpperCase();
    const type = (control.type || "").toLowerCase();

    if (tag === "SELECT") {
      control.value = control.name === "sort" ? "numeric_score:desc" : "";
      continue;
    }

    if (type === "checkbox") {
      control.checked = false;
      continue;
    }

    if (type === "radio") {
      control.checked = control.value === "";
      continue;
    }

    if (type === "range") {
      control.value = control.max || "100";
      continue;
    }

    if (type === "hidden") {
      control.value = control.name === "sort" ? "numeric_score:desc" : "";
      continue;
    }

    if (
      type === "text" ||
      type === "search" ||
      type === "number" ||
      tag === "INPUT"
    ) {
      control.value = "";
    }
  }
}
