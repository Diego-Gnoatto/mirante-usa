import React, { useEffect, useMemo, useState } from "react";
import {
  AssistantRuntimeProvider,
  ComposerPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  useLocalRuntime,
  type ChatModelAdapter,
} from "@assistant-ui/react";
import { Sparkle } from "@phosphor-icons/react/dist/csr/Sparkle";
import { ArrowRight } from "@phosphor-icons/react/dist/csr/ArrowRight";
import { ShieldCheck } from "@phosphor-icons/react/dist/csr/ShieldCheck";
import { Table } from "@phosphor-icons/react/dist/csr/Table";
import { SquaresFour } from "@phosphor-icons/react/dist/csr/SquaresFour";
import { PaperPlaneTilt } from "@phosphor-icons/react/dist/csr/PaperPlaneTilt";

interface MatchedUniversity {
  unitid: number;
  slug: string;
  inst_name: string;
  city: string;
  state_abbr: string;
  out_of_state_tuition_usd: number | null;
  room_and_board_usd: number | null;
  acceptance_rate: number | null;
  duolingo_accepted: boolean;
  duolingo_min_score: number | null;
  intl_scholarships_available: boolean;
  is_partner_inuni?: boolean;
}

interface WidgetAttachment {
  universities: MatchedUniversity[];
  showComparison: boolean;
  showWhatsappShare: boolean;
  revision: number;
}

interface MiranteAssistantChatProps {
  fxRate?: number;
  compact?: boolean;
}

function formatUsd(v: number | null): string {
  if (typeof v !== "number") return "Consultar";
  return `US$ ${Math.round(v).toLocaleString("en-US")}`;
}

function formatBrl(v: number | null, fx: number): string {
  if (typeof v !== "number") return "—";
  return `R$ ${Math.round(v * fx).toLocaleString("pt-BR")}`;
}

function buildWhatsappHref(schools: MatchedUniversity[], fx: number): string {
  const lines = [
    `Oi! Montei este comparativo de universidades nos EUA no Concierge MiranteUSA (USD 1 = R$ ${fx.toFixed(2).replace(".", ",")}):`,
    ...schools.map(
      (s) =>
        `• ${s.inst_name} (${s.city}, ${s.state_abbr})${s.is_partner_inuni ? " [Parceira InUni]" : ""} — Anuidade: ${formatUsd(s.out_of_state_tuition_usd)}/ano (${formatBrl(s.out_of_state_tuition_usd, fx)}/ano)`
    ),
    "Veja a simulação completa em: https://miranteusa.com.br/calculadora?utm_source=whatsapp&utm_medium=concierge_canvas",
  ];
  return `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`;
}

