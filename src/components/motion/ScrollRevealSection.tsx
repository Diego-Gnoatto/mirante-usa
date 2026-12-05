import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Trophy,
  CurrencyDollar,
  MapPinLine,
  GlobeHemisphereWest,
  GraduationCap,
  Scales,
  AirplaneTilt,
  CaretDown,
} from "@phosphor-icons/react";
import { BentoGrid, BentoGridItem } from "@/components/ui/bento-grid";
import { Marquee } from "@/components/ui/marquee";

export interface RankingBentoItem {
  title: string;
  desc: string;
  href: string;
  spanClass: string;
  tag: string;
  iconKey: "trophy" | "dollar" | "map" | "globe";
}

interface ScrollRevealSectionProps {
  rankingItems: RankingBentoItem[];
}

const DATA_SOURCES = [
  "NCES Dados Federais dos EUA",
  "U.S. College Scorecard ROI",
  "OpenAlex Impacto Científico",
  "Carnegie Classification",
  "DHS STEM OPT (36 meses)",
  "Câmbio BCB PTAX em tempo real",
] as const;

const JOURNEY_PANELS = [
  {
    id: "gpa",
    icon: "grad" as const,
    title: "Equivalência Brasil 0 a 10 para GPA 4.0",
    summary: "Tradução direta do histórico do Ensino Médio brasileiro e chance real de aprovação.",
    detail:
      "Convertemos sua média brasileira (0 a 10) para a escala americana 4.0 e classificamos cada universidade como Safety, Target ou Reach com base em taxa de aceitação e percentis SAT/ACT oficiais.",
    metric: "Escala 0-10 -> 4.0",
  },
  {
    id: "roi",
    icon: "scales" as const,
    title: "Custo líquido F-1 em Reais e retorno em 10 anos",
    summary: "Anuidade Out-of-State sem subsídios domésticos, comparada ao salário após formado.",
    detail:
      "Estudantes brasileiros com visto F-1 não recebem Pell Grant doméstico. Projetamos três cenários reais (sem bolsa, bolsa média e mérito) convertidos em BRL e cruzados com a mediana salarial de 10 anos.",
    metric: "USD + BRL + ROI 10a",
  },
  {
    id: "pathway",
    icon: "visa" as const,
    title: "Rotas Pathway/ESL, STEM OPT e calendário I-20",
    summary: "Comparação lado a lado de Admissão Direta, Pathway condicional e prazos .ics.",
    detail:
      "Veja quais universidades aceitam Duolingo ou oferecem programas Pathway/ESL quando o inglês ainda está em evolução, identifique cursos com extensão STEM OPT de 3 anos e baixe os prazos de visto I-20 direto para sua agenda.",
    metric: "36m STEM OPT + .ics",
  },
];

function renderIcon(key: RankingBentoItem["iconKey"]) {
  switch (key) {
    case "trophy":
      return <Trophy size={20} weight="duotone" aria-hidden="true" />;
    case "dollar":
      return <CurrencyDollar size={20} weight="duotone" aria-hidden="true" />;
    case "map":
      return <MapPinLine size={20} weight="duotone" aria-hidden="true" />;
    case "globe":
      return <GlobeHemisphereWest size={20} weight="duotone" aria-hidden="true" />;
  }
}

function renderJourneyIcon(key: (typeof JOURNEY_PANELS)[number]["icon"]) {
  switch (key) {
    case "grad":
      return <GraduationCap size={20} weight="duotone" aria-hidden="true" />;
    case "scales":
      return <Scales size={20} weight="duotone" aria-hidden="true" />;
    case "visa":
      return <AirplaneTilt size={20} weight="duotone" aria-hidden="true" />;
  }
}

