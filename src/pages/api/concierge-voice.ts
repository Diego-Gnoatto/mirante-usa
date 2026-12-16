import type { APIRoute } from "astro";
import { getDb } from "../../lib/db";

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

const tokenRateMap = new Map<string, number[]>();
const apiRateMap = new Map<string, number[]>();

function isLimited(map: Map<string, number[]>, ip: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const recent = (map.get(ip) ?? []).filter((t) => t > now - windowMs);
  if (recent.length >= max) {
    map.set(ip, recent);
    return true;
  }
  recent.push(now);
  map.set(ip, recent);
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

async function fetchCatalog(): Promise<CatalogMini[]> {
  try {
    const sql = getDb();
    const raw = await sql<CatalogMini[]>`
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
    return raw.map((u) => ({
      ...u,
      is_partner_inuni: INUNI_PARTNER_IDS.has(Number(u.unitid)),
    }));
  } catch {
    return [];
  }
}

function resolveCanvasSchools(
  catalog: CatalogMini[],
  params: {
    query?: string;
    state?: string;
    max_budget_brl?: number;
    university_names?: string[];
  }
): CatalogMini[] {
  const normQ = normalize(
    [params.query ?? "", ...(params.university_names ?? [])].join(" ")
  );

  const BARE_GEO_WORDS = new Set([
    "florida", "california", "texas", "alabama", "ohio", "miami", "chicago",
    "boston", "new york", "atlanta", "virginia", "michigan", "arizona",
    "washington", "georgia", "illinois", "indiana", "colorado", "kansas",
  ]);

  const byName = catalog.filter((u) => {
    const n = normalize(u.inst_name);
    const short = n.replace(/\b(main campus|at |the |university of )\b/g, "").trim();
    const aliasMatch =
      (u.unitid === 122409 && /\bsdsu\b|san diego state/.test(normQ)) ||
      (u.unitid === 194824 && /\brpi\b|rensselaer/.test(normQ)) ||
      (u.unitid === 214777 && /penn state/.test(normQ)) ||
      (u.unitid === 100663 && /\buab\b/.test(normQ)) ||
      (u.unitid === 192271 && /\blim\b/.test(normQ)) ||
      (u.unitid === 176628 && /\bavila\b/.test(normQ)) ||
      (u.unitid === 133979 && /florida memorial/.test(normQ)) ||
      (u.unitid === 200800 && /\bakron\b/.test(normQ)) ||
      (u.unitid === 183910 && /\bcaldwell\b/.test(normQ));
    const safeShort = short.length >= 6 && !BARE_GEO_WORDS.has(short) && normQ.includes(short);
    return aliasMatch || (n.length > 0 && normQ.includes(n)) || safeShort;
  });

  let result = byName.slice(0, 4);

  const stateCode = params.state?.trim().toUpperCase().slice(0, 2) || null;
  if (stateCode && result.length < 2) {
    const inState = catalog.filter((u) => u.state_abbr === stateCode);
    for (const s of inState) {
      if (!result.some((r) => r.unitid === s.unitid)) result.push(s);
    }
    result = result.slice(0, 4);
  }

  const maxUsd =
    typeof params.max_budget_brl === "number" && params.max_budget_brl >= 30000
      ? Math.round(params.max_budget_brl / 5.78)
      : null;

  if (maxUsd && result.length < 3) {
    const affordable = catalog
      .filter((u) => typeof u.out_of_state_tuition_usd === "number" && u.out_of_state_tuition_usd <= maxUsd * 1.25)
      .sort((a, b) => {
        if (a.is_partner_inuni !== b.is_partner_inuni) return a.is_partner_inuni ? -1 : 1;
        return (a.out_of_state_tuition_usd ?? 99999) - (b.out_of_state_tuition_usd ?? 99999);
      });
    for (const a of affordable) {
      if (!result.some((r) => r.unitid === a.unitid)) result.push(a);
    }
    result = result.slice(0, 4);
  }

  if (result.length === 0) {
    result = catalog
      .filter((u) => u.is_partner_inuni)
      .sort((a, b) => (a.out_of_state_tuition_usd ?? 99999) - (b.out_of_state_tuition_usd ?? 99999))
      .slice(0, 3);
  }

  return result.slice(0, 4);
}

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    clientAddress ||
    "unknown";

  const ct = request.headers.get("content-type") || "";

  // 1. Audio dictation -> Groq Whisper server-side transcription
  if (ct.includes("multipart/form-data")) {
    if (isLimited(apiRateMap, clientIp, 20, 60_000)) {
      return new Response(JSON.stringify({ ok: false, error: "Muitas transcrições seguidas. Aguarde 1 minuto." }), {
        status: 429,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }
    const groqKey = readSecret("GROQ_API_KEY");
    if (!groqKey) {
      return new Response(JSON.stringify({ ok: false, error: "Serviço de transcrição indisponível." }), {
        status: 503,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }
    try {
      const form = await request.formData();
      const file = form.get("file");
      if (!(file instanceof Blob)) {
        return new Response(JSON.stringify({ ok: false, error: "Arquivo de áudio ausente." }), {
          status: 400,
          headers: { "Content-Type": "application/json; charset=utf-8" },
        });
      }
      if (file.size > 4 * 1024 * 1024) {
        return new Response(JSON.stringify({ ok: false, error: "Áudio muito longo (máximo 4 MB)." }), {
          status: 413,
          headers: { "Content-Type": "application/json; charset=utf-8" },
        });
      }

      const outForm = new FormData();
      outForm.append("file", file, "concierge-voice.webm");
      outForm.append("model", "whisper-large-v3-turbo");
      outForm.append(
        "prompt",
        "MiranteUSA, Akron, Alabama, Auburn, UAB, San Diego State, Penn State, RPI, LIM College, Avila, Florida Memorial, Caldwell, InUni, Duolingo, TOEFL, F-1, STEM OPT, GPA, bolsas, Reais"
      );

      const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
        method: "POST",
        headers: { Authorization: `Bearer ${groqKey}` },
        body: outForm,
        signal: AbortSignal.timeout(15_000),
      });
      const json = (await res.json()) as { text?: string; error?: { message?: string } };
      return new Response(
        JSON.stringify({ ok: res.ok, text: (json.text ?? "").trim(), error: json.error?.message }),
        {
          status: res.ok ? 200 : 502,
          headers: { "Content-Type": "application/json; charset=utf-8" },
        }
      );
    } catch (err) {
      return new Response(
        JSON.stringify({ ok: false, error: err instanceof Error ? err.message : "Erro na transcrição." }),
        { status: 500, headers: { "Content-Type": "application/json; charset=utf-8" } }
      );
    }
  }

  let body: {
    action?: "live_token" | "resolve_canvas";
    query?: string;
    state?: string;
    max_budget_brl?: number;
    university_names?: string[];
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return new Response(JSON.stringify({ ok: false, error: "Invalid JSON" }), {
      status: 400,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }

  // 2. Ephemeral Gemini 4 Live session token (API key never leaves server)
  if (body.action === "live_token") {
    if (isLimited(tokenRateMap, clientIp, 8, 10 * 60_000)) {
      return new Response(
        JSON.stringify({ ok: false, error: "Limite de sessões ao vivo atingido. Aguarde alguns minutos." }),
        { status: 429, headers: { "Content-Type": "application/json; charset=utf-8" } }
      );
    }
    const gemKey = readSecret("GEMINI_API_KEY");
    if (!gemKey) {
      return new Response(JSON.stringify({ ok: false, error: "Voz ao vivo indisponível no momento." }), {
        status: 503,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }

    try {
      const expireTime = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      const newSessionExpireTime = new Date(Date.now() + 2 * 60 * 1000).toISOString();
      const [tokRes, catalog] = await Promise.all([
        fetch("https://generativelanguage.googleapis.com/v1beta/auth_tokens", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": gemKey,
          },
          body: JSON.stringify({ uses: 1, expireTime, newSessionExpireTime }),
          signal: AbortSignal.timeout(8_000),
        }),
        fetchCatalog(),
      ]);

      const tokJson = (await tokRes.json()) as { name?: string; error?: { message?: string } };
      if (!tokRes.ok || !tokJson.name) {
        return new Response(
          JSON.stringify({ ok: false, error: tokJson.error?.message || `Auth token HTTP ${tokRes.status}` }),
          { status: 502, headers: { "Content-Type": "application/json; charset=utf-8" } }
        );
      }

      const catalogSummary = catalog
        .map((u) => {
          const t = u.out_of_state_tuition_usd ? `$${Math.round(u.out_of_state_tuition_usd / 1000)}k` : "N/D";
          const a = typeof u.acceptance_rate === "number" ? `${u.acceptance_rate}%` : "N/D";
          const p = u.is_partner_inuni ? " [InUni]" : "";
          return `${u.inst_name} (${u.state_abbr})${p} ${t} Aceit:${a}`;
        })
        .join(" | ");

      return new Response(
        JSON.stringify({
          ok: true,
          model: "models/gemini-4-live",
          wsUrl: `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=${encodeURIComponent(tokJson.name)}`,
          catalogCount: catalog.length,
          catalogSummary,
        }),
        { status: 200, headers: { "Content-Type": "application/json; charset=utf-8" } }
      );
    } catch (err) {
      return new Response(
        JSON.stringify({ ok: false, error: err instanceof Error ? err.message : "Erro ao iniciar voz ao vivo." }),
        { status: 500, headers: { "Content-Type": "application/json; charset=utf-8" } }
      );
    }
  }

  // 3. Live Canvas resolver called by Gemini 4 Live tool `update_canvas`
  if (body.action === "resolve_canvas") {
    if (isLimited(apiRateMap, clientIp, 30, 60_000)) {
      return new Response(JSON.stringify({ ok: false, error: "Rate limit" }), {
        status: 429,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }
    const catalog = await fetchCatalog();
    const universities = resolveCanvasSchools(catalog, body);
    return new Response(
      JSON.stringify({
        ok: true,
        universities,
        showComparison: universities.length >= 2,
        showWhatsappShare: universities.length > 0,
      }),
      { status: 200, headers: { "Content-Type": "application/json; charset=utf-8" } }
    );
  }

  return new Response(JSON.stringify({ ok: false, error: "Unsupported action" }), {
    status: 400,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
};
