import * as React from "react";
import gsap from "gsap";
import * as gsapFlipModule from "gsap/Flip";
import { MapPin } from "@phosphor-icons/react/dist/csr/MapPin";
import { ArrowRight } from "@phosphor-icons/react/dist/csr/ArrowRight";
import { Plus } from "@phosphor-icons/react/dist/csr/Plus";
import { Check } from "@phosphor-icons/react/dist/csr/Check";
import { SpotlightCard } from "@/components/ui/spotlight-card";
import { GradeBadge, Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type FlipPlugin = typeof import("gsap/Flip").Flip;
const FlipMod = gsapFlipModule as unknown as {
  Flip?: FlipPlugin;
  default?: FlipPlugin | { Flip?: FlipPlugin };
};
const Flip: FlipPlugin | undefined =
  typeof FlipMod.Flip === "function"
    ? FlipMod.Flip
    : typeof FlipMod.default === "function"
      ? FlipMod.default
      : FlipMod.default?.Flip;

if (Flip) {
  gsap.registerPlugin(Flip);
}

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
  { key: "gradeA", label: "Nota A+" },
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
  fxRate: initialFxRate,
}: InteractiveFlipDirectoryProps) {
  const [activeFilter, setActiveFilter] = React.useState<FilterKey>("all");
  const [comparedIds, setComparedIds] = React.useState<number[]>([]);
  const [liveFxRate, setLiveFxRate] = React.useState(initialFxRate);
  const gridRef = React.useRef<HTMLDivElement>(null);
  const flipStateRef = React.useRef<ReturnType<FlipPlugin["getState"]> | null>(null);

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
    window.addEventListener("mirante:results-updated", syncCompare);
    window.addEventListener("mirante:compare-changed", syncCompare);
    window.addEventListener("mirante:fx-updated", onFx);
    return () => {
      window.removeEventListener("storage", syncCompare);
      window.removeEventListener("mirante:results-updated", syncCompare);
      window.removeEventListener("mirante:compare-changed", syncCompare);
      window.removeEventListener("mirante:fx-updated", onFx);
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
    if (Flip && gridRef.current && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      flipStateRef.current = Flip.getState(gridRef.current.querySelectorAll("[data-flip-card]"));
    }
    setActiveFilter(next);
  };

  React.useLayoutEffect(() => {
    if (!Flip || !flipStateRef.current || !gridRef.current) return;
    const state = flipStateRef.current;
    flipStateRef.current = null;
    Flip.from(state, {
      duration: 0.42,
      ease: "power3.out",
      stagger: 0.03,
      scale: true,
      onEnter: (elements) =>
        gsap.fromTo(
          elements,
          { opacity: 0, scale: 0.95 },
          { opacity: 1, scale: 1, duration: 0.28, ease: "power2.out" }
        ),
    });
  }, [filtered]);

  return (
    <div>
      {/* Apple / HeroUI segmented control filter tabs */}
      <div
        role="tablist"
        aria-label="Filtrar destaques com transição Flip"
        className="mb-7 inline-flex flex-wrap items-center gap-1.5 rounded-full border border-[#0B1F3A]/[0.08] bg-white p-1.5 shadow-[0_2px_8px_rgba(11,31,58,0.04)]"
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
                "cursor-pointer rounded-full px-4 py-2 text-xs font-semibold transition-[background-color,color,box-shadow,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
                isActive
                  ? "bg-[#0B1F3A] text-white shadow-[0_2px_8px_rgba(11, 31, 58,0.3)]"
                  : "text-[#475569] hover:bg-[#F5F5F7] hover:text-[#0B1F3A]"
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-[20px] border border-[#0B1F3A]/[0.08] bg-white p-8 text-center">
          <p className="text-sm font-semibold text-[#0B1F3A]">
            Nenhuma universidade neste recorte entre os destaques.
          </p>
          <a
            href="/universidades"
            className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#0B1F3A] hover:underline"
          >
            Ver todas no diretório completo →
          </a>
        </div>
      ) : (
        <div ref={gridRef} className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {filtered.map((inst) => {
            const tuitionUsd =
              inst.out_of_state_tuition_usd !== null
                ? usdFmt.format(inst.out_of_state_tuition_usd)
                : "Não informado";
            const tuitionBrl =
              inst.out_of_state_tuition_usd !== null
                ? `≈ ${brlFmt.format(Math.round(inst.out_of_state_tuition_usd * liveFxRate))}/ano`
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
                      <h3 className="font-display text-[17px] font-semibold leading-snug tracking-[-0.01em] text-[#0B1F3A]">
                        <a
                          href={`/universidade/${inst.slug}`}
                          className="transition-colors duration-150 hover:text-[#0B1F3A]"
                        >
                          {inst.inst_name}
                        </a>
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#475569]">
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={13} weight="bold" className="text-[#0B1F3A]" />
                          {inst.city}, {inst.state_abbr}
                        </span>
                        <span className="rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-semibold text-[#334155]">
                          {inst.inst_control === 1 ? "Pública" : "Privada"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Clean Apple tabular metric strip */}
                  <div className="mt-4 grid grid-cols-2 gap-3 rounded-[14px] border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                    <div>
                      <span className="block text-[10.5px] font-semibold uppercase tracking-wide text-[#64748B]">
                        Anuidade (Out-of-State)
                      </span>
                      <strong className="font-mono text-sm font-bold tabular-nums text-[#0B1F3A]">
                        {tuitionUsd}
                      </strong>
                      <span className="block font-mono text-xs tabular-nums text-[#475569]">
                        {tuitionBrl}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10.5px] font-semibold uppercase tracking-wide text-[#64748B]">
                        Taxa de Aceitação
                      </span>
                      <strong className="font-mono text-sm font-bold tabular-nums text-[#0B1F3A]">
                        {acceptText}
                      </strong>
                      <span className="block text-xs text-[#64748B]">
                        {inst.sat_75th_total
                          ? `SAT 75º perc.: ${inst.sat_75th_total}`
                          : "Dados oficiais EUA"}
                      </span>
                    </div>
                  </div>

                  {/* Tags */}
                  <div className="mt-3.5 flex flex-wrap gap-1.5">
                    {inst.duolingo_accepted && <Badge variant="emerald">Aceita Duolingo</Badge>}
                    {inst.english_waiver_available && (
                      <Badge variant="brand">Isenção de inglês</Badge>
                    )}
                    {inst.intl_scholarships_available && (
                      <Badge variant="emerald">Bolsas internacionais</Badge>
                    )}
                    {inst.accepts_enem && <Badge variant="crimson">Aceita ENEM</Badge>}
                  </div>
                </div>

                {/* Actions pinned to bottom */}
                <div className="mt-4 flex gap-2 border-t border-[#E2E8F0] pt-3.5">
                  <a
                    href={`/universidade/${inst.slug}`}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-semibold text-[#0B1F3A] transition-colors duration-150 hover:bg-[#F1F5F9] active:scale-[0.97]"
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
                    data-tuition-usd={
                      inst.out_of_state_tuition_usd !== null
                        ? String(inst.out_of_state_tuition_usd)
                        : ""
                    }
                    aria-pressed={isCompared ? "true" : "false"}
                    className={cn(
                      "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold transition-[background-color,color,border-color,transform] duration-150 active:scale-[0.97]",
                      isCompared
                        ? "border-[#00875A] bg-[#ECFDF5] text-[#00875A]"
                        : "border-[#CBD5E1] bg-white text-[#0B1F3A] hover:border-[#0B1F3A] hover:text-[#0B1F3A]"
                    )}
                  >
                    {isCompared ? <Check size={13} weight="bold" /> : <Plus size={13} weight="bold" />}
                    {isCompared ? "Na bandeja" : "Comparar"}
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
