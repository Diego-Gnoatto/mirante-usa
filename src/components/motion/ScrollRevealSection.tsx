import * as React from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import {
  Trophy,
  CurrencyDollar,
  MapPinLine,
  GlobeHemisphereWest,
} from "@phosphor-icons/react";
import { BentoGrid, BentoGridItem } from "@/components/ui/bento-grid";

gsap.registerPlugin(ScrollTrigger, useGSAP);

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

const SCRUB_WORDS =
  "Sem promessas vagas de agência. Cruzamos dados federais americanos do IPEDS com câmbio real para revelar exatamente quanto custa estudar nos EUA.".split(
    " "
  );

function renderIcon(key: RankingBentoItem["iconKey"]) {
  switch (key) {
    case "trophy":
      return <Trophy size={20} weight="duotone" />;
    case "dollar":
      return <CurrencyDollar size={20} weight="duotone" />;
    case "map":
      return <MapPinLine size={20} weight="duotone" />;
    case "globe":
      return <GlobeHemisphereWest size={20} weight="duotone" />;
  }
}

export function ScrollRevealSection({ rankingItems }: ScrollRevealSectionProps) {
  const sectionRef = React.useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      gsap.from(".scrub-word", {
        opacity: 0.16,
        stagger: 0.06,
        ease: "none",
        scrollTrigger: {
          trigger: ".scrub-narrative",
          start: "top 82%",
          end: "bottom 52%",
          scrub: true,
        },
      });

      gsap.from(".bento-reveal-item", {
        scale: 0.94,
        y: 20,
        opacity: 0,
        duration: 0.6,
        stagger: 0.08,
        ease: "power3.out",
        clearProps: "transform",
        scrollTrigger: {
          trigger: ".bento-reveal-grid",
          start: "top 85%",
          once: true,
        },
      });
    },
    { scope: sectionRef }
  );

  return (
    <div ref={sectionRef}>
      {/* Scrubbed Text Reveal (GSAP ScrollTrigger) */}
      <section className="container py-20 md:py-28">
        <div className="scrub-narrative max-w-4xl">
          <p className="font-[var(--font-display)] text-2xl font-bold leading-snug tracking-tight text-[#111c24] md:text-4xl">
            {SCRUB_WORDS.map((word, idx) => (
              <span key={idx} className="scrub-word inline-block mr-[0.28em]">
                {word}
              </span>
            ))}
          </p>
        </div>
      </section>

      {/* Gapless 4-Column Bento Grid */}
      <section className="container pb-16 md:pb-24">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-[var(--font-display)] text-2xl font-bold tracking-tight text-[#111c24] md:text-3xl">
              Rankings por Objetivo
            </h2>
            <p className="mt-1 text-sm text-[#475560]">
              Listas automáticas baseadas em métricas federais e requisitos para o Brasil.
            </p>
          </div>
          <a
            href="/universidades"
            className="text-sm font-bold text-[#0f814d] hover:underline"
          >
            Explorar diretório completo →
          </a>
        </div>

        <BentoGrid className="bento-reveal-grid">
          {rankingItems.map((item) => (
            <BentoGridItem
              key={item.href}
              className={`bento-reveal-item ${item.spanClass}`}
              title={item.title}
              description={item.desc}
              href={item.href}
              icon={renderIcon(item.iconKey)}
              ctaLabel="Explorar ranking"
              header={
                item.spanClass.includes("row-span-2") ? (
                  <div className="flex items-center justify-between bg-gradient-to-br from-[#e6f4ed] to-[#f6f7f5] px-5 py-6">
                    <div>
                      <span className="inline-block rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#0f814d] shadow-xs">
                        {item.tag}
                      </span>
                      <p className="mt-3 font-[var(--font-display)] text-3xl font-extrabold tracking-tight text-[#0f814d]">
                        A+ a D-
                      </p>
                      <p className="text-xs font-medium text-[#475560]">
                        Metodologia transparente de boletim escolar
                      </p>
                    </div>
                  </div>
                ) : undefined
              }
            />
          ))}
        </BentoGrid>
      </section>
    </div>
  );
}
