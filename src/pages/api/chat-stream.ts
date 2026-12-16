import type { APIRoute } from "astro";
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
  const metaVal = (import.meta.env as Record<string, string | undefined>)[name]?.trim();
  if (metaVal) return metaVal;
  return process.env[name]?.trim() || undefined;
}

function normalize(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

const INUNI_PARTNER_IDS = new Set([
  122409, // San Diego State University (SDSU)
  200800, // University of Akron Main Campus
  194824, // Rensselaer Polytechnic Institute (RPI)
  214777, // Pennsylvania State University-Main Campus
  192271, // LIM College
  176628, // Avila University
  140340, // Herzing University-Atlanta
  133979, // Florida Memorial University
  144351, // Concordia University-Chicago
  190114, // Metropolitan College of New York
  108232, // Academy of Art University
  183910, // Caldwell University
]);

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
    const rawCatalog = await sql<CatalogMini[]>`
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
    catalog = rawCatalog.map((u) => ({
      ...u,
      is_partner_inuni: INUNI_PARTNER_IDS.has(Number(u.unitid)),
    }));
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

      // Helper to match universities from text & emit live Canvas widgets
      const matchUniversities = (combinedText: string, userOnly: string): CatalogMini[] => {
        const normCombined = normalize(combinedText);
        const normUser = normalize(userOnly);

        // Policy/non-US trap guard: do NOT emit random US university cards for pure FAFSA/Oxford/visa-rule questions
        const isPolicyOrNonUsOnly =
          /\b(fafsa|pell grant|oxford|cambridge|usp|unicamp|canada|uk|reino unido)\b/.test(normUser) &&
          !/\b(compar|quais universidades|sugira|indique|opcoes|melhores|alabama|florida|california|texas|akron|sdsu|penn state|rpi|lim|avila)\b/.test(normUser);
        if (isPolicyOrNonUsOnly) return [];

        const BARE_GEO_WORDS = new Set([
          "florida", "california", "texas", "alabama", "ohio", "miami", "chicago",
          "boston", "new york", "atlanta", "virginia", "michigan", "arizona",
          "washington", "georgia", "illinois", "indiana", "colorado", "kansas",
        ]);
        const byName = catalog.filter((u) => {
          const n = normalize(u.inst_name);
          const short = n.replace(/\b(main campus|at |the |university of )\b/g, "").trim();
          const aliasMatch =
            (u.unitid === 122409 && /\bsdsu\b|san diego state/.test(normCombined)) ||
            (u.unitid === 194824 && /\brpi\b|rensselaer/.test(normCombined)) ||
            (u.unitid === 214777 && /penn state/.test(normCombined)) ||
            (u.unitid === 100663 && /\buab\b/.test(normCombined)) ||
            (u.unitid === 192271 && /\blim college\b|\blim\b/.test(normCombined)) ||
            (u.unitid === 176628 && /\bavila\b/.test(normCombined)) ||
            (u.unitid === 133979 && /florida memorial/.test(normCombined)) ||
            (u.unitid === 200800 && /\bakron\b/.test(normCombined)) ||
            (u.unitid === 183910 && /\bcaldwell\b/.test(normCombined));
          const safeShortMatch =
            short.length >= 6 &&
            !BARE_GEO_WORDS.has(short) &&
            normCombined.includes(short);
          return aliasMatch || normCombined.includes(n) || safeShortMatch;
        });

        const stateKeywords: Array<[RegExp, string]> = [
          [/\balabama\b/, "AL"],
          [/\bflorida\b|\bmiami\b|\borlando\b/, "FL"],
          [/\bcalifornia\b|\blos angeles\b/, "CA"],
          [/\btexas\b|\baustin\b|\bhouston\b/, "TX"],
          [/\bnova york\b|\bnew york\b|\bny\b/, "NY"],
          [/\bmassachusetts\b|\bboston\b/, "MA"],
        ];
        const requestedState = stateKeywords.find(([re]) => re.test(normUser))?.[1] ?? null;
        const userExplicitlyNamed = catalog.filter((u) => {
          const n = normalize(u.inst_name);
          return (
            normUser.includes(n) ||
            (u.unitid === 122409 && /\bsdsu\b|san diego state/.test(normUser)) ||
            (u.unitid === 194824 && /\brpi\b|rensselaer/.test(normUser)) ||
            (u.unitid === 214777 && /penn state/.test(normUser)) ||
            (u.unitid === 192271 && /\blim\b/.test(normUser)) ||
            (u.unitid === 176628 && /\bavila\b/.test(normUser)) ||
            (u.unitid === 200800 && /\bakron\b/.test(normUser))
          );
        });

        // Parse BRL or USD annual budget if user mentions one (e.g. "R$ 120 mil", "120k reais", "US$ 25 mil")
        let maxTuitionUsd: number | null = null;
        const brlMatch = normUser.match(/(?:r\$\s*|reais\s*)(\d+(?:[.,]\d+)?)\s*(mil|k)?/i) || normUser.match(/(\d+(?:[.,]\d+)?)\s*(mil|k)\s*(?:reais|brl|por ano)/i);
        if (brlMatch) {
          const rawNum = Number(brlMatch[1].replace(",", "."));
          const brlAmt = brlMatch[2] || rawNum < 1000 ? rawNum * 1000 : rawNum;
          if (brlAmt >= 30000) maxTuitionUsd = Math.round(brlAmt / 5.78);
        }
        const usdMatch = normUser.match(/(?:us\$\s*|\$\s*)(\d+(?:[.,]\d+)?)\s*(mil|k)?/i);
        if (!maxTuitionUsd && usdMatch) {
          const rawNum = Number(usdMatch[1].replace(",", "."));
          maxTuitionUsd = usdMatch[2] || rawNum < 200 ? rawNum * 1000 : rawNum;
        }

        const wantsPartner = /\b(inuni|parceir|partner|bolsa|acordo)\b/.test(normUser);
        const wantsDuolingo = /\bduolingo\b/.test(normUser);

        // Start with exact name matches; if user specified a strict budget without naming schools, drop $50k+ mismatches
        let result = byName
          .filter((u) => {
            if (maxTuitionUsd && userExplicitlyNamed.length === 0 && typeof u.out_of_state_tuition_usd === "number") {
              return u.out_of_state_tuition_usd <= maxTuitionUsd * 1.45;
            }
            return true;
          })
          .sort((a, b) => (a.is_partner_inuni === b.is_partner_inuni ? 0 : a.is_partner_inuni ? -1 : 1))
          .slice(0, 4);

        // If user asked for a whole state (e.g. "universidades no Alabama") without explicitly comparing 2+ named schools, include all state matches!
        if (requestedState && userExplicitlyNamed.length < 2) {
          const stateSchools = catalog.filter((u) => {
            if (u.state_abbr !== requestedState) return false;
            if (wantsDuolingo && !u.duolingo_accepted) return false;
            if (maxTuitionUsd && typeof u.out_of_state_tuition_usd === "number" && u.out_of_state_tuition_usd > maxTuitionUsd * 1.15) return false;
            return true;
          });
          for (const s of stateSchools) {
            if (!result.some((m) => m.unitid === s.unitid)) result.push(s);
          }
          result = result.slice(0, 4);
        }

        // If user gave a budget (e.g. R$ 120k/yr) and fewer than 3 schools matched, top up with affordable InUni partners that actually fit!
        if (maxTuitionUsd && result.length < 3 && userExplicitlyNamed.length === 0) {
          const affordable = catalog
            .filter((u) => typeof u.out_of_state_tuition_usd === "number" && u.out_of_state_tuition_usd <= maxTuitionUsd! * 1.25)
            .sort((a, b) => {
              if (a.is_partner_inuni !== b.is_partner_inuni) return a.is_partner_inuni ? -1 : 1;
              return (a.out_of_state_tuition_usd ?? 99999) - (b.out_of_state_tuition_usd ?? 99999);
            });
          for (const a of affordable) {
            if (!result.some((m) => m.unitid === a.unitid)) result.push(a);
          }
          result = result.slice(0, 4);
        }

        if (result.length === 0 && (wantsPartner || wantsDuolingo)) {
          const extra = catalog
            .filter((u) => {
              if (wantsPartner && !u.is_partner_inuni && !u.intl_scholarships_available) return false;
              if (wantsDuolingo && !u.duolingo_accepted) return false;
              return true;
            })
            .sort((a, b) => (a.is_partner_inuni === b.is_partner_inuni ? 0 : a.is_partner_inuni ? -1 : 1));
          result = extra.slice(0, 4);
        }

        return result.slice(0, 4);
      };

      // Instant early widgets so the Animated Canvas pops alive while LLM responds!
      const earlyMatches = matchUniversities(lastUserMsg, lastUserMsg);
      if (earlyMatches.length > 0) {
        sendEvent({
          type: "widgets",
          universities: earlyMatches,
          showComparison:
            earlyMatches.length >= 2 || /compar|versus|vs\b|diferen|tabela|custo/i.test(lastUserMsg),
          showWhatsappShare: true,
        });
      }

      let fullReply = "";

      // 0. Tier-1 $0 Deterministic Greeting Gate (ported from chatbot/ workersAi triage)
      const trimmedGreeting = lastUserMsg.trim();
      if (/^(oi|ol[áa]|e\s*a[íi]|bom dia|boa tarde|boa noite|tudo bem|hello|hi|hey|obrigad[oa]|valeu)[\s!.?]*$/i.test(trimmedGreeting)) {
        const isEn = /^(hello|hi|hey)[\s!.?]*$/i.test(trimmedGreeting);
        fullReply = isEn
          ? `Hey! I'm MiranteUSA's Older Brother AI Concierge. I work with live data across our ${catalog.length} U.S. universities (including 12 official InUni partners, all 8 Ivies, and 3 Alabama campuses). Tell me your high school GPA, annual budget, or target major—and I'll build your shortlist live on the Canvas.`
          : `E aí! Eu sou o Concierge "Irmão Mais Velho" da MiranteUSA, conectado ao nosso catálogo ao vivo de ${catalog.length} universidades americanas (incluindo 12 parceiras InUni, todas as 8 Ivies e 3 opções no Alabama). Me conta sua média escolar (0 a 10), orçamento anual em Reais ou área desejada que eu já monto suas opções aqui no Canvas!`;
        sendEvent({ type: "delta", text: fullReply });
      }

      // 1. Primary: Groq fast reasoning/chat (openai/gpt-oss-120b / qwen/qwen3.8-27b — sub-2s streaming!)
      if (!fullReply && groqKey) {
        for (const groqModel of ["qwen/qwen3.8-27b", "openai/gpt-oss-120b", "openai/gpt-oss-20b"]) {
          if (fullReply) break;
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
                  model: groqModel,
                  stream: true,
                  temperature: 0.35,
                  max_tokens: 900,
                  messages: [
                    { role: "system", content: systemPrompt },
                    ...messages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
                  ],
                }),
                signal: AbortSignal.timeout(9000),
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
      }

      // 2. Fallback: Gemini 3 Flash Preview (verified HTTP 200)
      if (!fullReply && geminiKey) {
        try {
          const gemRes = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${encodeURIComponent(geminiKey)}`,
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

      // 3. Smart Context-Aware SQL Catalog Fallback (uses matched schools, NEVER random Harvard for R$120k!)
      if (!fullReply) {
        const fbSchools = earlyMatches.length > 0 ? earlyMatches : catalog.filter((u) => u.is_partner_inuni).slice(0, 3);
        const topNames = fbSchools
          .map((u) => `${u.inst_name} (${u.out_of_state_tuition_usd ? `US$ ${Math.round(u.out_of_state_tuition_usd).toLocaleString("en-US")}/ano` : "sob consulta"})`)
          .join(", ");
        fullReply = `Separei opções reais do nosso catálogo de ${catalog.length} universidades americanas alinhadas ao seu perfil: ${topNames}. Veja os cards e a conversão em Reais ao lado no Canvas — quer comparar bolsas ou requisitos de Duolingo entre elas?`;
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

      // Final Canvas Decision Widgets (merging LLM recommendations + user intent)
      const matched = matchUniversities(`${fullReply} ${lastUserMsg}`, lastUserMsg);
      if (matched.length > 0) {
        sendEvent({
          type: "widgets",
          universities: matched,
          showComparison:
            matched.length >= 2 || /compar|versus|vs\b|diferen|tabela|custo/i.test(lastUserMsg),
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
