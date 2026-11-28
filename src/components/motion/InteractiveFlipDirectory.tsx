import * as React from "react";
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import { MapPin, ArrowRight, Plus, Check } from "@phosphor-icons/react";
import { SpotlightCard } from "@/components/ui/spotlight-card";
import { GradeBadge, Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

gsap.registerPlugin(Flip);

export interface FlipInstitutionItem {
  unitid: number;
  slug: string;
  inst_name: string;
  city: string;
  state_abbr: string;
  inst_control: number;
  overall_grade: string | null;
  out_of_state_tuition_usd: number | null;
  avg_net_price_usd: number | null;
  acceptance_rate: number | null;
  sat_75th_total: number | null;
  duolingo_accepted: boolean;
  english_waiver_available: boolean;
  intl_scholarships_available: boolean;
  accepts_enem: boolean;
  top_majors_pt: string[];
}

interface InteractiveFlipDirectoryProps {
  institutions: FlipInstitutionItem[];
  fxRate: number;
}

type FilterKey = "all" | "gradeA" | "affordable" | "duolingo" | "florida";

const FILTER_TABS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "Todos os destaques" },
  { key: "gradeA", label: "Nota A" },
  { key: "affordable", label: "Até US$ 35 mil" },
  { key: "duolingo", label: "Aceita Duolingo" },
  { key: "florida", label: "Flórida (FL)" },
];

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

