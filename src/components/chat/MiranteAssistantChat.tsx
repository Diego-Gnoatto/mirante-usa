import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  AssistantRuntimeProvider,
  ComposerPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  useLocalRuntime,
  type ChatModelAdapter,
  type TextMessagePartComponent,
} from "@assistant-ui/react";
import { Sparkle } from "@phosphor-icons/react/dist/csr/Sparkle";
import { ArrowRight } from "@phosphor-icons/react/dist/csr/ArrowRight";
import { ShieldCheck } from "@phosphor-icons/react/dist/csr/ShieldCheck";
import { Table } from "@phosphor-icons/react/dist/csr/Table";
import { SquaresFour } from "@phosphor-icons/react/dist/csr/SquaresFour";
import { ArrowUp } from "@phosphor-icons/react/dist/csr/ArrowUp";
import { Microphone } from "@phosphor-icons/react/dist/csr/Microphone";
import { Waveform } from "@phosphor-icons/react/dist/csr/Waveform";
import { Stop } from "@phosphor-icons/react/dist/csr/Stop";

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

interface LiveTranscriptItem {
  id: string;
  role: "user" | "assistant";
  text: string;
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

/** Safe pure-React inline Markdown renderer (**bold**, *italic*, paragraphs, bullets — zero innerHTML) */
function renderInlineTokens(line: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={`${keyPrefix}-b-${idx++}`} className="font-bold text-[#0B1F3A]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(
        <em key={`${keyPrefix}-i-${idx++}`} className="italic text-[#334155]">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < line.length) {
    nodes.push(line.slice(lastIndex));
  }
  return nodes;
}

