import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  MagnifyingGlass,
  ArrowRight,
  SlidersHorizontal,
  Sparkle,
  X,
  CheckCircle,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { GradeBadge, Badge } from "@/components/ui/badge";

interface QuickFilter {
  label: string;
  href: string;
}

export interface FeaturedSpecimenPillar {
  label: string;
  grade: string;
  score: number | null;
}

export interface FeaturedReportCard {
  name: string;
  slug: string;
  city: string;
  state: string;
  grade: string;
  tuitionUsd: number;
  tag: string;
  carnegieTier?: string | null;
  stemCount?: number | null;
  noFee?: boolean;
  medianEarnings10yr?: number | null;
  pillars?: FeaturedSpecimenPillar[];
}

interface HeroShowcaseProps {
  heroImageSrc: string;
  fxRate: number;
  totalHits: number;
  quickFilters: QuickFilter[];
  featuredCard: FeaturedReportCard;
}

const SEARCH_SUGGESTIONS = [
  { label: "University of Akron (UAkron, OH)", query: "UAkron" },
  { label: "MIT - Massachusetts Institute of Technology", query: "MIT" },
  { label: "FIU - Florida International University (Miami)", query: "FIU" },
  { label: "Boston University (BU, MA)", query: "BU" },
  { label: "Ciência da Computação (STEM OPT)", query: "Computação" },
  { label: "Engenharia Mecânica e Aeroespacial", query: "Engenharia" },
] as const;

const usdFmt = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const brlFmt = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 0,
});

