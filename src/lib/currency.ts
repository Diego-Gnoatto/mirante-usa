import type postgres from "postgres";

export const DEFAULT_USD_BRL_RATE = 5.80;

const FX_PAIR = "USD_BRL";
const CACHE_TTL_MS = 15 * 60 * 1000;
const AWESOME_API_URL = "https://economia.awesomeapi.com.br/json/last/USD-BRL";
const FRANKFURTER_URL = "https://api.frankfurter.app/latest?from=USD&to=BRL";
const OPEN_ER_URL = "https://open.er-api.com/v6/latest/USD";
const FETCH_TIMEOUT_MS = 2800;

export type FxProvider = "awesomeapi" | "frankfurter" | "open-er-api" | "db" | "fallback";

export interface UsdBrlRateResult {
  rate: number;
  fetchedAt: Date;
  source: "db" | "api" | "fallback";
  provider?: FxProvider;
}

export interface GetUsdBrlOptions {
  forceRefresh?: boolean;
}

interface FxRateRow {
  pair: string;
  rate: number | string;
  fetched_at: Date | string;
}

let memoryFxCache: { rate: number; fetchedAt: Date; provider: FxProvider } | null = null;

async function fetchJsonWithTimeout(url: string): Promise<unknown> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchLiveUsdBrlRate(): Promise<{ rate: number; provider: FxProvider } | null> {
  const awesomePayload = (await fetchJsonWithTimeout(AWESOME_API_URL)) as {
    USDBRL?: { bid?: string | number };
  } | null;
  const awesomeRate = Number(awesomePayload?.USDBRL?.bid);
  if (Number.isFinite(awesomeRate) && awesomeRate > 0) {
    return { rate: Math.round(awesomeRate * 10000) / 10000, provider: "awesomeapi" };
  }

  const frankPayload = (await fetchJsonWithTimeout(FRANKFURTER_URL)) as {
    rates?: { BRL?: string | number };
  } | null;
  const frankRate = Number(frankPayload?.rates?.BRL);
  if (Number.isFinite(frankRate) && frankRate > 0) {
    return { rate: Math.round(frankRate * 10000) / 10000, provider: "frankfurter" };
  }

  const openErPayload = (await fetchJsonWithTimeout(OPEN_ER_URL)) as {
    rates?: { BRL?: string | number };
  } | null;
  const openErRate = Number(openErPayload?.rates?.BRL);
  if (Number.isFinite(openErRate) && openErRate > 0) {
    return { rate: Math.round(openErRate * 10000) / 10000, provider: "open-er-api" };
  }

  return null;
}

export async function getUsdBrlRate(
  sql?: postgres.Sql,
  options: GetUsdBrlOptions = {}
): Promise<UsdBrlRateResult> {
  const forceRefresh = Boolean(options.forceRefresh);

  if (!forceRefresh && sql) {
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
          memoryFxCache = { rate, fetchedAt, provider: "db" };
          return { rate, fetchedAt, source: "db", provider: "db" };
        }
      }
    } catch {
      // Ignore DB lookup errors and try live FX API or fallback rate.
    }
  }

  if (
    !forceRefresh &&
    !sql &&
    memoryFxCache &&
    Date.now() - memoryFxCache.fetchedAt.getTime() < CACHE_TTL_MS
  ) {
    return {
      rate: memoryFxCache.rate,
      fetchedAt: memoryFxCache.fetchedAt,
      source: "api",
      provider: memoryFxCache.provider,
    };
  }

  const live = await fetchLiveUsdBrlRate();
  if (live) {
    const fetchedAt = new Date();
    memoryFxCache = { rate: live.rate, fetchedAt, provider: live.provider };
    if (sql) {
      try {
        await sql`
          INSERT INTO fx_rates (pair, rate, fetched_at)
          VALUES (${FX_PAIR}, ${live.rate}, ${fetchedAt})
          ON CONFLICT (pair) DO UPDATE
          SET rate = EXCLUDED.rate,
              fetched_at = EXCLUDED.fetched_at
        `;
      } catch {
        // Non-fatal: return fresh API rate even if cache write fails.
      }
    }
    return { rate: live.rate, fetchedAt, source: "api", provider: live.provider };
  }

  if (memoryFxCache) {
    return {
      rate: memoryFxCache.rate,
      fetchedAt: memoryFxCache.fetchedAt,
      source: "api",
      provider: memoryFxCache.provider,
    };
  }

  return {
    rate: DEFAULT_USD_BRL_RATE,
    fetchedAt: new Date(),
    source: "fallback",
    provider: "fallback",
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
