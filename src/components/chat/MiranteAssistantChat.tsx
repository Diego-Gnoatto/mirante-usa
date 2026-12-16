import React, { useMemo, useState } from "react";
import {
  AssistantRuntimeProvider,
  ComposerPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  useLocalRuntime,
  type ChatModelAdapter,
} from "@assistant-ui/react";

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
}

interface WidgetAttachment {
  universities: MatchedUniversity[];
  showComparison: boolean;
  showWhatsappShare: boolean;
}

const FX_FALLBACK = 5.8;

function formatUsd(v: number | null): string {
  if (typeof v !== "number") return "Consultar";
  return `US$ ${Math.round(v).toLocaleString("en-US")}`;
}

function formatBrl(v: number | null): string {
  if (typeof v !== "number") return "—";
  return `R$ ${Math.round(v * FX_FALLBACK).toLocaleString("pt-BR")}`;
}

function buildWhatsappHref(schools: MatchedUniversity[]): string {
  const lines = [
    "Oi! Estava simulando universidades nos EUA no Concierge MiranteUSA:",
    ...schools.map(
      (s) =>
        `• ${s.inst_name} (${s.city}, ${s.state_abbr}) — Anuidade: ${formatUsd(s.out_of_state_tuition_usd)}/ano (${formatBrl(s.out_of_state_tuition_usd)}/ano)`
    ),
    "Veja mais em: https://miranteusa.com.br/calculadora?utm_source=whatsapp&utm_medium=chat_share",
  ];
  return `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`;
}

function InlineWidgets({ data }: { data: WidgetAttachment }) {
  if (!data.universities.length) return null;
  return (
    <div className="mt-3 space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {data.universities.map((u) => (
          <article
            key={u.unitid}
            className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
          >
            <img
              src={`/images/universities/${u.slug}.jpg`}
              alt={u.inst_name}
              className="h-24 w-full bg-slate-100 object-cover"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = "none";
              }}
            />
            <div className="p-3">
              <h4 className="text-sm font-bold text-slate-900">{u.inst_name}</h4>
              <p className="text-xs text-slate-500">
                {u.city}, {u.state_abbr}
              </p>
              <div className="mt-2 flex flex-wrap gap-1">
                {u.duolingo_accepted && (
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                    Duolingo {u.duolingo_min_score ?? "OK"}
                  </span>
                )}
                {u.intl_scholarships_available && (
                  <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                    Bolsas Intl
                  </span>
                )}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2 text-xs">
                <div>
                  <span className="block text-[10px] text-slate-500">Anuidade</span>
                  <strong>{formatUsd(u.out_of_state_tuition_usd)}</strong>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-500">Aceitação</span>
                  <strong>
                    {typeof u.acceptance_rate === "number" ? `${u.acceptance_rate}%` : "—"}
                  </strong>
                </div>
              </div>
              <div className="mt-2 flex gap-2">
                <a
                  href={`/universidade/${u.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 rounded-lg border border-slate-200 py-1.5 text-center text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Ver Perfil ↗
                </a>
                <a
                  href={`/calculadora?unitid=${u.unitid}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 rounded-lg bg-[#0B1F3A] py-1.5 text-center text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Chances →
                </a>
              </div>
            </div>
          </article>
        ))}
      </div>

      {data.showComparison && data.universities.length >= 2 && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-3 py-2">Universidade</th>
                <th className="px-3 py-2">Anuidade (USD / BRL)</th>
                <th className="px-3 py-2">Moradia</th>
                <th className="px-3 py-2">Aceitação</th>
                <th className="px-3 py-2">Duolingo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.universities.map((u) => (
                <tr key={u.unitid}>
                  <td className="px-3 py-2 font-semibold text-slate-900">
                    {u.inst_name} ({u.state_abbr})
                  </td>
                  <td className="px-3 py-2">
                    {formatUsd(u.out_of_state_tuition_usd)} ({formatBrl(u.out_of_state_tuition_usd)})
                  </td>
                  <td className="px-3 py-2">{formatUsd(u.room_and_board_usd)}</td>
                  <td className="px-3 py-2">
                    {typeof u.acceptance_rate === "number" ? `${u.acceptance_rate}%` : "—"}
                  </td>
                  <td className="px-3 py-2">
                    {u.duolingo_accepted ? `Sim (${u.duolingo_min_score ?? "OK"})` : "Não"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data.showWhatsappShare && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-900">
          <span>
            <strong>Quer compartilhar com sua família?</strong> Envie este resumo em Reais direto no WhatsApp.
          </span>
          <a
            href={buildWhatsappHref(data.universities)}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white hover:bg-emerald-700"
          >
            Enviar para meus pais no WhatsApp ↗
          </a>
        </div>
      )}
    </div>
  );
}

