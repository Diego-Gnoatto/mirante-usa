import type { APIRoute } from "astro";
import type { InstitutionFull } from "../../lib/db";
import {
  parseDirectoryQuery,
  searchInstitutions,
  type NormalizedDirectoryParams,
} from "../../lib/search";

export interface SearchApiResponsePayload {
  hits?: unknown[];
  totalHits?: number;
  totalPages?: number;
  page?: number;
  limit?: number;
  facetDistribution?: Record<string, Record<string, number>>;
  engine?: string;
  appliedPage?: number;
  error?: string;
  [key: string]: unknown;
}

export type SearchFn = (
  params: NormalizedDirectoryParams
) => Promise<SearchApiResponsePayload>;

function sanitizeHit(hit: unknown): unknown {
  if (!hit || typeof hit !== "object") {
    return hit;
  }
  const record = hit as Record<string, unknown>;
  if (!("partner_affiliate_url" in record)) {
    return record;
  }
  const { partner_affiliate_url: _omitted, ...safeRecord } = record;
  return safeRecord as unknown as InstitutionFull;
}

/**
 * Pure request handler for `GET /api/search`, exported separately from Astro's
 * `GET` route so unit tests can inject a mock search function directly.
 */
export async function handleSearchRequest(
  request: Request,
  searchFn: SearchFn = (params) =>
    searchInstitutions(params) as unknown as Promise<SearchApiResponsePayload>
): Promise<Response> {
  const url = new URL(request.url);
  const params = parseDirectoryQuery(url.searchParams);

  try {
    const result = await searchFn(params);
    const sanitizedHits = Array.isArray(result.hits)
      ? result.hits.map(sanitizeHit)
      : [];

    const payload: SearchApiResponsePayload = {
      ...result,
      hits: sanitizedHits,
    };

    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`[api/search] Search request failed: ${message}`);

    return new Response(
      JSON.stringify({
        error: "Não foi possível consultar o catálogo de universidades no momento.",
        hits: [],
        totalHits: 0,
        totalPages: 1,
        page: params.page,
        limit: params.limit,
        facetDistribution: {},
      }),
      {
        status: 503,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
        },
      }
    );
  }
}

export const GET: APIRoute = async ({ request }) => {
  return handleSearchRequest(request);
};
