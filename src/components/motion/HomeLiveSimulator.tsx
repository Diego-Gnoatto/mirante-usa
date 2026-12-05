import * as React from "react";
import NumberFlow, { NumberFlowGroup, continuous } from "@number-flow/react";
import { PlusIcon, CheckIcon, ArrowRightIcon } from "@phosphor-icons/react";
import { GradeBadge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import {
  computeUniversityMatches,
  convertBrazilGpaToUs,
  type EnglishLevel,
  type MatchCandidate,
  type UniversityMatchResult,
} from "@/lib/matching";
import { AdmissionRadarChart } from "@/components/motion/AdmissionRadarChart";

interface HomeLiveSimulatorProps {
  candidates: MatchCandidate[];
  fxRate: number;
}

const ENGLISH_OPTIONS: { key: EnglishLevel; label: string }[] = [
  { key: "beginner", label: "Básico" },
  { key: "intermediate", label: "Intermediário" },
  { key: "advanced", label: "Avançado" },
  { key: "fluent", label: "Fluente" },
];

const FLOW_TIMING = { duration: 420, easing: "cubic-bezier(0.23, 1, 0.32, 1)" };
const FLOW_OPACITY_TIMING = { duration: 220, easing: "ease-out" };

function pickBalancedThree(matches: UniversityMatchResult[]): UniversityMatchResult[] {
  const pick: UniversityMatchResult[] = [];
  const used = new Set<number>();

  for (const tier of ["Safety", "Target", "Reach"] as const) {
    const found =
      matches.find((m) => m.tier === tier && m.budgetFit === "within_budget" && !used.has(m.unitid)) ??
      matches.find((m) => m.tier === tier && !used.has(m.unitid));
    if (found) {
      used.add(found.unitid);
      pick.push(found);
    }
  }

  for (const m of matches) {
    if (pick.length >= 3) break;
    if (!used.has(m.unitid)) {
      used.add(m.unitid);
      pick.push(m);
    }
  }

  return pick;
}

function tierBadgeClass(tier: UniversityMatchResult["tier"]): string {
  switch (tier) {
    case "Safety":
      return "bg-[#ECFDF5] text-[#00875A] border-[#A7F3D0]";
    case "Target":
      return "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]";
    case "Reach":
      return "bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]";
  }
}

export function HomeLiveSimulator({
  candidates,
  fxRate: initialFxRate,
}: HomeLiveSimulatorProps) {
  const [gpaBrazil, setGpaBrazil] = React.useState(8.8);
  const [budgetBrl, setBudgetBrl] = React.useState(160000);
  const [englishLevel, setEnglishLevel] = React.useState<EnglishLevel>("intermediate");
  const [liveFxRate, setLiveFxRate] = React.useState(initialFxRate);
  const [comparedIds, setComparedIds] = React.useState<number[]>([]);

  React.useEffect(() => {
    const syncCompare = () => {
      try {
        const raw = localStorage.getItem("niche_compare_ids");
        const parsed = raw ? JSON.parse(raw) : [];
        if (Array.isArray(parsed)) {
          setComparedIds(parsed.map(Number).filter((n) => Number.isInteger(n) && n > 0));
        }
      } catch {
        setComparedIds([]);
      }
    };
    const onFx = (event: Event) => {
      const detail = (event as CustomEvent<{ rate?: number }>).detail;
      if (typeof detail?.rate === "number" && Number.isFinite(detail.rate) && detail.rate > 0) {
        setLiveFxRate(detail.rate);
      }
    };

    syncCompare();
    window.addEventListener("storage", syncCompare);
    window.addEventListener("niche:compare-changed", syncCompare);
    window.addEventListener("niche:results-updated", syncCompare);
    window.addEventListener("niche:fx-updated", onFx);
    return () => {
      window.removeEventListener("storage", syncCompare);
      window.removeEventListener("niche:compare-changed", syncCompare);
      window.removeEventListener("niche:results-updated", syncCompare);
      window.removeEventListener("niche:fx-updated", onFx);
    };
  }, []);

  const matchResult = React.useMemo(
    () =>
      computeUniversityMatches(
        {
          target_degree: "undergrad",
          gpa_brazil: gpaBrazil,
          english_level: englishLevel,
          annual_budget_brl: budgetBrl,
        },
        candidates,
        liveFxRate,
        candidates.length || 50
      ),
    [candidates, gpaBrazil, englishLevel, budgetBrl, liveFxRate]
  );

  const gpaUs = React.useMemo(() => convertBrazilGpaToUs(gpaBrazil), [gpaBrazil]);
  const topThree = React.useMemo(() => pickBalancedThree(matchResult.matches), [matchResult.matches]);

  const budgetPct = Math.max(0, Math.min(100, ((budgetBrl - 50000) / (450000 - 50000)) * 100));
  const gpaPct = Math.max(0, Math.min(100, ((gpaBrazil - 5) / 5) * 100));

  const candidateById = React.useMemo(() => {
    const map = new Map<number, MatchCandidate>();
    for (const c of candidates) map.set(c.unitid, c);
    return map;
  }, [candidates]);

  const calculatorDeepLink = `/calculadora?gpa=${gpaBrazil.toFixed(1)}&budget=${budgetBrl}&english=${englishLevel}`;

  return (
    <section
      id="simulador"
      aria-labelledby="home-simulator-heading"
      className="border-b border-border bg-muted/40 py-12 md:py-16"
    >
      <NumberFlowGroup>
        <div className="container">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2
                id="home-simulator-heading"
                className="type-section-title text-foreground"
              >
                Simulador Instantâneo: GPA e Orçamento em Reais
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Resposta imediata nas {candidates.length} instituições oficiais do catálogo EUA.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold tabular-nums text-primary">
              <span>Dólar ao vivo:</span>
              <NumberFlow
                value={liveFxRate}
                locales="pt-BR"
                prefix="US$ 1 = R$ "
                format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }}
                transformTiming={FLOW_TIMING}
                spinTiming={FLOW_TIMING}
                opacityTiming={FLOW_OPACITY_TIMING}
                willChange
              />
            </span>
          </div>

          <div className="double-bezel-outer">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Card 1: Base UI Sliders + Paired Numeric Inputs (WCAG 2.5.7) */}
            <div className="double-bezel-inner p-6 lg:col-span-4">
              <h3 className="font-sans text-sm font-bold tracking-normal text-foreground">
                Seu Perfil Acadêmico e Financeiro
              </h3>

              {/* Slider 1: GPA */}
              <div className="mt-5">
                <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                  <label htmlFor="home-gpa-number" className="font-semibold text-muted-foreground">
                    Média Escolar (BR)
                  </label>
                  <div className="flex items-center gap-1.5">
                    <NumberFlow
                      value={gpaBrazil}
                      locales="pt-BR"
                      format={{ minimumFractionDigits: 1, maximumFractionDigits: 1 }}
                      suffix=" / 10"
                      plugins={[continuous]}
                      transformTiming={FLOW_TIMING}
                      spinTiming={FLOW_TIMING}
                      opacityTiming={FLOW_OPACITY_TIMING}
                      willChange
                      className="font-mono text-sm font-bold tabular-nums text-foreground"
                    />
                    <span className="rounded-[6px] bg-secondary px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums text-secondary-foreground">
                      <NumberFlow
                        value={gpaUs}
                        locales="en-US"
                        prefix="GPA "
                        format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }}
                        plugins={[continuous]}
                        transformTiming={FLOW_TIMING}
                        spinTiming={FLOW_TIMING}
                        opacityTiming={FLOW_OPACITY_TIMING}
                        willChange
                      />
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Slider
                    min={5}
                    max={10}
                    step={0.1}
                    value={gpaBrazil}
                    onValueChange={(val) => {
                      const next = Array.isArray(val) ? val[0] : val;
                      if (typeof next === "number") setGpaBrazil(next);
                    }}
                    getAriaLabel={() => "Média escolar brasileira"}
                    className="flex-1"
                  />
                  <input
                    id="home-gpa-number"
                    type="number"
                    min={5}
                    max={10}
                    step={0.1}
                    value={gpaBrazil}
                    onChange={(e) => {
                      const num = Number(e.target.value);
                      if (Number.isFinite(num)) setGpaBrazil(Math.min(10, Math.max(5, num)));
                    }}
                    aria-label="Valor numérico da média escolar brasileira"
                    className="h-8 w-16 rounded-[6px] border border-border bg-background px-2 font-mono text-xs font-semibold tabular-nums text-foreground"
                  />
                </div>
                <div className="mt-1 flex justify-between font-mono text-[10.5px] tabular-nums text-muted-foreground">
                  <span>5,0</span>
                  <span>7,5</span>
                  <span>10,0</span>
                </div>
              </div>

              {/* Slider 2: Annual Budget BRL */}
              <div className="mt-5">
                <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                  <label htmlFor="home-budget-number" className="font-semibold text-muted-foreground">
                    Orçamento Anual
                  </label>
                  <div className="flex items-center gap-1.5">
                    <NumberFlow
                      value={budgetBrl}
                      locales="pt-BR"
                      format={{ style: "currency", currency: "BRL", maximumFractionDigits: 0 }}
                      plugins={[continuous]}
                      transformTiming={FLOW_TIMING}
                      spinTiming={FLOW_TIMING}
                      opacityTiming={FLOW_OPACITY_TIMING}
                      willChange
                      className="font-mono text-sm font-bold tabular-nums text-foreground"
                    />
                    <span className="rounded-[6px] bg-muted px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-muted-foreground">
                      <NumberFlow
                        value={Math.round(matchResult.annualBudgetUsd)}
                        locales="en-US"
                        format={{ style: "currency", currency: "USD", maximumFractionDigits: 0 }}
                        plugins={[continuous]}
                        transformTiming={FLOW_TIMING}
                        spinTiming={FLOW_TIMING}
                        opacityTiming={FLOW_OPACITY_TIMING}
                        willChange
                      />
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Slider
                    min={50000}
                    max={450000}
                    step={5000}
                    value={budgetBrl}
                    onValueChange={(val) => {
                      const next = Array.isArray(val) ? val[0] : val;
                      if (typeof next === "number") setBudgetBrl(next);
                    }}
                    getAriaLabel={() => "Orçamento anual em reais"}
                    className="flex-1"
                  />
                  <input
                    id="home-budget-number"
                    type="number"
                    min={50000}
                    max={450000}
                    step={5000}
                    value={budgetBrl}
                    onChange={(e) => {
                      const num = Number(e.target.value);
                      if (Number.isFinite(num)) setBudgetBrl(Math.min(450000, Math.max(50000, num)));
                    }}
                    aria-label="Valor numérico do orçamento anual em Reais"
                    className="h-8 w-24 rounded-[6px] border border-border bg-background px-2 font-mono text-xs font-semibold tabular-nums text-foreground"
                  />
                </div>
                <div className="mt-1 flex justify-between font-mono text-[10.5px] tabular-nums text-muted-foreground">
                  <span>R$ 50k</span>
                  <span>R$ 250k</span>
                  <span>R$ 450k</span>
                </div>
              </div>

              {/* Segmented English Control */}
              <div className="mt-5">
                <span className="mb-2 block text-xs font-semibold text-muted-foreground">
                  Nível de Inglês
                </span>
                <div
                  role="radiogroup"
                  aria-label="Nível de inglês atual"
                  className="grid grid-cols-4 gap-1 rounded-[8px] border border-border bg-muted p-1"
                >
                  {ENGLISH_OPTIONS.map((opt) => {
                    const active = englishLevel === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setEnglishLevel(opt.key)}
                        className={cn(
                          "cursor-pointer rounded-[6px] py-1.5 text-[11px] font-semibold transition-colors duration-140 active:scale-[0.97]",
                          active
                            ? "bg-card text-foreground shadow-xs border border-border"
                            : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Card 2: Admission Radar Chart */}
            <div className="double-bezel-inner flex flex-col p-5 lg:col-span-3">
              <h3 className="mb-1 font-sans text-sm font-bold tracking-normal text-foreground">
                Panorama de Admissão
              </h3>
              <p className="mb-2 text-[10.5px] text-muted-foreground">
                Azul = seu perfil · Verde = média top matches
              </p>

              <AdmissionRadarChart
                gpaUs={gpaUs}
                budgetBrl={budgetBrl}
                englishLevel={englishLevel}
                matchResult={matchResult}
              />

              <div className="mt-auto grid grid-cols-3 gap-1 border-t border-border pt-3 text-center font-mono text-[11px] tabular-nums">
                <div>
                  <NumberFlow
                    value={matchResult.summary.safetyCount}
                    transformTiming={FLOW_TIMING}
                    spinTiming={FLOW_TIMING}
                    willChange
                    className="block font-bold text-[#047857]"
                  />
                  <span className="text-muted-foreground">Safety</span>
                </div>
                <div>
                  <NumberFlow
                    value={matchResult.summary.targetCount}
                    transformTiming={FLOW_TIMING}
                    spinTiming={FLOW_TIMING}
                    willChange
                    className="block font-bold text-primary"
                  />
                  <span className="text-muted-foreground">Target</span>
                </div>
                <div>
                  <NumberFlow
                    value={matchResult.summary.reachCount}
                    transformTiming={FLOW_TIMING}
                    spinTiming={FLOW_TIMING}
                    willChange
                    className="block font-bold text-[#B91C1C]"
                  />
                  <span className="text-muted-foreground">Reach</span>
                </div>
              </div>

              <div className="mt-2 w-full rounded-[8px] bg-muted px-3 py-2 text-xs text-muted-foreground">
                <NumberFlow
                  value={matchResult.summary.withinBudgetCount}
                  transformTiming={FLOW_TIMING}
                  spinTiming={FLOW_TIMING}
                  willChange
                  className="font-mono font-bold tabular-nums text-foreground"
                />{" "}
                opções dentro do orçamento
              </div>
            </div>

            {/* Card 3: Live Matched Institutions */}
            <div className="double-bezel-inner flex flex-col justify-between p-6 lg:col-span-5">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h3 className="font-sans text-sm font-bold tracking-normal text-foreground">
                  Top Matches para seu Perfil
                </h3>
                <a
                  href={calculatorDeepLink}
                  className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
                >
                  Abrir {matchResult.summary.totalMatches} opções
                  <ArrowRightIcon size={13} weight="bold" aria-hidden="true" />
                </a>
              </div>

              {topThree.length === 0 ? (
                <div className="rounded-[10px] bg-muted p-5 text-xs text-muted-foreground">
                  Carregando o catálogo oficial de universidades para calcular seus matches.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {topThree.map((item, idx) => {
                    const isCompared = comparedIds.includes(item.unitid);
                    const rawCand = candidateById.get(item.unitid);
                    const tuitionUsd = rawCand?.out_of_state_tuition_usd ?? item.estNetUsd;

                    return (
                      <div
                        key={item.unitid}
                        className="flex flex-col justify-between rounded-[10px] border border-border bg-muted/45 p-3.5 transition-colors duration-140 hover:border-primary/50 hover:bg-card"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="inline-flex h-5 w-5 items-center justify-center rounded-[4px] border border-border bg-card font-mono text-[11px] font-bold text-muted-foreground">
                              {idx + 1}
                            </span>
                            <span
                              className={cn(
                                "rounded-[4px] border px-2 py-0.5 text-[10.5px] font-bold",
                                tierBadgeClass(item.tier)
                              )}
                            >
                              {item.tier}
                            </span>
                          </div>

                          <a
                            href={`/universidade/${item.slug}`}
                            className="mt-2.5 block line-clamp-2 font-sans text-[13px] font-bold leading-snug text-foreground hover:text-primary"
                          >
                            {item.inst_name}
                          </a>
                          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                            {item.city ? `${item.city}, ${item.state_abbr}` : item.state_abbr}
                          </p>
                        </div>

                        <div className="mt-3 border-t border-border pt-2.5">
                          <div className="mb-2.5 flex items-center justify-between gap-1">
                            <GradeBadge grade={item.overall_grade} size="sm" />
                            {item.estNetBrl !== null ? (
                              <NumberFlow
                                value={item.estNetBrl}
                                locales="pt-BR"
                                format={{
                                  style: "currency",
                                  currency: "BRL",
                                  maximumFractionDigits: 0,
                                }}
                                transformTiming={FLOW_TIMING}
                                spinTiming={FLOW_TIMING}
                                opacityTiming={FLOW_OPACITY_TIMING}
                                willChange
                                className="font-mono text-[11.5px] font-bold tabular-nums text-foreground"
                              />
                            ) : (
                              <span className="font-mono text-[11.5px] font-bold text-muted-foreground">
                                N/D
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            data-compare-toggle
                            data-react-managed="true"
                            data-unitid={String(item.unitid)}
                            data-name={item.inst_name}
                            data-slug={item.slug}
                            data-city={item.city}
                            data-state={item.state_abbr}
                            data-grade={item.overall_grade ?? ""}
                            data-tuition-usd={
                              tuitionUsd !== null && tuitionUsd !== undefined
                                ? String(tuitionUsd)
                                : ""
                            }
                            aria-pressed={isCompared ? "true" : "false"}
                            className={cn(
                              "flex w-full cursor-pointer items-center justify-center gap-1 rounded-[6px] border py-1.5 text-[11px] font-bold transition-colors duration-140 active:scale-[0.97]",
                              isCompared
                                ? "border-[#047857] bg-[#ECFDF5] text-[#065F46]"
                                : "border-border bg-card text-foreground hover:border-primary hover:text-primary"
                            )}
                          >
                            {isCompared ? (
                              <CheckIcon size={12} weight="bold" aria-hidden="true" />
                            ) : (
                              <PlusIcon size={12} weight="bold" aria-hidden="true" />
                            )}
                            {isCompared ? "Na bandeja" : "Comparar"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
          </div>
        </div>
      </NumberFlowGroup>
    </section>
  );
}