export function InteractiveFlipDirectory({
  institutions,
  fxRate,
}: InteractiveFlipDirectoryProps) {
  const [activeFilter, setActiveFilter] = React.useState<FilterKey>("all");
  const [comparedIds, setComparedIds] = React.useState<number[]>([]);
  const gridRef = React.useRef<HTMLDivElement>(null);
  const flipStateRef = React.useRef<Flip.FlipState | null>(null);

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
    syncCompare();
    window.addEventListener("storage", syncCompare);
    window.addEventListener("niche:results-updated", syncCompare);
    window.addEventListener("niche:compare-changed", syncCompare);
    return () => {
      window.removeEventListener("storage", syncCompare);
      window.removeEventListener("niche:results-updated", syncCompare);
      window.removeEventListener("niche:compare-changed", syncCompare);
    };
  }, []);

  const filtered = React.useMemo(() => {
    switch (activeFilter) {
      case "gradeA":
        return institutions.filter((i) => (i.overall_grade || "").startsWith("A"));
      case "affordable":
        return institutions.filter(
          (i) => i.out_of_state_tuition_usd !== null && i.out_of_state_tuition_usd <= 35000
        );
      case "duolingo":
        return institutions.filter((i) => i.duolingo_accepted);
      case "florida":
        return institutions.filter((i) => i.state_abbr === "FL");
      default:
        return institutions;
    }
  }, [activeFilter, institutions]);

  const handleTabChange = (next: FilterKey) => {
    if (next === activeFilter) return;
    if (gridRef.current && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      flipStateRef.current = Flip.getState(gridRef.current.querySelectorAll("[data-flip-card]"));
    }
    setActiveFilter(next);
  };

  React.useLayoutEffect(() => {
    if (!flipStateRef.current || !gridRef.current) return;
    const state = flipStateRef.current;
    flipStateRef.current = null;
    Flip.from(state, {
      duration: 0.45,
      ease: "power3.out",
      stagger: 0.035,
      scale: true,
      onEnter: (elements) =>
        gsap.fromTo(
          elements,
          { opacity: 0, scale: 0.94 },
          { opacity: 1, scale: 1, duration: 0.3, ease: "power2.out" }
        ),
    });
  }, [filtered]);

  return (
    <div>
      {/* HeroUI / shadcn-style segmented filter tabs */}
      <div
        role="tablist"
        aria-label="Filtrar destaques com transição"
        className="mb-6 flex flex-wrap items-center gap-2"
      >
        {FILTER_TABS.map((tab) => {
          const isActive = activeFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => handleTabChange(tab.key)}
              className={cn(
                "cursor-pointer rounded-full px-4 py-2 text-xs font-semibold transition-[background-color,color,border-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
                isActive
                  ? "bg-[#177333] text-white shadow-[0_2px_8px_rgba(23,115,51,0.28)]"
                  : "border border-[#e0ded8] bg-white text-[#4f5962] hover:border-[#177333]/50 hover:text-[#1f2428]"
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-[16px] border border-[#e0ded8] bg-white p-8 text-center">
          <p className="text-sm font-semibold text-[#1f2428]">
            Nenhuma universidade neste recorte entre os destaques.
          </p>
          <a
            href="/universidades"
            className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#177333] hover:underline"
          >
            Ver todas no diretório completo →
          </a>
        </div>
      ) : (
        <div ref={gridRef} className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((inst) => {
            const tuitionUsd =
              inst.out_of_state_tuition_usd !== null
                ? usdFmt.format(inst.out_of_state_tuition_usd)
                : "Não informado";
            const tuitionBrl =
              inst.out_of_state_tuition_usd !== null
                ? `≈ ${brlFmt.format(Math.round(inst.out_of_state_tuition_usd * fxRate))}/ano`
                : "BRL indisponível";
            const acceptText =
              inst.acceptance_rate !== null
                ? `${inst.acceptance_rate.toFixed(1).replace(".", ",")}%`
                : "N/D";
            const isCompared = comparedIds.includes(inst.unitid);

            return (
              <SpotlightCard
                key={inst.unitid}
                data-flip-card
                data-flip-id={`univ-${inst.unitid}`}
                className="flex flex-col justify-between p-5"
              >
                <div>
                  <div className="flex items-start gap-3.5">
                    <GradeBadge grade={inst.overall_grade} size="md" />
                    <div className="min-w-0 flex-1">
                      <h3 className="font-[var(--font-display)] text-base font-bold leading-snug text-[#1f2428]">
                        <a
                          href={`/universidade/${inst.slug}`}
                          className="hover:text-[#177333] transition-colors duration-150"
                        >
                          {inst.inst_name}
                        </a>
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#4f5962]">
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={13} weight="bold" className="text-[#177333]" />
                          {inst.city}, {inst.state_abbr}
                        </span>
                        <span className="rounded bg-[#f3f1eb] px-1.5 py-0.5 text-[11px] font-semibold">
                          {inst.inst_control === 1 ? "Pública" : "Privada"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Niche-style metric strip */}
                  <div className="mt-4 grid grid-cols-2 gap-3 rounded-[10px] bg-[#f8f7f4] p-3">
                    <div>
                      <span className="block text-[11px] font-semibold uppercase tracking-wide text-[#6e7781]">
                        Anuidade (Out-of-State)
                      </span>
                      <strong className="tabular-nums text-sm font-bold text-[#1f2428]">
                        {tuitionUsd}
                      </strong>
                      <span className="block text-xs text-[#4f5962]">{tuitionBrl}</span>
                    </div>
                    <div>
                      <span className="block text-[11px] font-semibold uppercase tracking-wide text-[#6e7781]">
                        Taxa de Aceitação
                      </span>
                      <strong className="tabular-nums text-sm font-bold text-[#1f2428]">
                        {acceptText}
                      </strong>
                      <span className="block text-xs text-[#4f5962]">
                        {inst.sat_75th_total
                          ? `SAT 75º perc.: ${inst.sat_75th_total}`
                          : "Dados IPEDS"}
                      </span>
                    </div>
                  </div>

                  {/* Tags */}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {inst.duolingo_accepted && <Badge variant="brand">Aceita Duolingo</Badge>}
                    {inst.english_waiver_available && (
                      <Badge variant="brand">Isenção de inglês</Badge>
                    )}
                    {inst.intl_scholarships_available && (
                      <Badge variant="brand">Bolsas internacionais</Badge>
                    )}
                    {inst.accepts_enem && <Badge variant="brand">Aceita ENEM</Badge>}
                  </div>
                </div>

                {/* Actions pinned to bottom */}
                <div className="mt-4 flex gap-2 border-t border-[#e0ded8] pt-3">
                  <a
                    href={`/universidade/${inst.slug}`}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[8px] border border-[#c8c4ba] bg-white px-3 py-2 text-xs font-semibold text-[#1f2428] transition-colors duration-150 hover:bg-[#f3f1eb]"
                  >
                    Ver boletim completo
                    <ArrowRight size={13} weight="bold" />
                  </a>
                  <button
                    type="button"
                    data-compare-toggle
                    data-react-managed="true"
                    data-unitid={String(inst.unitid)}
                    data-name={inst.inst_name}
                    data-slug={inst.slug}
                    data-city={inst.city}
                    data-state={inst.state_abbr}
                    data-grade={inst.overall_grade ?? ""}
                    aria-pressed={isCompared ? "true" : "false"}
                    className={cn(
                      "inline-flex cursor-pointer items-center justify-center gap-1 rounded-[8px] border px-3 py-2 text-xs font-semibold transition-colors duration-150 active:scale-[0.97]",
                      isCompared
                        ? "border-[#177333] bg-[#e8f5ec] text-[#177333]"
                        : "border-[#c8c4ba] bg-white text-[#1f2428] hover:bg-[#f3f1eb]"
                    )}
                  >
                    {isCompared ? <Check size={13} weight="bold" /> : <Plus size={13} weight="bold" />}
                    {isCompared ? "Na comparação" : "Comparar"}
                  </button>
                </div>
              </SpotlightCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
