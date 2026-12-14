import type { APIRoute } from "astro";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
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
}

function readGroqKey(): string | undefined {
  const fromEnv = process.env.GROQ_API_KEY?.trim();
  if (fromEnv) return fromEnv;
  const chatbotEnvPath = resolve(process.cwd(), "chatbot/.env");
  if (existsSync(chatbotEnvPath)) {
    const line = readFileSync(chatbotEnvPath, "utf8")
      .split(/\r?\n/)
      .find((l) => l.startsWith("GROQ_API_KEY="));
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

export const POST: APIRoute = async ({ request }) => {
  let body: { messages?: StreamMessage[] };
  try {
    body = (await request.json()) as { messages?: StreamMessage[] };
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON" }), {
      status: 400,
    });
  }

  const messages = Array.isArray(body.messages) ? body.messages : [];
  const lastUserMsg =
    [...messages].reverse().find((m) => m.role === "user")?.content ?? "";

  let catalog: CatalogMini[] = [];
  try {
    const sql = getDb();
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
        intl_scholarships_available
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
      return `[${u.unitid}] ${u.inst_name} (${u.city}, ${u.state_abbr}) | Tuit:${t} | Aceit:${a} | ${d}`;
    })
    .join("\n");

  const systemPrompt = [
    "Você é o Concierge Oficial da MiranteUSA (consultoria de universidades nos EUA para brasileiros).",
    "IDIOMA: Responda em Português do Brasil (pt-BR) por padrão; se o usuário escrever em inglês ou pedir inglês, mude imediatamente para inglês (en-US).",
    "ESTILO: Seja claro, conciso (máximo 2-3 parágrafos curtos) e use apenas dados do catálogo abaixo.",
    "",
    "CATÁLOGO MIRANTEUSA (51 UNIVERSIDADES):",
    catalogLines,
  ].join("\n");

  const groqKey = readGroqKey();
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (data: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };

      let fullReply = "";
      if (groqKey) {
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
                model: "openai/gpt-oss-120b",
                stream: true,
                temperature: 0.4,
                max_tokens: 1200,
                messages: [
                  { role: "system", content: systemPrompt },
                  ...messages.slice(-8).map((m) => ({
                    role: m.role,
                    content: m.content,
                  })),
                ],
              }),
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

      if (!fullReply) {
        fullReply =
          "Temos 51 universidades no catálogo MiranteUSA. Posso comparar custos, bolsas internacionais e chances de admissão para você — qual estado ou curso você procura?";
        sendEvent({ type: "delta", text: fullReply });
      }

      // Detect universities mentioned in reply (or user query) to attach rich inline Decision Widgets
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
            matched.length >= 2 ||
            /compar|versus|vs\b|diferen/i.test(lastUserMsg),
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
