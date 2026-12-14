import type { Env, UniversityCardData } from "../types";

export interface RagInstitutionSnippet {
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
  min_toefl_ibt: number | null;
  intl_scholarships_available: boolean;
  recommended_gpa_us: number | null;
}

const FALLBACK_CATALOG_SNIPPETS: RagInstitutionSnippet[] = [
  {
    unitid: 200800,
    slug: "university-of-akron-main-campus",
    inst_name: "University of Akron Main Campus",
    city: "Akron",
    state_abbr: "OH",
    out_of_state_tuition_usd: 15900,
    room_and_board_usd: 12400,
    acceptance_rate: 83.2,
    duolingo_accepted: true,
    duolingo_min_score: 95,
    min_toefl_ibt: 71,
    intl_scholarships_available: true,
    recommended_gpa_us: 2.8,
  },
  {
    unitid: 137351,
    slug: "university-of-south-florida",
    inst_name: "University of South Florida",
    city: "Tampa",
    state_abbr: "FL",
    out_of_state_tuition_usd: 17324,
    room_and_board_usd: 13200,
    acceptance_rate: 44.0,
    duolingo_accepted: true,
    duolingo_min_score: 110,
    min_toefl_ibt: 79,
    intl_scholarships_available: true,
    recommended_gpa_us: 3.4,
  },
  {
    unitid: 134130,
    slug: "university-of-florida",
    inst_name: "University of Florida",
    city: "Gainesville",
    state_abbr: "FL",
    out_of_state_tuition_usd: 28658,
    room_and_board_usd: 11540,
    acceptance_rate: 24.0,
    duolingo_accepted: false,
    duolingo_min_score: null,
    min_toefl_ibt: 80,
    intl_scholarships_available: true,
    recommended_gpa_us: 3.8,
  },
  {
    unitid: 104151,
    slug: "arizona-state-university-campus-immersion",
    inst_name: "Arizona State University",
    city: "Tempe",
    state_abbr: "AZ",
    out_of_state_tuition_usd: 35430,
    room_and_board_usd: 16200,
    acceptance_rate: 90.2,
    duolingo_accepted: true,
    duolingo_min_score: 100,
    min_toefl_ibt: 61,
    intl_scholarships_available: true,
    recommended_gpa_us: 3.0,
  },
  {
    unitid: 228778,
    slug: "the-university-of-texas-at-austin",
    inst_name: "The University of Texas at Austin",
    city: "Austin",
    state_abbr: "TX",
    out_of_state_tuition_usd: 42778,
    room_and_board_usd: 14136,
    acceptance_rate: 29.1,
    duolingo_accepted: false,
    duolingo_min_score: null,
    min_toefl_ibt: 79,
    intl_scholarships_available: true,
    recommended_gpa_us: 3.7,
  },
  {
    unitid: 228723,
    slug: "texas-a-m-university-college-station",
    inst_name: "Texas A&M University",
    city: "College Station",
    state_abbr: "TX",
    out_of_state_tuition_usd: 40607,
    room_and_board_usd: 13154,
    acceptance_rate: 63.2,
    duolingo_accepted: true,
    duolingo_min_score: 105,
    min_toefl_ibt: 80,
    intl_scholarships_available: true,
    recommended_gpa_us: 3.4,
  },
  {
    unitid: 225511,
    slug: "university-of-houston",
    inst_name: "University of Houston",
    city: "Houston",
    state_abbr: "TX",
    out_of_state_tuition_usd: 22248,
    room_and_board_usd: 11800,
    acceptance_rate: 70.1,
    duolingo_accepted: true,
    duolingo_min_score: 105,
    min_toefl_ibt: 79,
    intl_scholarships_available: true,
    recommended_gpa_us: 3.1,
  },
];

const STATE_ALIASES: Record<string, string> = {
  texas: "tx",
  florida: "fl",
  california: "ca",
  "nova york": "ny",
  "new york": "ny",
  ohio: "oh",
  massachusetts: "ma",
  arizona: "az",
  illinois: "il",
  georgia: "ga",
  pensilvania: "pa",
  pennsylvania: "pa",
  washington: "wa",
  "carolina do norte": "nc",
  "north carolina": "nc",
};

let cachedCatalog: { items: RagInstitutionSnippet[]; fetchedAt: number } | null = null;

async function fetchCatalogFromEdge(env: Env): Promise<RagInstitutionSnippet[]> {
  const now = Date.now();
  if (cachedCatalog && now - cachedCatalog.fetchedAt < 300_000) {
    return cachedCatalog.items;
  }

  const catalogUrl =
    env.PUBLIC_MIRANTE_CATALOG_URL?.trim() ||
    "https://miranteusa.com.br/api/catalog.json";

  try {
    const res = await fetch(catalogUrl, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(4500),
    });
    if (res.ok) {
      const data = (await res.json()) as RagInstitutionSnippet[];
      if (Array.isArray(data) && data.length > 0) {
        cachedCatalog = { items: data, fetchedAt: now };
        return data;
      }
    }
  } catch {
    // Fall back silently to curated offline baseline so demo works everywhere.
  }

  return FALLBACK_CATALOG_SNIPPETS;
}