const FormattedMessageText: TextMessagePartComponent = ({ text }) => {
  const blocks = text.split(/\n{2,}/);
  return (
    <div className="space-y-2">
      {blocks.map((block, bIdx) => {
        const lines = block.split("\n").filter((l) => l.trim().length > 0);
        const isList = lines.length > 0 && lines.every((l) => /^[-•*]\s+/.test(l.trim()));
        if (isList) {
          return (
            <ul key={bIdx} className="list-disc space-y-1 pl-4">
              {lines.map((l, lIdx) => (
                <li key={lIdx}>{renderInlineTokens(l.trim().replace(/^[-•*]\s+/, ""), `${bIdx}-${lIdx}`)}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={bIdx} className="whitespace-pre-line">
            {renderInlineTokens(block, `p-${bIdx}`)}
          </p>
        );
      })}
    </div>
  );
};

function float32ToPcm16kBase64(float32: Float32Array, inputRate: number): string {
  const ratio = inputRate / 16000;
  const outLen = Math.max(1, Math.floor(float32.length / ratio));
  const pcm = new Int16Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const srcIdx = Math.min(float32.length - 1, Math.floor(i * ratio));
    const s = Math.max(-1, Math.min(1, float32[srcIdx]));
    pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  const bytes = new Uint8Array(pcm.buffer);
  let bin = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(bin);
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
              Digite, dite no microfone ou clique em <strong>Ao Vivo</strong> para conversar por
              voz: este canvas monta automaticamente dossiês de campus, comparação em Reais, selos
              InUni e resumo pronto para o WhatsApp da família.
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

  // Mic Dictation state
  const [isDictating, setIsDictating] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const dictateChunksRef = useRef<Blob[]>([]);
  const dictateStreamRef = useRef<MediaStream | null>(null);

  // Live Talk (Gemini 4 Live) state
  const [liveState, setLiveState] = useState<"idle" | "connecting" | "listening" | "speaking">("idle");
  const [liveLevel, setLiveLevel] = useState(0);
  const [liveTranscripts, setLiveTranscripts] = useState<LiveTranscriptItem[]>([]);
  const liveWsRef = useRef<WebSocket | null>(null);
  const liveMicStreamRef = useRef<MediaStream | null>(null);
  const liveMicCtxRef = useRef<AudioContext | null>(null);
  const livePlayCtxRef = useRef<AudioContext | null>(null);
  const livePlayNodesRef = useRef<AudioBufferSourceNode[]>([]);
  const liveNextPlayTimeRef = useRef(0);
  const liveActiveRef = useRef(false);
  const liveUserBufRef = useRef("");
  const liveModelBufRef = useRef("");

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

  const clearLivePlayback = useCallback(() => {
    for (const node of livePlayNodesRef.current) {
      try {
        node.stop();
      } catch {}
    }
    livePlayNodesRef.current = [];
    if (livePlayCtxRef.current) {
      liveNextPlayTimeRef.current = livePlayCtxRef.current.currentTime;
    }
  }, []);

  const stopLiveTalk = useCallback(() => {
    liveActiveRef.current = false;
    setLiveState("idle");
    setLiveLevel(0);
    clearLivePlayback();
    if (liveWsRef.current) {
      try {
        liveWsRef.current.close();
      } catch {}
      liveWsRef.current = null;
    }
    if (liveMicCtxRef.current) {
      liveMicCtxRef.current.close().catch(() => {});
      liveMicCtxRef.current = null;
    }
    if (liveMicStreamRef.current) {
      liveMicStreamRef.current.getTracks().forEach((t) => t.stop());
      liveMicStreamRef.current = null;
    }
  }, [clearLivePlayback]);

  useEffect(() => {
    return () => {
      stopLiveTalk();
      if (dictateStreamRef.current) {
        dictateStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [stopLiveTalk]);

  const playPcm24kBase64 = useCallback((b64: string) => {
    const ctx = livePlayCtxRef.current;
    if (!ctx) return;
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const int16 = new Int16Array(bytes.buffer);
    const float32 = new Float32Array(int16.length);
    for (let i = 0; i < int16.length; i++) float32[i] = int16[i] / 32768;

    const audioBuf = ctx.createBuffer(1, float32.length, 24000);
    audioBuf.copyToChannel(float32, 0);
    const src = ctx.createBufferSource();
    src.buffer = audioBuf;
    src.connect(ctx.destination);

    const startAt = Math.max(ctx.currentTime + 0.02, liveNextPlayTimeRef.current);
    src.start(startAt);
    liveNextPlayTimeRef.current = startAt + audioBuf.duration;
    livePlayNodesRef.current.push(src);
    src.onended = () => {
      livePlayNodesRef.current = livePlayNodesRef.current.filter((n) => n !== src);
    };
  }, []);

  const toggleDictation = useCallback(async () => {
    setVoiceNotice(null);
    if (liveActiveRef.current) stopLiveTalk();

    if (isDictating) {
      setIsDictating(false);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setVoiceNotice("Microfone não suportado neste navegador.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      dictateStreamRef.current = stream;
      dictateChunksRef.current = [];
      const mr = new MediaRecorder(stream);
      mediaRecorderRef.current = mr;

      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) dictateChunksRef.current.push(ev.data);
      };

      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        dictateStreamRef.current = null;
        const blob = new Blob(dictateChunksRef.current, { type: mr.mimeType || "audio/webm" });
        if (blob.size < 400) return;

        setIsTranscribing(true);
        try {
          const form = new FormData();
          form.append("file", blob, "concierge-voice.webm");
          const res = await fetch("/api/concierge-voice", { method: "POST", body: form });
          const data = (await res.json()) as { ok?: boolean; text?: string; error?: string };
          if (data.ok && data.text) {
            const current = runtime.thread.composer.getState().text.trim();
            runtime.thread.composer.setText(current ? `${current} ${data.text}` : data.text);
          } else {
            setVoiceNotice(data.error || "Não consegui transcrever o áudio. Tente novamente.");
          }
        } catch {
          setVoiceNotice("Falha ao enviar áudio para transcrição.");
        } finally {
          setIsTranscribing(false);
        }
      };

      mr.start();
      setIsDictating(true);
    } catch {
      setVoiceNotice("Permita acesso ao microfone para ditar sua pergunta.");
    }
  }, [isDictating, runtime, stopLiveTalk]);

  const toggleLiveTalk = useCallback(async () => {
    setVoiceNotice(null);
    if (liveActiveRef.current) {
      stopLiveTalk();
      return;
    }
    if (isDictating && mediaRecorderRef.current?.state !== "inactive") {
      mediaRecorderRef.current?.stop();
      setIsDictating(false);
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setVoiceNotice("Navegador sem acesso ao microfone para Conversa ao Vivo.");
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      setVoiceNotice("Áudio ao vivo indisponível neste navegador.");
      return;
    }

    if (!livePlayCtxRef.current || livePlayCtxRef.current.state === "closed") {
      livePlayCtxRef.current = new AudioCtx({ sampleRate: 24000 });
    }
    if (livePlayCtxRef.current.state === "suspended") {
      livePlayCtxRef.current.resume().catch(() => {});
    }
    liveNextPlayTimeRef.current = livePlayCtxRef.current.currentTime;

    liveActiveRef.current = true;
    setLiveState("connecting");

    try {
      const [stream, tokRes] = await Promise.all([
        navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
        }),
        fetch("/api/concierge-voice", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "live_token" }),
        }).then((r) => r.json() as Promise<{ ok?: boolean; wsUrl?: string; model?: string; catalogSummary?: string; catalogCount?: number; error?: string }>),
      ]);

      if (!liveActiveRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      if (!tokRes.ok || !tokRes.wsUrl) {
        stream.getTracks().forEach((t) => t.stop());
        setVoiceNotice(tokRes.error || "Não foi possível iniciar a Conversa ao Vivo.");
        stopLiveTalk();
        return;
      }

      liveMicStreamRef.current = stream;
      const ws = new WebSocket(tokRes.wsUrl);
      liveWsRef.current = ws;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            setup: {
              model: tokRes.model || "models/gemini-4-live",
              generationConfig: {
                responseModalities: ["AUDIO"],
                speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Puck" } } },
              },
              systemInstruction: {
                parts: [
                  {
                    text: [
                      "Você é o Concierge 'Irmão Mais Velho' da MiranteUSA em modo de conversa por voz ao vivo.",
                      "IDIOMA: Fale naturalmente em Português do Brasil por padrão; se o usuário falar em inglês, mude imediatamente para inglês natural.",
                      "ESTILO: Caloroso, direto, honesto (1 a 3 frases faladas por turno). Nunca invente valores de anuidade fora do catálogo.",
                      "FERRAMENTA VISUAL: Sempre que mencionar universidades, estados (ex: Alabama, Flórida, Califórnia) ou orçamento em Reais/Dólares, chame `update_canvas` para atualizar os cards e a tabela comparativa ao lado em tempo real!",
                      `CATÁLOGO OFICIAL (${tokRes.catalogCount ?? 68} UNIVERSIDADES): ${tokRes.catalogSummary ?? ""}`,
                    ].join("\n"),
                  },
                ],
              },
              inputAudioTranscription: {},
              outputAudioTranscription: {},
              tools: [
                {
                  functionDeclarations: [
                    {
                      name: "update_canvas",
                      description:
                        "Atualiza o Canvas Animado da MiranteUSA ao vivo com cards de universidades reais do catálogo, conversão em Reais e tabela comparativa.",
                      parameters: {
                        type: "OBJECT",
                        properties: {
                          query: {
                            type: "STRING",
                            description: "Resumo do pedido ou nomes de universidades/estados mencionados",
                          },
                          state: {
                            type: "STRING",
                            description: "Sigla de 2 letras do estado americano (ex: AL, FL, CA, NY, OH), se aplicável",
                          },
                          max_budget_brl: {
                            type: "NUMBER",
                            description: "Orçamento anual máximo em Reais (BRL), se informado",
                          },
                          university_names: {
                            type: "ARRAY",
                            items: { type: "STRING" },
                            description: "Lista de nomes específicos de universidades recomendadas",
                          },
                        },
                        required: ["query"],
                      },
                    },
                  ],
                },
              ],
            },
          })
        );
      };

      ws.onmessage = async (ev) => {
        const raw =
          typeof ev.data === "string"
            ? ev.data
            : ev.data instanceof Blob
              ? await ev.data.text()
              : new TextDecoder().decode(ev.data as ArrayBuffer);

        let msg: {
          setupComplete?: boolean;
          toolCall?: { functionCalls?: Array<{ id?: string; name?: string; args?: Record<string, unknown> }> };
          serverContent?: {
            interrupted?: boolean;
            turnComplete?: boolean;
            inputTranscription?: { text?: string };
            outputTranscription?: { text?: string };
            modelTurn?: { parts?: Array<{ inlineData?: { data?: string } }> };
          };
        };
        try {
          msg = JSON.parse(raw);
        } catch {
          return;
        }

        if (msg.setupComplete) {
          setLiveState("listening");
          const micCtx = new AudioCtx();
          liveMicCtxRef.current = micCtx;
          const src = micCtx.createMediaStreamSource(stream);
          const proc = micCtx.createScriptProcessor(4096, 1, 1);
          proc.onaudioprocess = (audioEv) => {
            if (!liveActiveRef.current || ws.readyState !== WebSocket.OPEN) return;
            const ch = audioEv.inputBuffer.getChannelData(0);
            let sum = 0;
            for (let i = 0; i < ch.length; i++) sum += ch[i] * ch[i];
            setLiveLevel(Math.min(1, Math.sqrt(sum / ch.length) * 6));
            const b64 = float32ToPcm16kBase64(ch, micCtx.sampleRate);
            ws.send(
              JSON.stringify({
                realtimeInput: { audio: { data: b64, mimeType: "audio/pcm;rate=16000" } },
              })
            );
          };
          src.connect(proc);
          const silent = micCtx.createGain();
          silent.gain.value = 0;
          proc.connect(silent);
          silent.connect(micCtx.destination);

          ws.send(
            JSON.stringify({
              realtimeInput: {
                text: "Cumprimente brevemente em 1 frase calorosa em português dizendo que você é o Concierge ao vivo da MiranteUSA pronto para montar o plano de universidades no Canvas.",
              },
            })
          );
        }

        if (msg.toolCall?.functionCalls) {
          for (const fc of msg.toolCall.functionCalls) {
            if (fc.name === "update_canvas") {
              try {
                const args = fc.args ?? {};
                const r = await fetch("/api/concierge-voice", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    action: "resolve_canvas",
                    query: typeof args.query === "string" ? args.query : "",
                    state: typeof args.state === "string" ? args.state : undefined,
                    max_budget_brl: typeof args.max_budget_brl === "number" ? args.max_budget_brl : undefined,
                    university_names: Array.isArray(args.university_names) ? args.university_names : undefined,
                  }),
                });
                const canvasData = (await r.json()) as {
                  ok?: boolean;
                  universities?: MatchedUniversity[];
                  showComparison?: boolean;
                  showWhatsappShare?: boolean;
                };
                if (canvasData.ok && canvasData.universities?.length) {
                  setLatestWidgets({
                    universities: canvasData.universities,
                    showComparison: Boolean(canvasData.showComparison),
                    showWhatsappShare: Boolean(canvasData.showWhatsappShare),
                    revision: Date.now(),
                  });
                }
                ws.send(
                  JSON.stringify({
                    toolResponse: {
                      functionResponses: [
                        {
                          id: fc.id,
                          name: fc.name,
                          response: {
                            shown_on_canvas: (canvasData.universities ?? []).map((u) => u.inst_name),
                          },
                        },
                      ],
                    },
                  })
                );
              } catch {}
            }
          }
        }

        const sc = msg.serverContent;
        if (!sc) return;
        if (sc.interrupted) clearLivePlayback();

        if (sc.inputTranscription?.text) {
          liveUserBufRef.current += sc.inputTranscription.text;
          const text = liveUserBufRef.current.trim();
          if (text) {
            setLiveTranscripts((prev) => {
              const last = prev[prev.length - 1];
              if (last && last.role === "user" && last.id.startsWith("live-u-cur")) {
                return [...prev.slice(0, -1), { ...last, text }];
              }
              return [...prev.slice(-10), { id: `live-u-cur-${Date.now()}`, role: "user", text }];
            });
          }
        }

        if (sc.modelTurn?.parts) {
          for (const part of sc.modelTurn.parts) {
            if (part.inlineData?.data) {
              setLiveState("speaking");
              playPcm24kBase64(part.inlineData.data);
            }
          }
        }

        if (sc.outputTranscription?.text) {
          liveModelBufRef.current += sc.outputTranscription.text;
          const text = liveModelBufRef.current.trim();
          if (text) {
            setLiveTranscripts((prev) => {
              const last = prev[prev.length - 1];
              if (last && last.role === "assistant" && last.id.startsWith("live-a-cur")) {
                return [...prev.slice(0, -1), { ...last, text }];
              }
              return [...prev.slice(-10), { id: `live-a-cur-${Date.now()}`, role: "assistant", text }];
            });
          }
        }

        if (sc.turnComplete) {
          liveUserBufRef.current = "";
          liveModelBufRef.current = "";
          setLiveTranscripts((prev) =>
            prev.map((item) =>
              item.id.includes("-cur-") ? { ...item, id: item.id.replace("-cur-", "-done-") } : item
            )
          );
          if (liveActiveRef.current) setLiveState("listening");
        }
      };

      ws.onerror = () => {
        setVoiceNotice("Conexão de voz ao vivo interrompida.");
        stopLiveTalk();
      };

      ws.onclose = () => {
        if (liveActiveRef.current) stopLiveTalk();
      };
    } catch {
      setVoiceNotice("Permita acesso ao microfone para usar a Conversa ao Vivo.");
      stopLiveTalk();
    }
  }, [clearLivePlayback, isDictating, playPcm24kBase64, stopLiveTalk]);

  const isLiveOn = liveState !== "idle";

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
        .mirante-composer-textarea {
          appearance: none !important;
          -webkit-appearance: none !important;
          border: 0 !important;
          outline: none !important;
          box-shadow: none !important;
          resize: none !important;
          background: transparent !important;
        }
        .mirante-composer-textarea:focus {
          outline: none !important;
          box-shadow: none !important;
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
            Concierge ao Vivo · Voz &amp; Canvas
          </span>
        </div>

        {/* Split-Screen: Chat Thread (Left) + Animated Generative UI Canvas (Right) */}
        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-12">
          {/* Left: Conversation Stream */}
          <ThreadPrimitive.Root className="flex min-h-0 flex-col overflow-hidden border-b border-[#E3DAC8] bg-white lg:col-span-5 lg:border-r lg:border-b-0">
            <ThreadPrimitive.Viewport className="flex-1 space-y-3.5 overflow-y-auto p-4">
              {liveTranscripts.length === 0 && (
                <ThreadPrimitive.Empty>
                  <div className="rounded-2xl border border-[#E3DAC8] bg-[#FAF8F5] p-5">
                    <h3 className="font-display text-base font-bold text-[#0B1F3A]">
                      Converse e veja o Canvas montar seu plano ao vivo
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                      Digite, dite pelo microfone ou toque em <strong>Ao Vivo</strong> para falar
                      por voz — os widgets animados aparecem automaticamente ao lado.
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
              )}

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
                      <div className="max-w-[94%] rounded-2xl rounded-bl-sm border border-[#E3DAC8] bg-[#FAF8F5] px-4 py-3 text-[12.5px] leading-relaxed text-[#1E293B]">
                        <MessagePrimitive.Content components={{ Text: FormattedMessageText }} />
                      </div>
                    </MessagePrimitive.Root>
                  ),
                }}
              />

              {/* Live Talk real-time voice transcript bubbles */}
              {liveTranscripts.map((item) =>
                item.role === "user" ? (
                  <div key={item.id} className="flex justify-end">
                    <div className="max-w-[88%] rounded-2xl rounded-br-sm bg-[#0B1F3A] px-3.5 py-2.5 text-xs leading-relaxed font-medium text-[#F7F5F0] shadow-xs">
                      <span className="mr-1.5 inline-block text-[10px] font-bold uppercase tracking-wider text-[#E6C97A]">
                        Voz
                      </span>
                      {item.text}
                    </div>
                  </div>
                ) : (
                  <div key={item.id} className="flex flex-col items-start">
                    <div className="max-w-[94%] rounded-2xl rounded-bl-sm border border-[#B8860B]/35 bg-[#FAF8F5] px-4 py-3 text-[12.5px] leading-relaxed text-[#1E293B]">
                      <span className="mb-1 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#7A5600]">
                        <Waveform size={11} weight="bold" />
                        Concierge ao Vivo
                      </span>
                      <p>{item.text}</p>
                    </div>
                  </div>
                )
              )}
            </ThreadPrimitive.Viewport>

            {/* Live Talk Active Strip / Voice Notice */}
            {(isLiveOn || isDictating || isTranscribing || voiceNotice) && (
              <div className="border-t border-[#ECE4D6] bg-[#FAF8F5] px-3.5 py-2">
                {isLiveOn ? (
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-5 items-end gap-[3px]" aria-hidden="true">
                        {[0.55, 0.95, 0.75, 1, 0.6].map((mult, i) => {
                          const h = Math.max(
                            4,
                            Math.round(
                              (liveState === "speaking" ? 16 : 6 + liveLevel * 14) * mult
                            )
                          );
                          return (
                            <span
                              key={i}
                              className={`w-[3px] rounded-full transition-all duration-100 ${
                                liveState === "speaking" ? "bg-[#B8860B]" : "bg-[#166534]"
                              }`}
                              style={{ height: `${h}px` }}
                            />
                          );
                        })}
                      </div>
                      <span className="text-[11.5px] font-semibold text-[#0B1F3A]">
                        {liveState === "connecting"
                          ? "Conectando voz ao vivo..."
                          : liveState === "speaking"
                            ? "Concierge respondendo por voz..."
                            : "Ouvindo você ao vivo — pode falar!"}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={stopLiveTalk}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#DC2626] px-2.5 py-1 text-[11px] font-bold text-white transition-opacity hover:opacity-90"
                    >
                      <Stop size={11} weight="fill" />
                      <span>Encerrar</span>
                    </button>
                  </div>
                ) : isDictating ? (
                  <div className="flex items-center justify-between text-[11.5px] font-semibold text-[#991B1B]">
                    <span className="inline-flex items-center gap-2">
                      <span className="h-2 w-2 animate-ping rounded-full bg-[#DC2626]" />
                      Gravando sua pergunta... clique no microfone para finalizar
                    </span>
                  </div>
                ) : isTranscribing ? (
                  <div className="text-[11.5px] font-semibold text-[#7A5600]">
                    Transcrevendo áudio...
                  </div>
                ) : voiceNotice ? (
                  <div className="text-[11px] font-medium text-[#991B1B]">{voiceNotice}</div>
                ) : null}
              </div>
            )}

            {/* ChatGPT / Gemini Floating Capsule Composer with Mic + Live Talk + Send */}
            <div className="border-t border-[#ECE4D6] bg-white px-3.5 py-3">
              <ComposerPrimitive.Root className="flex items-end gap-1.5 rounded-[26px] border border-[#D8CEBC] bg-[#FAF8F5] py-1.5 pr-1.5 pl-4 shadow-[0_6px_22px_-12px_rgba(11,31,58,0.22)] transition-all focus-within:border-[#0B1F3A] focus-within:bg-white focus-within:shadow-[0_10px_28px_-12px_rgba(11,31,58,0.28)]">
                <ComposerPrimitive.Input
                  rows={1}
                  placeholder="Pergunte sobre custos, bolsas ou universidades..."
                  aria-label="Mensagem para o Concierge MiranteUSA"
                  className="mirante-composer-textarea max-h-[112px] min-h-[38px] flex-1 py-2 text-[13px] leading-snug font-medium text-[#0B1F3A] placeholder:text-[#64748B]"
                />

                <div className="flex shrink-0 items-center gap-1 pb-0.5">
                  {/* Mic Dictation Button */}
                  <button
                    type="button"
                    onClick={toggleDictation}
                    disabled={isTranscribing}
                    title={isDictating ? "Parar gravação e transcrever" : "Ditar mensagem por voz"}
                    aria-label={isDictating ? "Parar gravação de voz" : "Ditar mensagem por voz"}
                    className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-all ${
                      isDictating
                        ? "bg-[#DC2626] text-white shadow-sm ring-4 ring-[#DC2626]/20"
                        : "text-[#475569] hover:bg-[#ECE6DA] hover:text-[#0B1F3A]"
                    } disabled:opacity-40`}
                  >
                    {isDictating ? (
                      <Stop size={15} weight="fill" />
                    ) : (
                      <Microphone size={18} weight="bold" />
                    )}
                  </button>

                  {/* Live Talk Bidirectional Voice Pill (Gemini Live style) */}
                  <button
                    type="button"
                    onClick={toggleLiveTalk}
                    title={isLiveOn ? "Encerrar conversa por voz ao vivo" : "Conversar ao vivo por voz com o Concierge"}
                    aria-label={isLiveOn ? "Encerrar conversa ao vivo" : "Iniciar conversa ao vivo por voz"}
                    className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[11.5px] font-bold transition-all ${
                      isLiveOn
                        ? "bg-[#166534] text-white shadow-sm ring-4 ring-[#166534]/20"
                        : "border border-[#D8CEBC] bg-white text-[#0B1F3A] hover:border-[#B8860B] hover:bg-[#F7F5F0]"
                    }`}
                  >
                    <Waveform size={16} weight="bold" className={isLiveOn ? "animate-pulse" : "text-[#B8860B]"} />
                    <span className="hidden sm:inline">{isLiveOn ? "No Ar" : "Ao Vivo"}</span>
                  </button>

                  {/* Circular Send Button (ChatGPT / Gemini style) */}
                  <ComposerPrimitive.Send
                    aria-label="Enviar mensagem"
                    title="Enviar mensagem"
                    className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#0B1F3A] text-[#F7F5F0] shadow-xs transition-all hover:bg-[#13325A] active:scale-95 disabled:cursor-not-allowed disabled:bg-[#CBD5E1] disabled:text-white"
                  >
                    <ArrowUp size={17} weight="bold" />
                  </ComposerPrimitive.Send>
                </div>
              </ComposerPrimitive.Root>
            </div>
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
