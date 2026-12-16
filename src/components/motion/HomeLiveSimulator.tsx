import * as React from "react";
import NumberFlow, { NumberFlowGroup, continuous } from "@number-flow/react";
import { Plus as PlusIcon } from "@phosphor-icons/react/dist/csr/Plus";
import { Check as CheckIcon } from "@phosphor-icons/react/dist/csr/Check";
import { ArrowRight as ArrowRightIcon } from "@phosphor-icons/react/dist/csr/ArrowRight";
import { GradeBadge } from "@/components/ui/badge";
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
      return "bg-[#EFECE4] text-[#7A5600] border-[#B8860B]";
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
        const raw = localStorage.getItem("mirante_compare_ids");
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
    window.addEventListener("mirante:compare-changed", syncCompare);
    window.addEventListener("mirante:results-updated", syncCompare);
    window.addEventListener("mirante:fx-updated", onFx);
    return () => {
      window.removeEventListener("storage", syncCompare);
      window.removeEventListener("mirante:compare-changed", syncCompare);
      window.removeEventListener("mirante:results-updated", syncCompare);
      window.removeEventListener("mirante:fx-updated", onFx);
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
      className="border-b border-[#0B1F3A]/[0.08] bg-[#F5F5F7] py-12 md:py-16"
    >
      <NumberFlowGroup>
        <div className="container">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2
                id="home-simulator-heading"
                className="font-display text-2xl font-bold tracking-[-0.02em] leading-[1.14] text-[#0B1F3A] md:text-[32px]"
              >
                Simulador Instantâneo: GPA &amp; Orçamento em Reais
              </h2>
              <p className="mt-1 text-sm text-[#475569]">
                Resposta imediata nas {candidates.length} instituições oficiais do catálogo EUA.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold tabular-nums text-[#0B1F3A]">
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

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Card 1: Tactile Sliders with NumberFlow Continuous Digits */}
            <div className="rounded-[22px] border border-[#0B1F3A]/[0.08] bg-white p-6 shadow-[0_4px_20px_rgba(11,31,58,0.04)] lg:col-span-4">
              <h3 className="font-sans text-sm font-bold tracking-normal text-[#0B1F3A]">
                Seu Perfil Acadêmico &amp; Financeiro
              </h3>

              {/* Slider 1: GPA */}
              <div className="mt-5">
                <div className="mb-2.5 flex items-center justify-between gap-2 text-xs">
                  <label htmlFor="home-gpa-slider" className="font-semibold text-[#475569]">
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
                      className="font-mono text-sm font-bold tabular-nums text-[#0B1F3A]"
                    />
                    <span className="rounded-full bg-[#EFECE4] px-2.5 py-0.5 font-mono text-[11px] font-bold tabular-nums text-[#7A5600]">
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
                <input
                  id="home-gpa-slider"
                  type="range"
                  min={5}
                  max={10}
                  step={0.1}
                  value={gpaBrazil}
                  onChange={(e) => setGpaBrazil(Number(e.target.value))}
                  style={{
                    background: `linear-gradient(to right, #0B1F3A ${gpaPct}%, #E2E8F0 ${gpaPct}%)`,
                  }}
                  className="mirante-range"
                />
                <div className="mt-1.5 flex justify-between font-mono text-[10.5px] tabular-nums text-[#64748B]">
                  <span>5,0</span>
                  <span>7,5</span>
                  <span>10,0</span>
                </div>
              </div>

              {/* Slider 2: Annual Budget BRL */}
              <div className="mt-5">
                <div className="mb-2.5 flex items-center justify-between gap-2 text-xs">
                  <label htmlFor="home-budget-slider" className="font-semibold text-[#475569]">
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
                      className="font-mono text-sm font-bold tabular-nums text-[#0B1F3A]"
                    />
                    <span className="rounded-full bg-[#F1F5F9] px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-[#475569]">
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
                <input
                  id="home-budget-slider"
                  type="range"
                  min={50000}
                  max={450000}
                  step={5000}
                  value={budgetBrl}
                  onChange={(e) => setBudgetBrl(Number(e.target.value))}
                  style={{
                    background: `linear-gradient(to right, #0B1F3A ${budgetPct}%, #E2E8F0 ${budgetPct}%)`,
                  }}
                  className="mirante-range"
                />
                <div className="mt-1.5 flex justify-between font-mono text-[10.5px] tabular-nums text-[#64748B]">
                  <span>R$ 50k</span>
                  <span>R$ 250k</span>
                  <span>R$ 450k</span>
                </div>
              </div>

              {/* Apple Segmented English Control */}
              <div className="mt-5">
                <span className="mb-2 block text-xs font-semibold text-[#475569]">
                  Nível de Inglês
                </span>
                <div
                  role="radiogroup"
                  aria-label="Nível de inglês atual"
                  className="grid grid-cols-4 gap-1 rounded-full bg-[#F1F5F9] p-1"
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
                          "cursor-pointer rounded-full py-1.5 text-[11px] font-semibold transition-colors duration-150 active:scale-[0.97]",
                          active
                            ? "bg-white text-[#0B1F3A] shadow-[0_1px_4px_rgba(11,31,58,0.12)]"
                            : "text-[#475569] hover:text-[#0B1F3A]"
                        )}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Card 2: Admission Radar Chart — replaces frozen 3-stop SVG gauge */}
            <div className="flex flex-col rounded-[22px] border border-[#0B1F3A]/[0.08] bg-white p-5 shadow-[0_4px_20px_rgba(11,31,58,0.04)] lg:col-span-3">
              <h3 className="mb-1 font-sans text-sm font-bold tracking-normal text-[#0B1F3A]">
                Panorama de Admissão
              </h3>
              <p className="mb-2 text-[10px] text-[#64748B]">
                Azul = seu perfil · Verde = média top matches
              </p>

              <AdmissionRadarChart
                gpaUs={gpaUs}
                budgetBrl={budgetBrl}
                englishLevel={englishLevel}
                matchResult={matchResult}
              />

              <div className="mt-auto grid grid-cols-3 gap-1 border-t border-[#E2E8F0] pt-3 text-center font-mono text-[11px] tabular-nums">
                <div>
                  <NumberFlow
                    value={matchResult.summary.safetyCount}
                    transformTiming={FLOW_TIMING}
                    spinTiming={FLOW_TIMING}
                    willChange
                    className="block font-bold text-[#00875A]"
                  />
                  <span className="text-[#475569]">Safety</span>
                </div>
                <div>
                  <NumberFlow
                    value={matchResult.summary.targetCount}
                    transformTiming={FLOW_TIMING}
                    spinTiming={FLOW_TIMING}
                    willChange
                    className="block font-bold text-[#0B1F3A]"
                  />
                  <span className="text-[#475569]">Target</span>
                </div>
                <div>
                  <NumberFlow
                    value={matchResult.summary.reachCount}
                    transformTiming={FLOW_TIMING}
                    spinTiming={FLOW_TIMING}
                    willChange
                    className="block font-bold text-[#DC2626]"
                  />
                  <span className="text-[#475569]">Reach</span>
                </div>
              </div>

              <div className="mt-2 w-full rounded-[10px] bg-[#F5F5F7] px-3 py-2 text-xs text-[#475569]">
                <NumberFlow
                  value={matchResult.summary.withinBudgetCount}
                  transformTiming={FLOW_TIMING}
                  spinTiming={FLOW_TIMING}
                  willChange
                  className="font-mono font-bold tabular-nums text-[#0B1F3A]"
                />{" "}
                opções dentro do orçamento
              </div>
            </div>

            {/* Card 3: Live Matched Institutions with Direct Compare Toggle */}
            <div className="flex flex-col justify-between rounded-[22px] border border-[#0B1F3A]/[0.08] bg-white p-6 shadow-[0_4px_20px_rgba(11,31,58,0.04)] lg:col-span-5">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h3 className="font-sans text-sm font-bold tracking-normal text-[#0B1F3A]">
                  Top Matches para seu Perfil
                </h3>
                <a
                  href={calculatorDeepLink}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#0B1F3A] hover:underline"
                >
                  Abrir {matchResult.summary.totalMatches} opções
                  <ArrowRightIcon size={13} weight="bold" />
                </a>
              </div>

              {topThree.length === 0 ? (
                <div className="rounded-[14px] bg-[#F5F5F7] p-5 text-xs text-[#475569]">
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
                        className="flex flex-col justify-between rounded-[16px] border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 transition-colors duration-150 hover:border-[#0B1F3A]/40 hover:bg-white"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="inline-flex h-5 w-5 items-center justify-center rounded-md border border-[#E2E8F0] bg-white font-mono text-[11px] font-bold text-[#475569]">
                              {idx + 1}
                            </span>
                            <span
                              className={cn(
                                "rounded-full border px-2 py-0.5 text-[10.5px] font-bold",
                                tierBadgeClass(item.tier)
                              )}
                            >
                              {item.tier}
                            </span>
                          </div>

                          <a
                            href={`/universidade/${item.slug}`}
                            className="mt-2.5 block line-clamp-2 font-sans text-[13px] font-bold leading-snug text-[#0B1F3A] hover:text-[#0B1F3A]"
                          >
                            {item.inst_name}
                          </a>
                          <p className="mt-0.5 truncate text-[11px] text-[#64748B]">
                            {item.city ? `${item.city}, ${item.state_abbr}` : item.state_abbr}
                          </p>
                        </div>

                        <div className="mt-3 border-t border-[#E2E8F0] pt-2.5">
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
                                className="font-mono text-[11.5px] font-bold tabular-nums text-[#0B1F3A]"
                              />
                            ) : (
                              <span className="font-mono text-[11.5px] font-bold text-[#64748B]">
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
                              "flex w-full cursor-pointer items-center justify-center gap-1 rounded-full border py-1.5 text-[11px] font-bold transition-[background-color,color,border-color,transform] duration-150 active:scale-[0.97]",
                              isCompared
                                ? "border-[#00875A] bg-[#ECFDF5] text-[#00875A]"
                                : "border-[#CBD5E1] bg-white text-[#0B1F3A] hover:border-[#0B1F3A] hover:text-[#0B1F3A]"
                            )}
                          >
                            {isCompared ? (
                              <CheckIcon size={12} weight="bold" />
                            ) : (
                              <PlusIcon size={12} weight="bold" />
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
      </NumberFlowGroup>
    </section>
  );
}
