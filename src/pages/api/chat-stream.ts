import type { APIRoute } from "astro";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseCookies } from "../../lib/attribution";
import { getDb } from "../../lib/db";

interface StreamMessage {
  role: "user" | "assistant";
  content: string;
}

interface CatalogMini {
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

// In-memory 15 req/min rate limiter per IP
const rateBucket = new Map<string, number[]>();
function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const windowStart = now - 60_000;
  const recent = (rateBucket.get(ip) ?? []).filter((t) => t > windowStart);
  if (recent.length >= 15) {
    rateBucket.set(ip, recent);
    return true;
  }
  recent.push(now);
  rateBucket.set(ip, recent);
  return false;
}

function readSecret(name: string): string | undefined {
  const fromEnv = process.env[name]?.trim();
  if (fromEnv) return fromEnv;
  const chatbotEnvPath = resolve(process.cwd(), "chatbot/.env");
  if (existsSync(chatbotEnvPath)) {
    const line = readFileSync(chatbotEnvPath, "utf8")
      .split(/\r?\n/)
      .find((l) => l.startsWith(`${name}=`));
    if (line) return line.split("=").slice(1).join("=").trim();
  }
  return undefined;
}

function normalize(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    clientAddress ||
    "unknown";
  if (isRateLimited(clientIp)) {
    return new Response(
      JSON.stringify({ error: "Muitas mensagens seguidas. Aguarde 1 minuto." }),
      { status: 429, headers: { "Content-Type": "application/json; charset=utf-8" } }
    );
  }

  let body: { messages?: StreamMessage[]; sessionId?: string };
  try {
    body = (await request.json()) as { messages?: StreamMessage[]; sessionId?: string };
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON" }), { status: 400 });
  }

  const messages = Array.isArray(body.messages) ? body.messages : [];
  if (messages.length > 30) {
    return new Response(
      JSON.stringify({ error: "Limite de 30 mensagens por sessão atingido. Use o Diagnóstico ou agende uma conversa." }),
      { status: 400, headers: { "Content-Type": "application/json; charset=utf-8" } }
    );
  }

  const lastUserMsg =
    [...messages].reverse().find((m) => m.role === "user")?.content ?? "";

  let catalog: CatalogMini[] = [];
  let sql: ReturnType<typeof getDb> | undefined;
  try {
    sql = getDb();
    catalog = await sql<CatalogMini[]>`
      SELECT
        unitid,
        slug,
        inst_name,
        city,
        state_abbr,
        out_of_state_tuition_usd,
        room_and_board_usd,
        acceptance_rate,
        duolingo_accepted,
        duolingo_min_score,
        intl_scholarships_available,
        is_partner_inuni
      FROM v_institutions_current
      ORDER BY numeric_score DESC NULLS LAST, inst_name ASC
    `;
  } catch {
    catalog = [];
  }

  const catalogLines = catalog
    .map((u) => {
      const t = u.out_of_state_tuition_usd
        ? `$${Math.round(u.out_of_state_tuition_usd / 1000)}k`
        : "N/D";
      const a = typeof u.acceptance_rate === "number" ? `${u.acceptance_rate}%` : "N/D";
      const d = u.duolingo_accepted ? `Duo:${u.duolingo_min_score ?? "Sim"}` : "Duo:Não";
      const p = u.is_partner_inuni ? " [Parceira]" : "";
      return `[${u.unitid}] ${u.inst_name} (${u.city}, ${u.state_abbr})${p} | Tuit:${t} | Aceit:${a} | ${d}`;
    })
    .join("\n");

  const systemPrompt = [
    "Você é o 'Irmão Mais Velho' da MiranteUSA — um mentor brasileiro experiente que já trilhou a admissão nos EUA.",
    "IDIOMA: Detecte automaticamente o idioma do usuário. Responda em Português do Brasil (pt-BR) por padrão; se o usuário escrever em inglês, responda naturalmente em inglês (en-US) sem pedir confirmação.",
    "5 OBJEÇÕES PRINCIPAIS: (1) Orçamento apertado -> sugira bolsas de mérito e trilha 2+2; (2) Nota média baixa -> admissão holística/pathways; (3) Sem TOEFL -> destaque universidades que aceitam Duolingo; (4) Sonho Ivy League -> equilibre Reach/Target/Safety; (5) Dúvida dos pais sobre dólar -> destaque ROI STEM OPT de 36 meses.",
    "ESTILO: Caloroso, direto (máximo 2–3 parágrafos curtos), honesto sobre custos F-1 (nunca use subsídio doméstico americano).",
    "",
    `CATÁLOGO MIRANTEUSA (${catalog.length} UNIVERSIDADES):`,
    catalogLines,
  ].join("\n");

  const geminiKey = readSecret("GEMINI_API_KEY");
  const groqKey = readSecret("GROQ_API_KEY");
  const cookies = parseCookies(request.headers.get("cookie"));
  const visitorId = cookies.mirante_vid ?? null;
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (data: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };

      let fullReply = "";

      // 1. Primary: Gemini 2.5 Flash
      if (geminiKey) {
        try {
          const gemRes = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                systemInstruction: { parts: [{ text: systemPrompt }] },
                contents: messages.slice(-8).map((m) => ({
                  role: m.role === "assistant" ? "model" : "user",
                  parts: [{ text: m.content }],
                })),
                generationConfig: { temperature: 0.4, maxOutputTokens: 900 },
              }),
              signal: AbortSignal.timeout(12000),
            }
          );
          if (gemRes.ok) {
            const gemJson = (await gemRes.json()) as {
              candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
            };
            const text = gemJson.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? "";
            if (text) {
              fullReply = text;
              sendEvent({ type: "delta", text: fullReply });
            }
          }
        } catch {}
      }

      // 2. Fallback: Groq llama-3.3-70b-versatile
      if (!fullReply && groqKey) {
        try {
          const groqRes = await fetch(
            "https://api.groq.com/openai/v1/chat/completions",
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${groqKey}`,
              },
              body: JSON.stringify({
                model: "llama-3.3-70b-versatile",
                stream: true,
                temperature: 0.4,
                max_tokens: 900,
                messages: [
                  { role: "system", content: systemPrompt },
                  ...messages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
                ],
              }),
              signal: AbortSignal.timeout(12000),
            }
          );

          if (groqRes.ok && groqRes.body) {
            const reader = groqRes.body.getReader();
            const decoder = new TextDecoder();
            let buffer = "";
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              buffer += decoder.decode(value, { stream: true });
              const lines = buffer.split("\n");
              buffer = lines.pop() ?? "";
              for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed.startsWith("data:")) continue;
                const payload = trimmed.slice(5).trim();
                if (payload === "[DONE]") continue;
                try {
                  const parsed = JSON.parse(payload) as {
                    choices?: Array<{ delta?: { content?: string } }>;
                  };
                  const delta = parsed.choices?.[0]?.delta?.content;
                  if (delta) {
                    fullReply += delta;
                    sendEvent({ type: "delta", text: delta });
                  }
                } catch {}
              }
            }
          }
        } catch {}
      }

      // 3. Deterministic SQL Catalog Fallback
      if (!fullReply) {
        const topNames = catalog.slice(0, 3).map((u) => u.inst_name).join(", ");
        fullReply = `Temos ${catalog.length} universidades curadas no catálogo MiranteUSA${topNames ? ` (incluindo ${topNames})` : ""}. Posso comparar custos internacionais em reais, bolsas e aceitação de Duolingo — qual é o seu orçamento anual e média escolar?`;
        sendEvent({ type: "delta", text: fullReply });
      }

      // Persist session to chat_sessions non-blockingly
      if (sql && lastUserMsg) {
        const updatedMsgs = [
          ...messages.slice(-29),
          { role: "assistant" as const, content: fullReply },
        ];
        sql`
          INSERT INTO chat_sessions (visitor_id, language, messages, message_count)
          VALUES (
            ${visitorId},
            ${/\b(cost|tuition|english|university|how|what)\b/i.test(lastUserMsg) ? "en-US" : "pt-BR"},
            ${sql.json(updatedMsgs as unknown as Record<string, string>[])},
            ${updatedMsgs.length}
          )
        `.catch(() => {});
      }

      // Attach inline Decision Widgets
      const normCombined = normalize(`${fullReply} ${lastUserMsg}`);
      const matched = catalog
        .filter((u) => {
          const n = normalize(u.inst_name);
          const short = n.replace(/\b(main campus|at |the |university of )\b/g, "").trim();
          return normCombined.includes(n) || (short.length >= 5 && normCombined.includes(short));
        })
        .slice(0, 3);

      if (matched.length > 0) {
        sendEvent({
          type: "widgets",
          universities: matched,
          showComparison:
            matched.length >= 2 || /compar|versus|vs\b|diferen/i.test(lastUserMsg),
          showWhatsappShare: true,
        });
      }

      sendEvent({ type: "done" });
      controller.close();
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store",
      Connection: "keep-alive",
    },
  });
};
