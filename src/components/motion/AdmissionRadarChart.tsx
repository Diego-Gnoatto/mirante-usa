"use client";

import * as React from "react";
import { PolarAngleAxis, PolarGrid, Radar, RadarChart } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  type ChartConfig,
} from "@/components/ui/chart";
import type { MatchResponse } from "@/lib/matching";
import type { EnglishLevel } from "@/lib/matching";

// ─── Types ───────────────────────────────────────────────────────────────────

interface AdmissionRadarChartProps {
  gpaUs: number;           // 0–4.0 scale
  budgetBrl: number;       // e.g. 50000–450000
  englishLevel: EnglishLevel;
  matchResult: MatchResponse;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function englishScore(level: EnglishLevel): number {
  const map: Record<EnglishLevel, number> = {
    beginner: 20,
    intermediate: 50,
    advanced: 78,
    fluent: 100,
  };
  return map[level];
}

/** 0–100 from R$50k–R$450k */
function budgetScore(brl: number): number {
  return Math.round(Math.max(0, Math.min(100, ((brl - 50_000) / (450_000 - 50_000)) * 100)));
}

/** GPA 0–4.0 → 0–100 */
function gpaScore(gpaUs: number): number {
  return Math.round(Math.max(0, Math.min(100, (gpaUs / 4.0) * 100)));
}

/** Average recommended_gpa_us of safety+target matches → 0–100 */
function avgTargetGpaScore(matchResult: MatchResponse): number {
  const relevant = matchResult.matches.filter(
    (m) => m.tier === "Safety" || m.tier === "Target"
  );
  if (!relevant.length) return 60;
  const gpas = relevant
    .map((m) => m.recommended_gpa_us)
    .filter((v): v is number => v !== null && Number.isFinite(v));
  if (!gpas.length) return 60;
  const avg = gpas.reduce((s, v) => s + v, 0) / gpas.length;
  return Math.round(Math.max(0, Math.min(100, (avg / 4.0) * 100)));
}

/** Average annual cost (net price) of safety+target matches → 0–100 budget headroom */
function avgTargetBudgetScore(matchResult: MatchResponse, fxRate: number): number {
  const relevant = matchResult.matches.filter(
    (m) => m.tier === "Safety" || m.tier === "Target"
  );
  if (!relevant.length) return 65;
  const costs = relevant
    .map((m) => {
      const usd = m.estNetUsd ?? null;
      return usd !== null ? usd * fxRate : null;
    })
    .filter((v): v is number => v !== null && Number.isFinite(v));
  if (!costs.length) return 65;
  const avgCostBrl = costs.reduce((s, v) => s + v, 0) / costs.length;
  // Affordability: how well does the student's budget cover avg cost? Cap at 100.
  return Math.round(Math.max(0, Math.min(100, (1 - avgCostBrl / 450_000) * 100)));
}

/** % of matches within budget → 0–100 */
function withinBudgetScore(matchResult: MatchResponse): number {
  const { totalMatches, withinBudgetCount } = matchResult.summary;
  if (!totalMatches) return 0;
  return Math.round((withinBudgetCount / totalMatches) * 100);
}

/** % of safety matches → 0–100 */
function safetyPctScore(matchResult: MatchResponse): number {
  const { totalMatches, safetyCount } = matchResult.summary;
  if (!totalMatches) return 0;
  return Math.round((safetyCount / totalMatches) * 100);
}

// ─── Chart Config ─────────────────────────────────────────────────────────────

const chartConfig = {
  perfil: {
    label: "Seu Perfil",
    color: "var(--primary)",
  },
  alvo: {
    label: "Top Matches",
    color: "var(--color-emerald)",
  },
} satisfies ChartConfig;

// ─── Axes labels (5 axes = radar pentagon) ───────────────────────────────────

const AXIS_LABELS: Record<string, string> = {
  gpa: "GPA",
  orcamento: "Orçamento",
  ingles: "Inglês",
  safety: "% Safety",
  budget_fit: "Acessíveis",
};

// ─── Component ───────────────────────────────────────────────────────────────

export function AdmissionRadarChart({
  gpaUs,
  budgetBrl,
  englishLevel,
  matchResult,
}: AdmissionRadarChartProps) {
  const fxRate = matchResult.fxRate ?? 5.80;

  // Check reduced motion preference
  const prefersReducedMotion = React.useMemo(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  const data = React.useMemo(() => [
    {
      axis: "gpa",
      perfil: gpaScore(gpaUs),
      alvo: avgTargetGpaScore(matchResult),
    },
    {
      axis: "orcamento",
      perfil: budgetScore(budgetBrl),
      alvo: avgTargetBudgetScore(matchResult, fxRate),
    },
    {
      axis: "ingles",
      perfil: englishScore(englishLevel),
      alvo: 65,  // fluent/advanced accepted at most Safety/Target schools
    },
    {
      axis: "safety",
      perfil: safetyPctScore(matchResult),
      alvo: 40,  // balanced portfolio benchmark: ~40% safety
    },
    {
      axis: "budget_fit",
      perfil: withinBudgetScore(matchResult),
      alvo: 60,  // expect 60% within budget for a healthy list
    },
  ], [gpaUs, budgetBrl, englishLevel, matchResult, fxRate]);

  return (
    <ChartContainer config={chartConfig} className="mx-auto h-[210px] w-full max-w-[280px]">
      <RadarChart data={data} margin={{ top: 10, right: 20, bottom: 10, left: 20 }}>
        <ChartTooltip
          cursor={false}
          content={(props) => (
            <ChartTooltipContent
              active={(props as { active?: boolean }).active}
              payload={(props as unknown as { payload?: unknown[] }).payload as Parameters<typeof ChartTooltipContent>[0]["payload"]}
              label={(props as { label?: string | number }).label}
              indicator="line"
              formatter={(value, name) => {
                const label = name === "perfil" ? "Seu Perfil" : "Top Matches";
                return [`${value}`, label] as [string, string];
              }}
            />
          )}
        />
        <PolarAngleAxis
          dataKey="axis"
          tickFormatter={(v: string) => AXIS_LABELS[v] ?? v}
          tick={{ fontSize: 10, fill: "var(--color-ink-muted)", fontFamily: "var(--font-sans)" }}
        />
        <PolarGrid
          gridType="polygon"
          stroke="var(--border)"
          strokeWidth={1}
        />
        {/* Top Matches benchmark — rendered first so Perfil sits on top */}
        <Radar
          dataKey="alvo"
          fill="var(--color-alvo)"
          fillOpacity={0.15}
          stroke="var(--color-alvo)"
          strokeWidth={1.5}
          isAnimationActive={!prefersReducedMotion}
          animationDuration={600}
          animationEasing="ease-out"
          dot={false}
        />
        {/* Student profile */}
        <Radar
          dataKey="perfil"
          fill="var(--color-perfil)"
          fillOpacity={0.25}
          stroke="var(--color-perfil)"
          strokeWidth={2}
          isAnimationActive={!prefersReducedMotion}
          animationDuration={450}
          animationEasing="ease-out"
          dot={{ fill: "var(--color-perfil)", r: 3, strokeWidth: 0 }}
          activeDot={{ r: 5, fill: "var(--color-perfil)", strokeWidth: 0 }}
        />
        <ChartLegend
          content={(props) => (
            <ChartLegendContent
              payload={(props as { payload?: unknown[] }).payload as Parameters<typeof ChartLegendContent>[0]["payload"]}
              className="mt-1 text-[10px]"
            />
          )}
        />
      </RadarChart>
    </ChartContainer>
  );
}