function normalizeText(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export interface GroundedRagResult {
  contextText: string;
  cards: UniversityCardData[];
}

export async function retrieveGroundedMatches(
  query: string,
  env: Env,
  limit = 3
): Promise<GroundedRagResult> {
  const catalog = await fetchCatalogFromEdge(env);
  const normQuery = normalizeText(query);
  const tokens = normQuery
    .split(/\s+/)
    .filter((t) => t.length >= 3);

  const requestedState = Object.entries(STATE_ALIASES).find(([name]) =>
    normQuery.includes(name)
  )?.[1];

  const scored = catalog.map((inst) => {
    const hay = normalizeText(
      `${inst.inst_name} ${inst.city} ${inst.state_abbr} ${inst.slug}`
    );
    let score = 0;
    if (requestedState) {
      if (inst.state_abbr.toLowerCase() === requestedState) {
        score += 50;
      } else {
        score -= 20;
      }
    }
    for (const tok of tokens) {
      if (hay.includes(tok)) score += 10;
    }
    if (normQuery.includes("bolsa") || normQuery.includes("scholarship")) {
      if (inst.intl_scholarships_available) score += 3;
    }
    if (normQuery.includes("barat") || normQuery.includes("acessiv") || normQuery.includes("akron")) {
      if ((inst.out_of_state_tuition_usd ?? 99999) <= 22000) score += 4;
    }
    if (normQuery.includes("duolingo")) {
      if (inst.duolingo_accepted) score += 4;
    }
    if (!requestedState && inst.unitid === 200800) score += 1;
    return { inst, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const matching = requestedState
    ? scored.filter((s) => s.score > 0).slice(0, limit)
    : scored.slice(0, limit);
  const selected = matching.map((s) => s.inst);

  const cards: UniversityCardData[] = selected.map((u) => ({
    unitid: u.unitid,
    slug: u.slug,
    inst_name: u.inst_name,
    city: u.city,
    state_abbr: u.state_abbr,
    image_url: `https://miranteusa.com.br/images/universities/${u.slug}.jpg`,
    profile_url: `https://miranteusa.com.br/universidade/${u.slug}`,
    tuition_usd: u.out_of_state_tuition_usd ?? null,
    acceptance_rate: u.acceptance_rate ?? null,
    duolingo_accepted: Boolean(u.duolingo_accepted),
    intl_scholarships_available: Boolean(u.intl_scholarships_available),
  }));

  const lines = selected.map((u) => {
    const tuition = u.out_of_state_tuition_usd
      ? `US$ ${u.out_of_state_tuition_usd.toLocaleString("en-US")}/ano`
      : "N/D";
    const room = u.room_and_board_usd
      ? `US$ ${u.room_and_board_usd.toLocaleString("en-US")}/ano`
      : "N/D";
    const acc =
      typeof u.acceptance_rate === "number" ? `${u.acceptance_rate}%` : "N/D";
    const eng = u.duolingo_accepted
      ? `Duolingo (${u.duolingo_min_score ?? "aceito"}) / TOEFL ${u.min_toefl_ibt ?? "N/D"}`
      : `TOEFL ${u.min_toefl_ibt ?? "N/D"}`;
    const sch = u.intl_scholarships_available ? "Sim" : "Limitadas";
    return `- ${u.inst_name} (${u.city}, ${u.state_abbr}) | Anuidade F-1: ${tuition} | Moradia/Alim.: ${room} | Aceitação: ${acc} | Inglês: ${eng} | Bolsas Intl: ${sch} | Link: https://miranteusa.com.br/universidade/${u.slug}`;
  });

  return { contextText: lines.join("\n"), cards };
}

export async function getFullCatalogIndexText(env: Env): Promise<{
  catalog: RagInstitutionSnippet[];
  indexText: string;
}> {
  const catalog = await fetchCatalogFromEdge(env);
  const indexText = catalog
    .map((u) => {
      const tuition = u.out_of_state_tuition_usd
        ? `$${Math.round(u.out_of_state_tuition_usd / 1000)}k`
        : "N/D";
      const acc = typeof u.acceptance_rate === "number" ? `${u.acceptance_rate}%` : "N/D";
      const duo = u.duolingo_accepted ? "Duo:Sim" : "Duo:Não";
      return `[${u.unitid}] ${u.inst_name} (${u.city}, ${u.state_abbr}) | Tuit:${tuition} | Aceit:${acc} | ${duo}`;
    })
    .join("\n");
  return { catalog, indexText };
}

export function extractCardsMentionedInReply(
  reply: string,
  catalog: RagInstitutionSnippet[],
  limit = 3
): UniversityCardData[] {
  const normReply = normalizeText(reply);
  const matched = catalog.filter((u) => {
    const normName = normalizeText(u.inst_name);
    const shortName = normName.replace(/\b(main campus|at |the |university of )\b/g, "").trim();
    return normReply.includes(normName) || (shortName.length >= 6 && normReply.includes(shortName));
  });

  return matched.slice(0, limit).map((u) => ({
    unitid: u.unitid,
    slug: u.slug,
    inst_name: u.inst_name,
    city: u.city,
    state_abbr: u.state_abbr,
    image_url: `https://miranteusa.com.br/images/universities/${u.slug}.jpg`,
    profile_url: `https://miranteusa.com.br/universidade/${u.slug}`,
    tuition_usd: u.out_of_state_tuition_usd ?? null,
    acceptance_rate: u.acceptance_rate ?? null,
    duolingo_accepted: Boolean(u.duolingo_accepted),
    intl_scholarships_available: Boolean(u.intl_scholarships_available),
  }));
}

export async function retrieveGroundedContext(
  query: string,
  env: Env,
  limit = 4
): Promise<string> {
  const res = await retrieveGroundedMatches(query, env, limit);
  return res.contextText;
}
