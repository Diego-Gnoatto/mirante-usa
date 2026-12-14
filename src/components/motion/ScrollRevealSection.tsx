import * as React from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { Trophy } from "@phosphor-icons/react/dist/csr/Trophy";
import { CurrencyDollar } from "@phosphor-icons/react/dist/csr/CurrencyDollar";
import { MapPinLine } from "@phosphor-icons/react/dist/csr/MapPinLine";
import { GlobeHemisphereWest } from "@phosphor-icons/react/dist/csr/GlobeHemisphereWest";
import { GraduationCap } from "@phosphor-icons/react/dist/csr/GraduationCap";
import { Scales } from "@phosphor-icons/react/dist/csr/Scales";
import { AirplaneTilt } from "@phosphor-icons/react/dist/csr/AirplaneTilt";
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
  "Cruzamos dados oficiais do governo americano com câmbio real para revelar quanto custa estudar nos EUA.".split(
    " "
  );

const JOURNEY_STEPS = [
  {
    icon: "grad",
    title: "Equivalência BR → GPA 4.0",
    desc: "Converta sua média de 0 a 10 para o padrão americano e identifique opções Safety, Target e Reach sem achismo.",
  },
  {
    icon: "scales",
    title: "Custo Líquido Real em Reais",
    desc: "Compare anuidade out-of-state, moradia, bolsas internacionais e câmbio ao vivo — sem ilusão de subsídios domésticos.",
  },
  {
    icon: "visa",
    title: "Duolingo, WES & Visto F-1",
    desc: "Filtre direto por aceitação de Duolingo English Test, isenção de inglês, avaliação WES e histórico de aceitação.",
  },
] as const;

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

function renderJourneyIcon(key: (typeof JOURNEY_STEPS)[number]["icon"]) {
  switch (key) {
    case "grad":
      return <GraduationCap size={20} weight="duotone" />;
    case "scales":
      return <Scales size={20} weight="duotone" />;
    case "visa":
      return <AirplaneTilt size={20} weight="duotone" />;
  }
}

export function ScrollRevealSection({ rankingItems }: ScrollRevealSectionProps) {
  const sectionRef = React.useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      gsap.to(".scrub-word", {
        opacity: 1,
        stagger: 0.05,
        ease: "none",
        scrollTrigger: {
          trigger: ".scrub-narrative",
          start: "top 82%",
          end: "bottom 54%",
          scrub: true,
        },
      });

      gsap.to(".bento-reveal-item", {
        scale: 1,
        y: 0,
        opacity: 1,
        duration: 0.55,
        stagger: 0.08,
        ease: "power3.out",
        scrollTrigger: {
          trigger: ".bento-reveal-grid",
          start: "top 85%",
          once: true,
        },
      });

      gsap.to(".journey-reveal-card", {
        y: 0,
        opacity: 1,
        duration: 0.5,
        stagger: 0.09,
        ease: "power3.out",
        scrollTrigger: {
          trigger: ".journey-reveal-grid",
          start: "top 86%",
          once: true,
        },
      });
    },
    { scope: sectionRef }
  );

  return (
    <div ref={sectionRef}>
      {/* Scrubbed Text Reveal (GSAP ScrollTrigger + Lenis) */}
      <section className="container py-20 md:py-28">
        <div className="scrub-narrative max-w-5xl">
          <p
            style={{ fontOpticalSizing: "auto", fontVariationSettings: '"SOFT" 100, "WONK" 0' }}
            className="font-display text-2xl font-semibold leading-[1.2] tracking-[-0.018em] text-[#0B1F3A] md:text-[38px]"
          >
            {SCRUB_WORDS.map((word, idx) => (
              <span key={idx} className="scrub-word inline-block mr-[0.26em]">
                {word}
              </span>
            ))}
          </p>
        </div>
      </section>

      {/* Gapless 4-Column Bento Grid */}
      <section className="container pb-20 md:pb-28">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-[-0.018em] text-[#0B1F3A] md:text-[32px]">
              Rankings por Objetivo
            </h2>
            <p className="mt-1 text-sm text-[#475569]">
              Listas automáticas baseadas em métricas federais e critérios práticos para brasileiros.
            </p>
          </div>
          <a
            href="/universidades"
            className="text-sm font-bold text-[#0071E3] hover:underline"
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
                  <div className="flex items-center justify-between bg-gradient-to-br from-[#0B1F3A] to-[#071529] px-5 py-6 text-white">
                    <div>
                      <span className="inline-block rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold text-[#93C5FD]">
                        {item.tag}
                      </span>
                      <p className="mt-3 font-display text-3xl font-bold tracking-[-0.015em] text-white">
                        A+ a D-
                      </p>
                      <p className="text-xs font-medium text-[#CBD5E1]">
                        Boletim MiranteUSA com dados oficiais dos EUA
                      </p>
                    </div>
                  </div>
                ) : undefined
              }
            />
          ))}
        </BentoGrid>
      </section>

      {/* Guided Brazil -> US Discovery Journey (strictly higher-ed focused) */}
      <section className="border-t border-[#0B1F3A]/[0.08] bg-white py-20 md:py-24">
        <div className="container">
          <div className="mb-10 max-w-2xl">
            <h2 className="font-display text-2xl font-bold tracking-[-0.018em] text-[#0B1F3A] md:text-[32px]">
              Sua jornada do Brasil até o campus americano
            </h2>
            <p className="mt-2 text-sm text-[#475569] md:text-base">
              Sem distrações de imóveis ou escolas locais: tudo aqui existe para responder se a universidade cabe no seu bolso e no seu histórico.
            </p>
          </div>

          <div className="journey-reveal-grid grid grid-cols-1 gap-5 md:grid-cols-3">
            {JOURNEY_STEPS.map((step) => (
              <div
                key={step.title}
                className="journey-reveal-card rounded-[20px] border border-[#0B1F3A]/[0.08] bg-[#F5F5F7] p-6"
              >
                <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-[12px] bg-[#0B1F3A] text-white shadow-[0_4px_12px_rgba(11,31,58,0.2)]">
                  {renderJourneyIcon(step.icon)}
                </div>
                <h3 className="font-display text-[17px] font-semibold tracking-[-0.01em] text-[#0B1F3A]">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#475569]">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
