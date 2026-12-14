import * as React from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { MagnifyingGlass } from "@phosphor-icons/react/dist/csr/MagnifyingGlass";
import { ArrowRight } from "@phosphor-icons/react/dist/csr/ArrowRight";
import { ShieldCheck } from "@phosphor-icons/react/dist/csr/ShieldCheck";
import { SlidersHorizontal } from "@phosphor-icons/react/dist/csr/SlidersHorizontal";
import { Button } from "@/components/ui/button";

gsap.registerPlugin(useGSAP);

interface QuickFilter {
  label: string;
  href: string;
}

export interface FeaturedReportCard {
  name: string;
  slug: string;
  city: string;
  state: string;
  grade: string;
  tuitionUsd: number;
  tag: string;
}

interface HeroShowcaseProps {
  heroImageSrc: string;
  fxRate: number;
  totalHits: number;
  quickFilters: QuickFilter[];
  featuredCard: FeaturedReportCard;
}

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
  const containerRef = React.useRef<HTMLElement>(null);
  const [liveFxRate, setLiveFxRate] = React.useState(initialFxRate);

  React.useEffect(() => {
    const onFx = (event: Event) => {
      const detail = (event as CustomEvent<{ rate?: number }>).detail;
      if (typeof detail?.rate === "number" && Number.isFinite(detail.rate) && detail.rate > 0) {
        setLiveFxRate(detail.rate);
      }
    };
    window.addEventListener("mirante:fx-updated", onFx);
    return () => window.removeEventListener("mirante:fx-updated", onFx);
  }, []);

  useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.fromTo(
        ".hero-stagger",
        { y: 8 },
        {
          y: 0,
          duration: 0.48,
          stagger: 0.06,
          clearProps: "transform",
        }
      ).fromTo(
        ".hero-media-frame",
        { scale: 0.985 },
        {
          scale: 1,
          duration: 0.55,
          clearProps: "transform",
        },
        "-=0.38"
      );
    },
    { scope: containerRef }
  );

  const estBrl = Math.round(featuredCard.tuitionUsd * liveFxRate);

  return (
    <section
      ref={containerRef}
      className="relative overflow-hidden bg-gradient-to-br from-[#0B1F3A] via-[#0B1F3A] to-[#071529] text-white"
    >
      {/* Calibrated deep collegiate navy radial light — zero AI purple */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-36 right-[-6%] h-[480px] w-[480px] rounded-full bg-[#1D4ED8]/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 left-[-8%] h-[360px] w-[360px] rounded-full bg-[#DC2626]/12 blur-3xl"
      />

      <div className="container relative z-10 py-14 md:py-20">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left editorial column: wide 2-3 line H1 rule */}
          <div className="lg:col-span-7">
            <h1 className="hero-stagger max-w-5xl font-display text-[clamp(2.45rem,4.3vw,3.9rem)] font-bold leading-[1.08] tracking-[-0.02em] text-white">
              Encontre sua universidade nos EUA{" "}
              <span className="italic font-semibold text-[#93C5FD] underline decoration-[#DC2626] decoration-[4px] underline-offset-[7px]">
                com clareza financeira.
              </span>
            </h1>

            <p className="hero-stagger mt-5 max-w-[58ch] text-base leading-relaxed text-[#CBD5E1] md:text-lg">
              Compare bolsas reais, converta seu histórico escolar brasileiro para GPA americano
              e simule o custo anual em Reais com câmbio comercial ao vivo.
            </p>

            {/* Immediate Spotlight Search Bar */}
            <form
              action="/universidades"
              method="get"
              className="hero-stagger mt-7 flex max-w-xl flex-col gap-2 rounded-[16px] bg-white p-1.5 shadow-[0_18px_38px_-10px_rgba(0,0,0,0.45)] sm:flex-row sm:items-center"
            >
              <label htmlFor="home-search-input" className="sr-only">
                Buscar universidade, cidade, estado ou curso nos EUA
              </label>
              <div className="relative flex flex-1 items-center">
                <MagnifyingGlass
                  size={18}
                  weight="bold"
                  className="pointer-events-none absolute left-3.5 text-[#64748B]"
                />
                <input
                  id="home-search-input"
                  type="search"
                  name="q"
                  placeholder="Buscar universidade, curso ou estado (ex: FL, MIT)..."
                  className="h-11 w-full rounded-[12px] bg-transparent pl-10 pr-3 text-sm font-medium text-[#1D1D1F] placeholder:text-[#64748B] focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  className="h-11 flex-1 rounded-[12px] px-5 sm:flex-none"
                >
                  Buscar
                  <ArrowRight size={15} weight="bold" />
                </Button>
                <a
                  href="#simulador"
                  data-scroll-to="#simulador"
                  className="inline-flex h-11 items-center gap-1.5 rounded-[12px] border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 text-xs font-bold text-[#0B1F3A] transition-colors duration-150 hover:bg-[#DBEAFE] active:scale-[0.97]"
                >
                  <SlidersHorizontal size={14} weight="bold" className="text-[#0071E3]" />
                  <span>Simular</span>
                </a>
              </div>
            </form>

            {/* Clickable Brazil->US discovery chips */}
            <div
              className="hero-stagger mt-4 flex flex-wrap items-center gap-2"
              aria-label="Filtros rápidos de descoberta"
            >
              {quickFilters.map((chip, idx) => (
                <a
                  key={chip.href}
                  href={chip.href}
                  className={
                    idx === 0
                      ? "inline-flex items-center rounded-full border border-[#F87171]/50 bg-[#DC2626]/20 px-3.5 py-1.5 text-xs font-semibold text-white transition-[background-color,border-color,transform] duration-150 hover:bg-[#DC2626]/35 active:scale-[0.97]"
                      : "inline-flex items-center rounded-full border border-white/18 bg-white/[0.08] px-3.5 py-1.5 text-xs font-semibold text-[#E2E8F0] transition-[background-color,border-color,transform] duration-150 hover:border-white/35 hover:bg-white/[0.15] hover:text-white active:scale-[0.97]"
                  }
                >
                  {chip.label}
                </a>
              ))}
            </div>
          </div>

          {/* Right campus photography + frosted MiranteUSA Rating */}
          <div className="relative lg:col-span-5">
            <div className="hero-media-frame group relative overflow-hidden rounded-[22px] border border-white/15 bg-[#071529] shadow-[0_24px_48px_-12px_rgba(0,0,0,0.5)]">
              <picture>
                {heroImageSrc.endsWith(".jpg") && (
                  <>
                    <source
                      srcSet={heroImageSrc.replace(/\.jpg$/i, ".avif")}
                      type="image/avif"
                    />
                    <source
                      srcSet={heroImageSrc.replace(/\.jpg$/i, ".webp")}
                      type="image/webp"
                    />
                  </>
                )}
                <img
                  src={heroImageSrc}
                  alt={`Campus da ${featuredCard.name}`}
                  width={1200}
                  height={670}
                  fetchPriority="high"
                  decoding="async"
                  className="aspect-[4/3] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                />
              </picture>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#071529]/65 via-transparent to-transparent"
              />
              <div className="absolute bottom-3.5 right-4 flex items-center gap-1.5 text-xs font-semibold text-white/90">
                <ShieldCheck size={15} weight="fill" className="text-[#93C5FD]" />
                <span>
                  {totalHits > 0
                    ? `${totalHits} universidades oficiais`
                    : "Base oficial dos EUA"}
                </span>
              </div>
            </div>

            {/* Overlapping Frosted Featured University card (no rating shown until v2 brainstorm) */}
            <div className="hero-floating-wrap mt-4 sm:absolute sm:-bottom-5 sm:-left-6 sm:mt-0 sm:w-[310px]">
              <a
                href={`/universidade/${featuredCard.slug}`}
                onClick={() => {
                  const tracker = (window as unknown as {
                    miranteTrack?: (e: string, p?: Record<string, unknown>) => void;
                  }).miranteTrack;
                  tracker?.("hero_featured_click", { slug: featuredCard.slug });
                }}
                className="hero-floating-card block rounded-[20px] border border-white/75 bg-white/94 p-4 text-[#1D1D1F] shadow-[0_20px_42px_-10px_rgba(7,21,41,0.42)] backdrop-blur-md"
              >
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#64748B]">
                    Universidade em Destaque
                  </span>
                  <span className="rounded-full bg-[#FEF2F2] px-2.5 py-0.5 text-[10.5px] font-bold text-[#DC2626]">
                    {featuredCard.tag}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-display text-[17px] font-semibold tracking-[-0.01em] text-[#0B1F3A]">
                      {featuredCard.name}
                    </p>
                    <p className="truncate text-xs text-[#475569]">
                      {featuredCard.city}, {featuredCard.state}
                    </p>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2.5 border-t border-[#E2E8F0] pt-2.5">
                  <div>
                    <span className="block text-[10.5px] text-[#64748B]">
                      Anuidade (Out-of-State)
                    </span>
                    <strong className="font-mono text-xs font-bold tabular-nums text-[#1D1D1F]">
                      {usdFmt.format(featuredCard.tuitionUsd)}/ano
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[10.5px] text-[#64748B]">
                      Em Reais (ao vivo)
                    </span>
                    <strong className="font-mono text-xs font-bold tabular-nums text-[#0071E3]">
                      {brlFmt.format(estBrl)}/ano
                    </strong>
                  </div>
                </div>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
