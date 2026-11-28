import * as React from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { MagnifyingGlass, ArrowRight, ShieldCheck } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { GradeBadge } from "@/components/ui/badge";

gsap.registerPlugin(useGSAP);

interface QuickFilter {
  label: string;
  href: string;
}

interface HeroShowcaseProps {
  heroImageSrc: string;
  formattedRate: string;
  totalHits: number;
  quickFilters: QuickFilter[];
}

export function HeroShowcase({
  heroImageSrc,
  formattedRate,
  totalHits,
  quickFilters,
}: HeroShowcaseProps) {
  const containerRef = React.useRef<HTMLElement>(null);

  useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.from(".hero-stagger", {
        y: 18,
        opacity: 0,
        duration: 0.65,
        stagger: 0.08,
        clearProps: "transform",
      })
        .from(
          ".hero-media-frame",
          {
            scale: 0.95,
            opacity: 0,
            duration: 0.8,
            clearProps: "transform",
          },
          "-=0.45"
        )
        .from(
          ".hero-floating-card",
          {
            y: 22,
            opacity: 0,
            duration: 0.6,
            clearProps: "transform",
          },
          "-=0.4"
        );
    },
    { scope: containerRef }
  );

  return (
    <section
      ref={containerRef}
      className="relative overflow-hidden border-b border-[#dbe2dd] bg-white"
    >
      {/* Subtle Niche emerald ambient wash — zero purple/blue AI gradients */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 right-0 h-[520px] w-[520px] rounded-full bg-[#e6f4ed]/70 blur-3xl"
      />

      <div className="container relative z-10 py-14 md:py-20">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left editorial column */}
          <div className="lg:col-span-7">
            <h1 className="hero-stagger max-w-5xl font-[var(--font-display)] text-[clamp(2.35rem,4.5vw,3.75rem)] font-extrabold leading-[1.06] tracking-[-0.03em] text-[#111c24]">
              Encontre sua universidade nos EUA com{" "}
              <span className="text-[#0f814d]">custos reais em real.</span>
            </h1>

            <p className="hero-stagger mt-5 max-w-[60ch] text-base leading-relaxed text-[#475560] md:text-lg">
              Compare anuidade out-of-state, taxa de aceitação, boletins de A+ a D- e
              requisitos para brasileiros com dados oficiais do governo americano (IPEDS).
            </p>

            <form
              action="/universidades"
              method="get"
              className="hero-stagger mt-7 flex max-w-xl flex-col gap-2.5 sm:flex-row"
            >
              <label htmlFor="home-search-input" className="sr-only">
                Buscar universidade, cidade, estado ou curso
              </label>
              <div className="relative flex flex-1 items-center">
                <MagnifyingGlass
                  size={18}
                  weight="bold"
                  className="pointer-events-none absolute left-3.5 text-[#66757f]"
                />
                <input
                  id="home-search-input"
                  type="search"
                  name="q"
                  placeholder="Busque por universidade, cidade ou estado (ex: FL)..."
                  className="h-12 w-full rounded-[10px] border border-[#bec9c2] bg-white pl-10 pr-4 text-sm text-[#111c24] placeholder:text-[#66757f] transition-[border-color,box-shadow] duration-150 focus:border-[#0f814d] focus:shadow-[0_0_0_3px_#e6f4ed] focus:outline-none"
                />
              </div>
              <Button type="submit" size="lg" className="h-12 px-6">
                Buscar
                <ArrowRight size={16} weight="bold" />
              </Button>
            </form>

            <div
              className="hero-stagger mt-4 flex flex-wrap items-center gap-2"
              aria-label="Atalhos de busca"
            >
              {quickFilters.map((chip) => (
                <a
                  key={chip.href}
                  href={chip.href}
                  className="inline-flex items-center rounded-full border border-[#dbe2dd] bg-[#f6f7f5] px-3 py-1 text-xs font-semibold text-[#475560] transition-[border-color,color,background-color] duration-150 hover:border-[#0f814d] hover:bg-[#e6f4ed] hover:text-[#0f814d]"
                >
                  {chip.label}
                </a>
              ))}
            </div>
          </div>

          {/* Right editorial campus photography + Niche Report Card preview */}
          <div className="relative lg:col-span-5">
            <div className="hero-media-frame group relative overflow-hidden rounded-[18px] border border-[#dbe2dd] bg-[#edf1ee] shadow-[0_20px_44px_-12px_rgba(17,28,36,0.16)]">
              <img
                src={heroImageSrc}
                alt="Campus universitário americano arborizado ao entardecer"
                className="aspect-[4/3] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#111c24]/55 via-transparent to-transparent"
              />
              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs font-medium text-white/90">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck size={15} weight="fill" className="text-[#bce3cf]" />
                  {totalHits > 0
                    ? `${totalHits} universidades indexadas`
                    : "Base federal US IPEDS"}
                </span>
                <span className="tabular-nums font-semibold">
                  US$ 1 = R$ {formattedRate}
                </span>
              </div>
            </div>

            {/* Overlapping Niche-style mini Report Card */}
            <div className="hero-floating-card mt-4 rounded-[14px] border border-[#dbe2dd] bg-white/95 p-4 shadow-[0_12px_28px_-6px_rgba(17,28,36,0.14)] backdrop-blur-md sm:absolute sm:-bottom-5 sm:-left-6 sm:mt-0 sm:w-[270px]">
              <div className="flex items-center gap-3">
                <GradeBadge grade="A+" size="md" />
                <div className="min-w-0">
                  <p className="truncate font-[var(--font-display)] text-sm font-bold text-[#111c24]">
                    Boletim NicheEdu
                  </p>
                  <p className="text-xs text-[#475560]">
                    Acadêmico · Custo · Suporte BR
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
