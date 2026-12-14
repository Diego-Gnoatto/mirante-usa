/**
 * OpenAlex Institutions API client for fetching verified US university
 * scholarly output, citation volume, and h-index telemetry.
 */

export interface OpenAlexInstitutionMetrics {
  openalex_id: string;
  display_name: string;
  works_count: number;
  cited_by_count: number;
  h_index: number | null;
}

interface RawOpenAlexInstitution {
  id?: string;
  display_name?: string;
  homepage_url?: string | null;
  works_count?: number;
  cited_by_count?: number;
  summary_stats?: {
    h_index?: number | null;
  } | null;
  ror?: string | null;
  country_code?: string | null;
}

function normalizeHost(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  try {
    const withScheme = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    return new URL(withScheme).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}

function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\s*-?\s*main campus$/i, "")
    .replace(/\s*-?\s*campus immersion$/i, "")
    .replace(/\s*-?\s*seattle campus$/i, "")
    .replace(/\s*-?\s*college station$/i, "")
    .replace(/\s*-?\s*new york$/i, "")
    .replace(/^the\s+/i, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function cleanSearchName(instName: string): string {
  return instName
    .replace(/\s*-?\s*Main Campus$/i, "")
    .replace(/\s*-?\s*Campus Immersion$/i, "")
    .replace(/\s*-?\s*Seattle Campus$/i, "")
    .replace(/\s*-?\s*College Station$/i, "")
    .replace(/\s*-?\s*New York$/i, "")
    .replace(/^The /i, "")
    .replace(/-/g, " ")
    .trim();
}

function domainsCompatible(expectedHost: string | null, candidateHost: string | null): boolean {
  if (!expectedHost || !candidateHost) return false;
  if (expectedHost === candidateHost) return true;
  return (
    expectedHost.endsWith(`.${candidateHost}`) ||
    candidateHost.endsWith(`.${expectedHost}`)
  );
}

/**
 * Fetches verified OpenAlex research metrics for a US institution, matching
 * first by institutional domain and second by exact normalized name so
 * similarly named universities (e.g. University of Miami vs Miami University) never collide.
 */
export async function fetchOpenAlexInstitution(
  instName: string,
  websiteUrl: string | null
): Promise<OpenAlexInstitutionMetrics | null> {
  const expectedHost = normalizeHost(websiteUrl);
  const expectedNorm = normalizeName(instName);
  const queryTerm = cleanSearchName(instName);

  const url = `https://api.openalex.org/institutions?filter=country_code:US&search=${encodeURIComponent(
    queryTerm
  )}&per-page=5&mailto=research@miranteusa.com.br`;

  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) {
    throw new Error(`OpenAlex HTTP ${res.status} for ${instName}`);
  }

  const json = (await res.json()) as { results?: RawOpenAlexInstitution[] };
  const candidates = Array.isArray(json.results) ? json.results : [];
  if (candidates.length === 0) return null;

  const domainMatch = candidates.find((c) =>
    domainsCompatible(expectedHost, normalizeHost(c.homepage_url))
  );
  const exactNameMatch = candidates.find(
    (c) => c.display_name && normalizeName(c.display_name) === expectedNorm
  );
  const picked = domainMatch ?? exactNameMatch ?? null;

  if (!picked || !picked.id) {
    return null;
  }

  const shortId = picked.id.replace("https://openalex.org/", "");
  const hIndex = picked.summary_stats?.h_index;

  return {
    openalex_id: shortId,
    display_name: picked.display_name ?? instName,
    works_count: Math.max(0, Math.round(Number(picked.works_count ?? 0))),
    cited_by_count: Math.max(0, Math.round(Number(picked.cited_by_count ?? 0))),
    h_index:
      typeof hIndex === "number" && Number.isFinite(hIndex) ? Math.round(hIndex) : null,
  };
}
