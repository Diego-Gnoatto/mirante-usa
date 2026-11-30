import type { APIRoute } from "astro";
import { getDb } from "../../lib/db";
import { getUsdBrlRate } from "../../lib/currency";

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
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      },
    }
  );
};