export function HeroShowcase({
  heroImageSrc,
  fxRate: initialFxRate,
  totalHits,
  quickFilters,
  featuredCard,
}: HeroShowcaseProps) {
  const prefersReducedMotion = useReducedMotion();
  const [liveFxRate, setLiveFxRate] = React.useState(initialFxRate);
  const [queryText, setQueryText] = React.useState("");
  const [comboOpen, setComboOpen] = React.useState(false);
  const [specOpen, setSpecOpen] = React.useState(false);
  const comboRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const onFx = (event: Event) => {
      const detail = (event as CustomEvent<{ rate?: number }>).detail;
      if (typeof detail?.rate === "number" && Number.isFinite(detail.rate) && detail.rate > 0) {
        setLiveFxRate(detail.rate);
      }
    };
    const onDocClick = (event: MouseEvent) => {
      if (comboRef.current && !comboRef.current.contains(event.target as Node)) {
        setComboOpen(false);
      }
    };
    window.addEventListener("niche:fx-updated", onFx);
    document.addEventListener("mousedown", onDocClick);
    return () => {
      window.removeEventListener("niche:fx-updated", onFx);
      document.removeEventListener("mousedown", onDocClick);
    };
  }, []);

  const filteredSuggestions = React.useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return SEARCH_SUGGESTIONS;
    return SEARCH_SUGGESTIONS.filter(
      (s) => s.label.toLowerCase().includes(q) || s.query.toLowerCase().includes(q)
    );
  }, [queryText]);

  const estBrl = Math.round(featuredCard.tuitionUsd * liveFxRate);

  return (
    <section className="relative border-b border-border bg-background text-foreground">
      <div className="container py-10 md:py-16 lg:min-h-[calc(100dvh-64px)] lg:flex lg:items-center">
        <div className="grid w-full grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left 7 cols: Wide architectural H1 + Combobox Search */}
          <div className="lg:col-span-7">
            <h1 className="max-w-5xl type-hero-display text-foreground">
              Decida sua faculdade nos EUA com{" "}
              <span className="italic font-semibold text-primary underline decoration-[#B91C1C]/75 decoration-[3px] underline-offset-[6px] pb-1">
                transparência financeira.
              </span>
            </h1>

            <p className="mt-4 max-w-[58ch] text-base leading-relaxed text-muted-foreground md:text-[17px]">
              Cruze custos reais em Reais, retorno salarial em 10 anos, impacto científico e elegibilidade STEM OPT em um só lugar.
            </p>

            {/* Combobox-grade Spotlight Search */}
            <div ref={comboRef} className="relative mt-6 max-w-xl">
              <form
                action="/universidades"
                method="get"
                className="flex flex-col gap-2 rounded-[12px] border border-border bg-card p-1.5 shadow-[var(--shadow-sm)] sm:flex-row sm:items-center"
              >
                <label htmlFor="home-search-input" className="sr-only">
                  Buscar universidade, sigla, estado ou curso nos EUA
                </label>
                <div className="relative flex flex-1 items-center">
                  <MagnifyingGlass
                    size={18}
                    weight="bold"
                    className="pointer-events-none absolute left-3 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <input
                    id="home-search-input"
                    type="search"
                    name="q"
                    value={queryText}
                    onFocus={() => setComboOpen(true)}
                    onChange={(e) => {
                      setQueryText(e.target.value);
                      setComboOpen(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") setComboOpen(false);
                    }}
                    placeholder="Buscar por nome, sigla (UAkron, MIT, BU) ou curso..."
                    className="h-10 w-full rounded-[8px] bg-transparent pl-9 pr-3 text-sm font-medium text-foreground placeholder:text-muted-foreground focus:outline-none"
                    autoComplete="off"
                    aria-expanded={comboOpen}
                    aria-controls="home-search-suggestions"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <Button type="submit" variant="primary" size="md" className="h-10 flex-1 sm:flex-none">
                    Buscar
                    <ArrowRight size={15} weight="bold" aria-hidden="true" />
                  </Button>
                  <a
                    href="#simulador"
                    data-scroll-to="#simulador"
                    className="inline-flex h-10 items-center gap-1.5 rounded-[8px] border border-[var(--border)] bg-[var(--muted)] px-3.5 text-xs font-bold text-[var(--foreground)] hover:bg-[var(--secondary)] hover:text-[var(--color-brand)] active:scale-[0.97] dark:bg-[#1E293B] dark:text-[#F8FAFC]"
                  >
                    <SlidersHorizontal size={14} weight="bold" className="text-primary" aria-hidden="true" />
                    <span>Simular</span>
                  </a>
                </div>
              </form>

              {comboOpen && filteredSuggestions.length > 0 && (
                <div
                  id="home-search-suggestions"
                  role="listbox"
                  className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 rounded-[10px] border border-border bg-popover p-1.5 shadow-[var(--shadow-lg)]"
                >
                  <div className="px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Atalhos por sigla e área
                  </div>
                  {filteredSuggestions.map((item) => (
                    <a
                      key={item.query}
                      href={`/universidades?q=${encodeURIComponent(item.query)}`}
                      role="option"
                      className="flex items-center justify-between rounded-[6px] px-2.5 py-2 text-xs font-medium text-foreground transition-colors duration-120 hover:bg-muted"
                    >
                      <span>{item.label}</span>
                      <span className="font-mono text-[11px] text-primary">Abrir →</span>
                    </a>
                  ))}
                </div>
              )}
            </div>

            {/* Discovery filter pills */}
            <div
              className="mt-4 flex flex-wrap items-center gap-2"
              aria-label="Filtros rápidos de descoberta"
            >
              {quickFilters.map((chip, idx) => (
                <a
                  key={chip.href}
                  href={chip.href}
                  className={
                    idx === 0
                      ? "inline-flex items-center rounded-[6px] border border-[var(--color-brand-muted)] bg-[var(--secondary)] px-3 py-1.5 text-xs font-semibold text-[var(--secondary-foreground)] hover:border-[var(--primary)] dark:bg-[#1E3A8A]/45 dark:text-[#DBEAFE] dark:border-[#60A5FA]/45"
                      : "inline-flex items-center rounded-[6px] border border-[var(--border)] bg-[var(--card)] px-3 py-1.5 text-xs font-semibold text-[var(--muted-foreground)] hover:border-primary/50 hover:text-[var(--foreground)] dark:text-[#CBD5E1]"
                  }
                >
                  {chip.label}
                </a>
              ))}
            </div>
          </div>

          {/* Right 5 cols: Campus Plate + Double-Bezel Observatory Report Specimen */}
          <div className="relative lg:col-span-5">
            <div className="double-bezel-outer">
              <div className="double-bezel-inner overflow-hidden">
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted">
                  <img
                    src={heroImageSrc}
                    alt={`Campus da ${featuredCard.name}`}
                    width={1200}
                    height={670}
                    fetchPriority="high"
                    className="h-full w-full object-cover"
                  />
                  <div className="border-t border-border bg-card/92 px-4 py-2 text-xs font-semibold text-muted-foreground backdrop-blur-sm flex items-center justify-between">
                    <span>{featuredCard.city}, {featuredCard.state}</span>
                    <span className="font-mono text-[11px] text-foreground">
                      {totalHits > 0 ? `${totalHits} universidades verificadas` : "Base oficial dos EUA"}
                    </span>
                  </div>
                </div>

                {/* Observatory Specimen Panel */}
                <div className="p-4 sm:p-5">
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-muted-foreground">
                      Boletim Multi-API em Destaque
                    </span>
                    <div className="flex items-center gap-1.5">
                      {featuredCard.noFee && (
                        <Badge variant="emerald">Taxa US$ 0</Badge>
                      )}
                      {featuredCard.carnegieTier && (
                        <Badge variant="brand">{featuredCard.carnegieTier}</Badge>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3.5">
                    <GradeBadge grade={featuredCard.grade} size="md" />
                    <div className="min-w-0 flex-1">
                      <a
                        href={`/universidade/${featuredCard.slug}`}
                        className="block line-clamp-2 sm:truncate font-display text-lg font-bold tracking-[-0.015em] text-foreground hover:text-primary"
                      >
                        {featuredCard.name}
                      </a>
                      <p className="truncate text-xs text-muted-foreground">
                        {featuredCard.stemCount
                          ? `${featuredCard.stemCount} cursos elegíveis STEM OPT (3 anos)`
                          : featuredCard.tag}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3.5 grid grid-cols-3 gap-2.5 border-t border-border pt-3">
                    <div>
                      <span className="block text-[10.5px] font-medium text-muted-foreground">
                        Anuidade (USD)
                      </span>
                      <strong className="type-metric-mono text-xs font-bold text-foreground">
                        {usdFmt.format(featuredCard.tuitionUsd)}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-[10.5px] font-medium text-muted-foreground">
                        Em Reais (BRL)
                      </span>
                      <strong className="type-metric-mono text-xs font-bold text-primary">
                        {brlFmt.format(estBrl)}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-[10.5px] font-medium text-muted-foreground">
                        Salário 10 anos
                      </span>
                      <strong className="type-metric-mono text-xs font-bold text-foreground">
                        {featuredCard.medianEarnings10yr
                          ? usdFmt.format(featuredCard.medianEarnings10yr)
                          : "Scorecard"}
                      </strong>
                    </div>
                  </div>

                  <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                    <a
                      href={`/universidade/${featuredCard.slug}`}
                      className="text-xs font-bold text-primary hover:underline"
                    >
                      Abrir perfil completo →
                    </a>
                    {featuredCard.pillars && featuredCard.pillars.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSpecOpen((prev) => !prev)}
                        className="inline-flex items-center gap-1 rounded-[6px] border border-border bg-muted px-2.5 py-1 text-[11px] font-semibold text-foreground transition-colors hover:border-primary/50"
                        aria-expanded={specOpen}
                      >
                        <Sparkle size={12} weight="bold" className="text-primary" aria-hidden="true" />
                        <span>{specOpen ? "Ocultar pilares" : "Auditar Rating v2"}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Morphing Inline Breakdown Overlay / Drawer */}
            <AnimatePresence>
              {specOpen && featuredCard.pillars && (
                <motion.div
                  initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.98 }}
                  transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                  className="mt-3 rounded-[12px] border border-border bg-card p-4 shadow-[var(--shadow-lg)]"
                  role="region"
                  aria-label="Auditoria dos 5 pilares do Rating v2"
                >
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="text-xs font-bold text-foreground">
                      Composição Auditável ({featuredCard.name})
                    </span>
                    <button
                      type="button"
                      onClick={() => setSpecOpen(false)}
                      aria-label="Fechar auditoria do Rating v2"
                      className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      <X size={14} weight="bold" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {featuredCard.pillars.map((p) => (
                      <div
                        key={p.label}
                        className="flex items-center justify-between rounded-[6px] bg-muted/70 px-2.5 py-1.5 text-xs"
                      >
                        <span className="flex items-center gap-1.5 font-medium text-foreground">
                          <CheckCircle size={13} weight="fill" className="text-primary" aria-hidden="true" />
                          {p.label}
                        </span>
                        <span className="type-metric-mono font-bold text-foreground">
                          {p.grade} {p.score !== null ? `(${Math.round(p.score)}/100)` : ""}
                        </span>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
