import * as React from "react";
import type { EnglishLevel, MatchResponse } from "@/lib/matching";

interface AdmissionRadarChartProps {
  gpaUs: number;
  budgetBrl: number;
  englishLevel: EnglishLevel;
  matchResult: MatchResponse;
}

function englishScore(level: EnglishLevel): number {
  const map: Record<EnglishLevel, number> = {
    beginner: 20,
    intermediate: 50,
    advanced: 78,
    fluent: 100,
  };
  return map[level];
}

function budgetScore(brl: number): number {
  return Math.round(Math.max(0, Math.min(100, ((brl - 50_000) / (450_000 - 50_000)) * 100)));
}

function gpaScore(gpaUs: number): number {
  return Math.round(Math.max(0, Math.min(100, (gpaUs / 4.0) * 100)));
}

function avgTargetGpaScore(matchResult: MatchResponse): number {
  const relevant = matchResult.matches.filter((m) => m.tier === "Safety" || m.tier === "Target");
  if (!relevant.length) return 60;
  const gpas = relevant
    .map((m) => m.recommended_gpa_us)
    .filter((v): v is number => v !== null && Number.isFinite(v));
  if (!gpas.length) return 60;
  const avg = gpas.reduce((s, v) => s + v, 0) / gpas.length;
  return Math.round(Math.max(0, Math.min(100, (avg / 4.0) * 100)));
}

function avgTargetBudgetScore(matchResult: MatchResponse, fxRate: number): number {
  const relevant = matchResult.matches.filter((m) => m.tier === "Safety" || m.tier === "Target");
  if (!relevant.length) return 65;
  const costs = relevant
    .map((m) => (m.estNetUsd !== null ? m.estNetUsd * fxRate : null))
    .filter((v): v is number => v !== null && Number.isFinite(v));
  if (!costs.length) return 65;
  const avgCostBrl = costs.reduce((s, v) => s + v, 0) / costs.length;
  return Math.round(Math.max(0, Math.min(100, (1 - avgCostBrl / 450_000) * 100)));
}

const AXES = ["GPA", "Orçamento", "Inglês", "% Safety", "Acessíveis"] as const;
const CX = 135;
const CY = 98;
const R = 66;

function polarPoint(index: number, pct: number, radius = R): [number, number] {
  const angle = -Math.PI / 2 + (index * 2 * Math.PI) / AXES.length;
  const dist = (Math.max(8, Math.min(100, pct)) / 100) * radius;
  return [CX + Math.cos(angle) * dist, CY + Math.sin(angle) * dist];
}

function toPolygonPoints(values: number[], radius = R): string {
  return values
    .map((val, idx) => {
      const [x, y] = polarPoint(idx, val, radius);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

export function AdmissionRadarChart({
  gpaUs,
  budgetBrl,
  englishLevel,
  matchResult,
}: AdmissionRadarChartProps) {
  const fxRate = matchResult.fxRate ?? 5.8;
  const { totalMatches, safetyCount, withinBudgetCount } = matchResult.summary;
  const safetyPct = totalMatches ? Math.round((safetyCount / totalMatches) * 100) : 0;
  const budgetFitPct = totalMatches ? Math.round((withinBudgetCount / totalMatches) * 100) : 0;

  const perfilValues = [
    gpaScore(gpaUs),
    budgetScore(budgetBrl),
    englishScore(englishLevel),
    safetyPct,
    budgetFitPct,
  ];
  const alvoValues = [
    avgTargetGpaScore(matchResult),
    avgTargetBudgetScore(matchResult, fxRate),
    65,
    40,
    60,
  ];

  return (
    <div className="mx-auto flex h-[210px] w-full max-w-[280px] flex-col items-center justify-between">
      <svg
        viewBox="0 0 270 190"
        className="h-[182px] w-full overflow-visible"
        role="img"
        aria-label="Radar comparativo entre seu perfil e a média das universidades compatíveis"
      >
        {[25, 50, 75, 100].map((ring) => (
          <polygon
            key={ring}
            points={toPolygonPoints([ring, ring, ring, ring, ring])}
            fill="none"
            stroke="#E2E8F0"
            strokeWidth={1}
          />
        ))}
        {AXES.map((label, idx) => {
          const [ax, ay] = polarPoint(idx, 100);
          const [lx, ly] = polarPoint(idx, 124);
          return (
            <g key={label}>
              <line x1={CX} y1={CY} x2={ax} y2={ay} stroke="#E2E8F0" strokeWidth={1} />
              <text
                x={lx}
                y={ly}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={10}
                fill="#64748B"
                className="font-sans select-none"
              >
                {label}
              </text>
            </g>
          );
        })}
        <polygon
          points={toPolygonPoints(alvoValues)}
          fill="#00875A"
          fillOpacity={0.15}
          stroke="#00875A"
          strokeWidth={1.5}
          className="transition-all duration-300 ease-out"
        />
        <polygon
          points={toPolygonPoints(perfilValues)}
          fill="#0B1F3A"
          fillOpacity={0.25}
          stroke="#0B1F3A"
          strokeWidth={2}
          className="transition-all duration-300 ease-out"
        />
        {perfilValues.map((val, idx) => {
          const [px, py] = polarPoint(idx, val);
          return (
            <circle
              key={AXES[idx]}
              cx={px}
              cy={py}
              r={3}
              fill="#0B1F3A"
              className="transition-all duration-300 ease-out"
            >
              <title>{`${AXES[idx]}: ${val}/100 (Benchmark: ${alvoValues[idx]}/100)`}</title>
            </circle>
          );
        })}
      </svg>

      <div className="flex items-center justify-center gap-4 text-[10px] font-medium text-[#475569]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-[2px] bg-[#0B1F3A]" aria-hidden="true" />
          Seu Perfil
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-[2px] bg-[#00875A]" aria-hidden="true" />
          Top Matches
        </span>
      </div>
    </div>
  );
}
