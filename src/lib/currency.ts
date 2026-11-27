import type postgres from "postgres";

export const DEFAULT_USD_BRL_RATE = 5.80;

const FX_PAIR = "USD_BRL";
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const AWESOME_API_URL = "https://economia.awesomeapi.com.br/json/last/USD-BRL";
const FETCH_TIMEOUT_MS = 3000;

export interface UsdBrlRateResult {
  rate: number;
  fetchedAt: Date;
  source: "db" | "api" | "fallback";
}

interface FxRateRow {
  pair: string;
  rate: number | string;
  fetched_at: Date | string;
}

export async function getUsdBrlRate(sql?: postgres.Sql): Promise<UsdBrlRateResult> {
  if (sql) {
    try {
      const rows = await sql<FxRateRow[]>`
        SELECT pair, rate, fetched_at
        FROM fx_rates
        WHERE pair = ${FX_PAIR}
        LIMIT 1
      `;
      const row = rows[0];
      if (row) {
        const fetchedAt = row.fetched_at instanceof Date ? row.fetched_at : new Date(row.fetched_at);
        const rate = Number(row.rate);
        if (
          Number.isFinite(rate) &&
          rate > 0 &&
          !Number.isNaN(fetchedAt.getTime()) &&
          Date.now() - fetchedAt.getTime() < CACHE_TTL_MS
        ) {
          return { rate, fetchedAt, source: "db" };
        }
      }
    } catch {
      // Ignore DB lookup errors and try live FX API or fallback rate.
    }
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(AWESOME_API_URL, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (response.ok) {
      const payload = (await response.json()) as {
        USDBRL?: { bid?: string | number };
      };
      const rate = Number(payload?.USDBRL?.bid);
      if (Number.isFinite(rate) && rate > 0) {
        const fetchedAt = new Date();
        if (sql) {
          try {
            await sql`
              INSERT INTO fx_rates (pair, rate, fetched_at)
              VALUES (${FX_PAIR}, ${rate}, ${fetchedAt})
              ON CONFLICT (pair) DO UPDATE
              SET rate = EXCLUDED.rate,
                  fetched_at = EXCLUDED.fetched_at
            `;
          } catch {
            // Non-fatal: return fresh API rate even if cache write fails.
          }
        }
        return { rate, fetchedAt, source: "api" };
      }
    }
  } catch {
    // Graceful fallback when external FX API is unreachable or times out.
  } finally {
    clearTimeout(timeout);
  }

  return {
    rate: DEFAULT_USD_BRL_RATE,
    fetchedAt: new Date(),
    source: "fallback",
  };
}

export function usdToBrl(usd: number, rate: number): number {
  return Math.round(usd * rate * 100) / 100;
}

export function formatUsd(amount: number | null): string {
  if (amount === null || !Number.isFinite(amount)) {
    return "Não informado";
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatBrl(amount: number | null): string {
  if (amount === null || !Number.isFinite(amount)) {
    return "Não informado";
  }
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  }).format(amount);
}
