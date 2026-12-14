import type { APIRoute } from "astro";
import { getDb } from "../../lib/db";
import { getUsdBrlRate } from "../../lib/currency";

export const FX_CDN_CACHE_CONTROL = "public, s-maxage=900, stale-while-revalidate=86400";

export const GET: APIRoute = async ({ request }) => {
  const url = new URL(request.url);
  const forceRefresh = url.searchParams.get("refresh") === "1";

  let sql: ReturnType<typeof getDb> | undefined;
  try {
    sql = getDb();
  } catch {
    sql = undefined;
  }

  const fx = await getUsdBrlRate(sql, { forceRefresh });

  const headers: Record<string, string> = {
    "Content-Type": "application/json; charset=utf-8",
  };

  if (forceRefresh) {
    headers["Cache-Control"] = "private, no-store";
  } else {
    headers["Cache-Control"] = "public, max-age=300, stale-while-revalidate=86400";
    headers["CDN-Cache-Control"] = FX_CDN_CACHE_CONTROL;
  }

  return new Response(
    JSON.stringify({
      pair: "USD_BRL",
      rate: fx.rate,
      fetchedAt: fx.fetchedAt.toISOString(),
      source: fx.source,
      provider: fx.provider ?? fx.source,
    }),
    {
      status: 200,
      headers,
    }
  );
};