export function ScrollRevealSection({ rankingItems }: ScrollRevealSectionProps) {
  const prefersReducedMotion = useReducedMotion();
  const [openId, setOpenId] = React.useState<string>("gpa");

  return (
    <div>
      {/* Single Below-Hero Credibility Marquee */}
      <section className="border-y border-border bg-muted/60 py-3">
        <div className="container">
          <Marquee pauseOnHover className="[--duration:34s]">
            {DATA_SOURCES.map((source) => (
              <span
                key={source}
                className="inline-flex items-center gap-2 rounded-[6px] border border-border bg-card px-3.5 py-1.5 font-mono text-xs font-semibold text-muted-foreground"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
                {source}
              </span>
            ))}
          </Marquee>
        </div>
      </section>

      {/* Architectural Editorial Thesis */}
      <section className="container py-16 md:py-22">
        <div className="max-w-4xl">
          <h2 className="type-section-title text-foreground">
            Dados federais abertos, impacto científico e custo real em Reais para decisões sem achismo.
          </h2>
        </div>
      </section>

      {/* Asymmetric Dense Bento Grid */}
      <section className="container pb-16 md:pb-24">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="type-section-title text-foreground">
              Rankings por Objetivo
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Listas ordenadas por retorno financeiro, seletividade e facilidade para estudantes brasileiros.
            </p>
          </div>
          <a
            href="/universidades"
            className="text-sm font-bold text-primary hover:underline"
          >
            Explorar diretório completo →
          </a>
        </div>

        <BentoGrid>
          {rankingItems.map((item) => (
            <BentoGridItem
              key={item.href}
              className={item.spanClass}
              title={item.title}
              description={item.desc}
              href={item.href}
              icon={renderIcon(item.iconKey)}
              ctaLabel="Explorar ranking"
              header={
                item.spanClass.includes("row-span-2") ? (
                  <div className="flex items-center justify-between bg-[#0F172A] px-5 py-6 text-white">
                    <div>
                      <span className="inline-block rounded-[6px] bg-white/15 px-2.5 py-1 text-[11px] font-bold text-[#93C5FD]">
                        {item.tag}
                      </span>
                      <p className="mt-3 font-mono text-3xl font-bold tracking-[-0.02em] text-white">
                        A+ a D-
                      </p>
                      <p className="mt-1 text-xs font-medium text-[#CBD5E1]">
                        Rating v2 Auditável com 5 pilares abertos
                      </p>
                    </div>
                  </div>
                ) : undefined
              }
            />
          ))}
        </BentoGrid>
      </section>

      {/* SmoothUI-style Expandable Journey Accordion (replaces 3 identical flat cards) */}
      <section className="border-t border-border bg-muted/40 py-16 md:py-22">
        <div className="container">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-5">
              <h2 className="type-section-title text-foreground">
                Sua jornada do Brasil até o campus americano
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground md:text-base">
                Foco exclusivo no ensino superior dos EUA: cada painel abaixo mostra como convertemos métricas acadêmicas, financeiras e imigratórias para a realidade do estudante brasileiro.
              </p>
            </div>

            <div className="lg:col-span-7 space-y-3">
              {JOURNEY_PANELS.map((panel) => {
                const isOpen = openId === panel.id;
                return (
                  <div
                    key={panel.id}
                    className="rounded-[12px] border border-border bg-card transition-colors duration-140"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenId(isOpen ? "" : panel.id)}
                      aria-expanded={isOpen}
                      className="flex w-full items-center justify-between gap-4 p-5 text-left"
                    >
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] bg-secondary text-primary">
                          {renderJourneyIcon(panel.icon)}
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-display text-base font-bold text-foreground">
                            {panel.title}
                          </h3>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {panel.summary}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="hidden sm:inline-block rounded-[4px] bg-muted px-2 py-1 font-mono text-[11px] font-semibold text-foreground">
                          {panel.metric}
                        </span>
                        <CaretDown
                          size={16}
                          weight="bold"
                          aria-hidden="true"
                          className={`text-muted-foreground transition-transform duration-200 ${
                            isOpen ? "rotate-180 text-primary" : ""
                          }`}
                        />
                      </div>
                    </button>

                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                          animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, height: "auto" }}
                          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                          transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
                          className="overflow-hidden"
                        >
                          <div className="border-t border-border px-5 py-4 text-sm leading-relaxed text-muted-foreground">
                            {panel.detail}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