function AnimatedWidgetCanvas({
  data,
  fxRate,
  isStreaming,
}: {
  data: WidgetAttachment | null;
  fxRate: number;
  isStreaming: boolean;
}) {
  const [canvasTab, setCanvasTab] = useState<"cards" | "table">("cards");

  useEffect(() => {
    if (data?.showComparison && data.universities.length >= 2) {
      setCanvasTab("cards");
    }
  }, [data?.revision]);

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#F7F5F0]">
      {/* Canvas Stage Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3DAC8] bg-white/80 px-4 py-2.5 backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              isStreaming ? "animate-pulse bg-[#B8860B]" : "bg-[#166534]"
            }`}
          />
          <span className="text-[11px] font-bold uppercase tracking-[0.09em] text-[#0B1F3A]">
            {isStreaming
              ? "Montando Widgets no Canvas..."
              : data
                ? `Canvas ao Vivo · ${data.universities.length} Instituições`
                : "Canvas Interativo · 68 Universidades"}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {data && data.universities.length >= 2 && (
            <div className="inline-flex rounded-lg border border-[#D8CEBC] bg-[#F7F5F0] p-0.5">
              <button
                type="button"
                onClick={() => setCanvasTab("cards")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  canvasTab === "cards"
                    ? "bg-[#0B1F3A] text-[#F7F5F0]"
                    : "text-[#475569] hover:text-[#0B1F3A]"
                }`}
              >
                <SquaresFour size={13} weight="bold" />
                <span>Cards</span>
              </button>
              <button
                type="button"
                onClick={() => setCanvasTab("table")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  canvasTab === "table"
                    ? "bg-[#0B1F3A] text-[#F7F5F0]"
                    : "text-[#475569] hover:text-[#0B1F3A]"
                }`}
              >
                <Table size={13} weight="bold" />
                <span>Comparar BRL</span>
              </button>
            </div>
          )}
          <span className="rounded-full border border-[#B8860B]/40 bg-[#B8860B]/10 px-2.5 py-0.5 font-mono text-[10.5px] font-bold text-[#7A5600]">
            US$ 1 = R$ {fxRate.toFixed(2).replace(".", ",")}
          </span>
        </div>
      </div>

      {/* Canvas Body */}
      <div
        className="flex-1 overflow-y-auto p-4"
        style={{
          backgroundImage: "radial-gradient(rgba(11,31,58,0.06) 1px, transparent 1px)",
          backgroundSize: "18px 18px",
        }}
      >
        {isStreaming && !data && (
          <div className="grid gap-3 sm:grid-cols-2">
            {[0, 1].map((i) => (
              <div
                key={i}
                className="animate-pulse overflow-hidden rounded-2xl border border-[#E3DAC8] bg-white p-4 shadow-xs"
              >
                <div className="h-24 rounded-xl bg-[#EFECE4]" />
                <div className="mt-3 h-4 w-3/4 rounded bg-[#EFECE4]" />
                <div className="mt-2 h-3 w-1/2 rounded bg-[#EFECE4]" />
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="h-10 rounded-lg bg-[#F7F5F0]" />
                  <div className="h-10 rounded-lg bg-[#F7F5F0]" />
                </div>
              </div>
            ))}
          </div>
        )}

        {!isStreaming && !data && (
          <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed border-[#D8CEBC] bg-white/75 p-6 text-center">
            <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0B1F3A] text-[#E6C97A] shadow-sm">
              <Sparkle size={22} weight="fill" />
            </div>
            <h4 className="font-display text-lg font-bold text-[#0B1F3A]">
              Seus widgets aparecem aqui ao vivo
            </h4>
            <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[#475569]">
              Conforme você conversa com o Concierge ao lado, este canvas monta automaticamente
              dossiês de campus, comparação de anuidade em Reais, selos de Parceiras InUni e resumo
              pronto para enviar no WhatsApp da família.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2 text-[11px] font-semibold text-[#7A5600]">
              <span className="rounded-full border border-[#D8CEBC] bg-[#F7F5F0] px-3 py-1">
                68 Universidades Oficiais
              </span>
              <span className="rounded-full border border-[#D8CEBC] bg-[#F7F5F0] px-3 py-1">
                12 Parceiras Diretas InUni
              </span>
              <span className="rounded-full border border-[#D8CEBC] bg-[#F7F5F0] px-3 py-1">
                3 Flagships no Alabama
              </span>
            </div>
          </div>
        )}

        {data && data.universities.length > 0 && (
          <div key={data.revision} className="space-y-4">
            {canvasTab === "cards" ? (
              <div className="grid gap-3.5 sm:grid-cols-2">
                {data.universities.map((u, idx) => (
                  <article
                    key={u.unitid}
                    className="mirante-canvas-card overflow-hidden rounded-2xl border border-[#DDD4C2] bg-white shadow-[0_12px_28px_-12px_rgba(11,31,58,0.16)] transition-transform duration-200 hover:-translate-y-0.5"
                    style={{ animationDelay: `${idx * 75}ms` }}
                  >
                    <div className="relative h-28 w-full overflow-hidden bg-[#0B1F3A]">
                      <img
                        src={`/images/universities/${u.slug}.jpg`}
                        alt={`Campus ${u.inst_name}`}
                        className="h-full w-full object-cover"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = "none";
                        }}
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1F3A]/80 via-transparent to-transparent" />
                      <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1">
                        {u.is_partner_inuni && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#B8860B] px-2.5 py-0.5 text-[10px] font-bold text-white shadow-xs">
                            <ShieldCheck size={11} weight="fill" />
                            <span>Parceira InUni</span>
                          </span>
                        )}
                        {u.duolingo_accepted && (
                          <span className="rounded-full bg-[#166534]/90 px-2 py-0.5 text-[10px] font-bold text-white">
                            Duolingo {u.duolingo_min_score ?? "OK"}
                          </span>
                        )}
                      </div>
                      <div className="absolute right-2.5 bottom-2 left-2.5">
                        <h4 className="truncate font-display text-sm font-bold text-white">
                          {u.inst_name}
                        </h4>
                        <p className="text-[11px] text-[#E2E8F0]">
                          {u.city}, {u.state_abbr}
                        </p>
                      </div>
                    </div>

                    <div className="p-3.5">
                      <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#EFECE4] bg-[#F7F5F0] p-2.5 text-xs">
                        <div>
                          <span className="block text-[10px] font-semibold uppercase tracking-wide text-[#5A6577]">
                            Anuidade EUA
                          </span>
                          <strong className="font-mono text-[13px] font-bold text-[#0B1F3A]">
                            {formatUsd(u.out_of_state_tuition_usd)}
                          </strong>
                        </div>
                        <div>
                          <span className="block text-[10px] font-semibold uppercase tracking-wide text-[#7A5600]">
                            Estimativa BRL
                          </span>
                          <strong className="font-mono text-[13px] font-bold text-[#7A5600]">
                            {formatBrl(u.out_of_state_tuition_usd, fxRate)}
                          </strong>
                        </div>
                      </div>

                      <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#475569]">
                        <span>
                          Aceitação:{" "}
                          <strong className="text-[#0B1F3A]">
                            {typeof u.acceptance_rate === "number" ? `${u.acceptance_rate}%` : "—"}
                          </strong>
                        </span>
                        {u.intl_scholarships_available && (
                          <span className="font-bold text-[#166534]">✓ Bolsas Intl</span>
                        )}
                      </div>

                      <div className="mt-3 flex gap-2">
                        <a
                          href={`/universidade/${u.slug}`}
                          className="flex-1 rounded-xl border border-[#D8CEBC] bg-white py-2 text-center text-xs font-bold text-[#0B1F3A] transition-colors hover:bg-[#F7F5F0]"
                        >
                          Ver Dossiê ↗
                        </a>
                        <a
                          href={`/calculadora?unitid=${u.unitid}`}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#0B1F3A] py-2 text-center text-xs font-bold text-[#F7F5F0] transition-opacity hover:opacity-90"
                        >
                          <span>Chances</span>
                          <ArrowRight size={12} weight="bold" />
                        </a>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="mirante-canvas-card overflow-x-auto rounded-2xl border border-[#DDD4C2] bg-white shadow-xs">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E3DAC8] bg-[#F7F5F0] text-[10.5px] uppercase tracking-wider text-[#5A6577]">
                    <tr>
                      <th className="px-3.5 py-2.5">Universidade</th>
                      <th className="px-3.5 py-2.5">Anuidade (USD / BRL)</th>
                      <th className="px-3.5 py-2.5">Moradia</th>
                      <th className="px-3.5 py-2.5">Aceitação</th>
                      <th className="px-3.5 py-2.5">Duolingo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE4]">
                    {data.universities.map((u) => (
                      <tr key={u.unitid} className="hover:bg-[#FAF8F5]">
                        <td className="px-3.5 py-2.5 font-bold text-[#0B1F3A]">
                          <a href={`/universidade/${u.slug}`} className="hover:underline">
                            {u.inst_name} ({u.state_abbr})
                          </a>
                        </td>
                        <td className="px-3.5 py-2.5 font-mono">
                          <span className="font-bold text-[#0B1F3A]">
                            {formatUsd(u.out_of_state_tuition_usd)}
                          </span>
                          <span className="block text-[11px] text-[#7A5600]">
                            {formatBrl(u.out_of_state_tuition_usd, fxRate)}/ano
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 font-mono text-[#334155]">
                          {formatUsd(u.room_and_board_usd)}
                        </td>
                        <td className="px-3.5 py-2.5 font-mono text-[#334155]">
                          {typeof u.acceptance_rate === "number" ? `${u.acceptance_rate}%` : "—"}
                        </td>
                        <td className="px-3.5 py-2.5 text-[#334155]">
                          {u.duolingo_accepted ? `Sim (${u.duolingo_min_score ?? "OK"})` : "Não"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {data.showWhatsappShare && (
              <div
                className="mirante-canvas-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#166534]/25 bg-[#ECFDF5] px-4 py-3 text-xs text-[#064E3B]"
                style={{ animationDelay: "180ms" }}
              >
                <span>
                  <strong>Compartilhar com seus pais?</strong> Envie este comparativo atualizado em
                  Reais direto no WhatsApp.
                </span>
                <a
                  href={buildWhatsappHref(data.universities, fxRate)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#166534] px-3.5 py-2 font-bold text-white transition-opacity hover:opacity-90"
                >
                  <span>Enviar no WhatsApp ↗</span>
                </a>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function MiranteAssistantChat({
  fxRate: initialFxRate,
  compact = false,
}: MiranteAssistantChatProps) {
  const [latestWidgets, setLatestWidgets] = useState<WidgetAttachment | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [liveFxRate, setLiveFxRate] = useState<number>(() => {
    if (typeof initialFxRate === "number" && Number.isFinite(initialFxRate) && initialFxRate > 0) {
      return initialFxRate;
    }
    if (typeof document !== "undefined") {
      const attr = Number(document.body?.getAttribute("data-fx-rate"));
      if (Number.isFinite(attr) && attr > 0) return attr;
    }
    return 5.78;
  });

  useEffect(() => {
    const onFx = (event: Event) => {
      const detail = (event as CustomEvent<{ rate?: number }>).detail;
      if (typeof detail?.rate === "number" && Number.isFinite(detail.rate) && detail.rate > 0) {
        setLiveFxRate(detail.rate);
      }
    };
    window.addEventListener("mirante:fx-updated", onFx);
    return () => window.removeEventListener("mirante:fx-updated", onFx);
  }, []);

  const adapter = useMemo<ChatModelAdapter>(
    () => ({
      async *run({ messages, abortSignal }) {
        setIsStreaming(true);
        try {
          const simplified = messages.map((m) => ({
            role: m.role as "user" | "assistant",
            content: m.content
              .filter((p): p is { type: "text"; text: string } => p.type === "text")
              .map((p) => p.text)
              .join("\n"),
          }));

          const res = await fetch("/api/chat-stream", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ messages: simplified }),
            signal: abortSignal,
          });

          if (!res.ok || !res.body) {
            yield {
              content: [
                {
                  type: "text",
                  text: "Não foi possível conectar ao concierge agora. Tente novamente em instantes.",
                },
              ],
            };
            return;
          }

          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";
          let accumulated = "";

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() ?? "";
            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed.startsWith("data:")) continue;
              try {
                const ev = JSON.parse(trimmed.slice(5).trim()) as {
                  type: string;
                  text?: string;
                  universities?: MatchedUniversity[];
                  showComparison?: boolean;
                  showWhatsappShare?: boolean;
                };
                if (ev.type === "delta" && ev.text) {
                  accumulated += ev.text;
                  yield { content: [{ type: "text", text: accumulated }] };
                } else if (ev.type === "widgets" && ev.universities) {
                  setLatestWidgets({
                    universities: ev.universities,
                    showComparison: Boolean(ev.showComparison),
                    showWhatsappShare: Boolean(ev.showWhatsappShare),
                    revision: Date.now(),
                  });
                }
              } catch {}
            }
          }
        } finally {
          setIsStreaming(false);
        }
      },
    }),
    []
  );

  const runtime = useLocalRuntime(adapter);

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <style>{`
        @keyframes miranteCanvasPop {
          from { opacity: 0; transform: translateY(12px) scale(0.985); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        .mirante-canvas-card {
          animation: miranteCanvasPop 360ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        @media (prefers-reduced-motion: reduce) {
          .mirante-canvas-card { animation: none; }
        }
      `}</style>
      <div
        className={`mx-auto flex w-full flex-col overflow-hidden rounded-[22px] border border-[#D8CEBC] bg-white shadow-[0_28px_70px_-18px_rgba(11,31,58,0.28)] ${
          compact ? "h-[min(82vh,700px)]" : "h-[720px] max-w-6xl"
        }`}
      >
        {/* Editorial Atelier Concierge Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#B8860B]/35 bg-[#0B1F3A] px-5 py-3.5 text-[#F7F5F0]">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E6C97A]/40 bg-[#13325A] text-[#E6C97A]">
              <Sparkle size={18} weight="fill" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold tracking-[-0.01em] text-white">
                Concierge MiranteUSA · Canvas Animado
              </h2>
              <p className="text-[11.5px] text-[#CBD5E1]">
                68 universidades oficiais EUA · 12 parceiras InUni · PT-BR &amp; English
              </p>
            </div>
          </div>
          <span className="rounded-full border border-[#E6C97A]/40 bg-[#B8860B]/20 px-3 py-1 text-[11px] font-bold text-[#E6C97A]">
            Generative UI · Postgres ao vivo
          </span>
        </div>

        {/* Split-Screen: Chat Thread (Left) + Animated Generative UI Canvas (Right) */}
        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-12">
          {/* Left: Conversation Stream */}
          <ThreadPrimitive.Root className="flex min-h-0 flex-col overflow-hidden border-b border-[#E3DAC8] bg-white lg:col-span-5 lg:border-r lg:border-b-0">
            <ThreadPrimitive.Viewport className="flex-1 space-y-3.5 overflow-y-auto p-4">
              <ThreadPrimitive.Empty>
                <div className="rounded-2xl border border-[#E3DAC8] bg-[#FAF8F5] p-5">
                  <h3 className="font-display text-base font-bold text-[#0B1F3A]">
                    Converse e veja o Canvas montar seu plano ao vivo
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                    Peça comparações, custos em Reais, bolsas ou estados específicos — os widgets
                    animados aparecem automaticamente ao lado.
                  </p>
                  <div className="mt-3.5 flex flex-col gap-2">
                    {[
                      "Compare University of Akron vs San Diego State (InUni)",
                      "Quais universidades temos no Alabama com custo em Reais?",
                      "Melhores opções na Flórida com bolsas e Duolingo",
                      "Compare Harvard vs Penn State for Engineering",
                    ].map((prompt) => (
                      <ThreadPrimitive.Suggestion
                        key={prompt}
                        prompt={prompt}
                        autoSend
                        className="cursor-pointer rounded-xl border border-[#D8CEBC] bg-white px-3.5 py-2.5 text-left text-xs font-semibold text-[#0B1F3A] transition-colors hover:border-[#B8860B] hover:bg-[#F7F5F0]"
                      >
                        {prompt} →
                      </ThreadPrimitive.Suggestion>
                    ))}
                  </div>
                </div>
              </ThreadPrimitive.Empty>

              <ThreadPrimitive.Messages
                components={{
                  UserMessage: () => (
                    <MessagePrimitive.Root className="flex justify-end">
                      <div className="max-w-[88%] rounded-2xl rounded-br-sm bg-[#0B1F3A] px-3.5 py-2.5 text-xs leading-relaxed font-medium text-[#F7F5F0] shadow-xs">
                        <MessagePrimitive.Content />
                      </div>
                    </MessagePrimitive.Root>
                  ),
                  AssistantMessage: () => (
                    <MessagePrimitive.Root className="flex flex-col items-start">
                      <div className="max-w-[94%] rounded-2xl rounded-bl-sm border border-[#E3DAC8] bg-[#FAF8F5] px-3.5 py-2.5 text-xs leading-relaxed text-[#1E293B]">
                        <MessagePrimitive.Content />
                      </div>
                    </MessagePrimitive.Root>
                  ),
                }}
              />
            </ThreadPrimitive.Viewport>

            <ComposerPrimitive.Root className="flex items-center gap-2 border-t border-[#E3DAC8] bg-white p-3">
              <ComposerPrimitive.Input
                placeholder="Pergunte em PT ou EN (ex: Compare Akron vs SDSU)..."
                aria-label="Mensagem para o Concierge MiranteUSA"
                className="h-11 flex-1 rounded-xl border border-[#D8CEBC] bg-[#FAF8F5] px-3.5 text-xs font-medium text-[#0B1F3A] outline-none placeholder:text-[#64748B] focus:border-[#0B1F3A]"
              />
              <ComposerPrimitive.Send
                aria-label="Enviar mensagem"
                className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-[#0B1F3A] px-4 text-xs font-bold text-[#F7F5F0] transition-opacity hover:opacity-90 disabled:opacity-40"
              >
                <span>Enviar</span>
                <PaperPlaneTilt size={14} weight="bold" />
              </ComposerPrimitive.Send>
            </ComposerPrimitive.Root>
          </ThreadPrimitive.Root>

          {/* Right: Live Animated Generative UI Widget Canvas */}
          <div className="min-h-[280px] overflow-hidden lg:col-span-7 lg:min-h-0">
            <AnimatedWidgetCanvas
              data={latestWidgets}
              fxRate={liveFxRate}
              isStreaming={isStreaming}
            />
          </div>
        </div>
      </div>
    </AssistantRuntimeProvider>
  );
}