export default function MiranteAssistantChat() {
  const [latestWidgets, setLatestWidgets] = useState<WidgetAttachment | null>(null);

  const adapter = useMemo<ChatModelAdapter>(
    () => ({
      async *run({ messages, abortSignal }) {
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
                });
              }
            } catch {}
          }
        }
      },
    }),
    []
  );

  const runtime = useLocalRuntime(adapter);

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <div className="mx-auto flex h-[680px] max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-200 bg-[#0F4C81] px-5 py-3.5 text-white">
          <div>
            <h2 className="text-base font-bold">Concierge MiranteUSA (Streaming + Rich UI)</h2>
            <p className="text-xs text-blue-100">
              Comparação em tempo real, 51 universidades dos EUA, PT-BR &amp; English
            </p>
          </div>
          <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
            assistant-ui + Groq
          </span>
        </div>

        <ThreadPrimitive.Root className="flex flex-1 flex-col overflow-hidden bg-slate-50">
          <ThreadPrimitive.Viewport className="flex-1 space-y-4 overflow-y-auto p-5">
            <ThreadPrimitive.Empty>
              <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
                <h3 className="text-lg font-bold text-slate-900">
                  Tudo sobre estudar nos EUA em uma única conversa
                </h3>
                <p className="mt-1 text-sm text-slate-600">
                  Compare universidades, veja custos reais em Reais e envie seu plano para seus pais sem sair do chat.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {[
                    "Compare University of Akron vs University of South Florida",
                    "Quero universidades no Texas com bolsas",
                    "Can you speak English with me?",
                  ].map((prompt) => (
                    <ThreadPrimitive.Suggestion
                      key={prompt}
                      prompt={prompt}
                      autoSend
                      className="cursor-pointer rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#0F4C81] hover:bg-blue-100"
                    >
                      {prompt}
                    </ThreadPrimitive.Suggestion>
                  ))}
                </div>
              </div>
            </ThreadPrimitive.Empty>

            <ThreadPrimitive.Messages
              components={{
                UserMessage: () => (
                  <MessagePrimitive.Root className="flex justify-end">
                    <div className="max-w-[82%] rounded-2xl rounded-br-sm bg-[#0F4C81] px-4 py-2.5 text-sm text-white shadow-sm">
                      <MessagePrimitive.Content />
                    </div>
                  </MessagePrimitive.Root>
                ),
                AssistantMessage: () => (
                  <MessagePrimitive.Root className="flex flex-col items-start">
                    <div className="max-w-[92%] rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-4 py-3 text-sm leading-relaxed text-slate-800 shadow-sm">
                      <MessagePrimitive.Content />
                    </div>
                  </MessagePrimitive.Root>
                ),
              }}
            />

            {latestWidgets && <InlineWidgets data={latestWidgets} />}
          </ThreadPrimitive.Viewport>

          <ComposerPrimitive.Root className="flex items-center gap-2 border-t border-slate-200 bg-white p-3">
            <ComposerPrimitive.Input
              placeholder="Pergunte em Português ou English (ex: Compare Akron vs USF)..."
              className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#0B1F3A]"
            />
            <ComposerPrimitive.Send className="rounded-xl bg-[#0B1F3A] px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50">
              Enviar
            </ComposerPrimitive.Send>
          </ComposerPrimitive.Root>
        </ThreadPrimitive.Root>
      </div>
    </AssistantRuntimeProvider>
  );
}
