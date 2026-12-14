import type postgres from "postgres";

export const DEFAULT_USD_BRL_RATE = 5.80;

const FX_PAIR = "USD_BRL";
const CACHE_TTL_MS = 15 * 60 * 1000;
const OPEN_ER_URL = "https://open.er-api.com/v6/latest/USD";
const FRANKFURTER_URL = "https://api.frankfurter.app/latest?from=USD&to=BRL";
const AWESOME_API_URL = "https://economia.awesomeapi.com.br/json/last/USD-BRL";
const FETCH_TIMEOUT_MS = 1500;

export type FxProvider = "open-er-api" | "frankfurter" | "awesomeapi" | "db" | "fallback";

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

interface MemoryFxEntry {
  rate: number;
  fetchedAt: Date;
  source: "db" | "api";
  provider: FxProvider;
}

let memoryFxCache: MemoryFxEntry | null = null;
let inflightRefresh: Promise<UsdBrlRateResult | null> | null = null;

export function resetFxMemoryCache(): void {
  memoryFxCache = null;
  inflightRefresh = null;
}

export function primeFxMemoryCache(entry: {
  rate: number;
  fetchedAt: Date;
  source?: "db" | "api";
  provider?: FxProvider;
}): void {
  memoryFxCache = {
    rate: entry.rate,
    fetchedAt: entry.fetchedAt,
    source: entry.source ?? "db",
    provider: entry.provider ?? "db",
  };
}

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
  // 1. open.er-api.com (fast global CDN JSON)
  const openErPayload = (await fetchJsonWithTimeout(OPEN_ER_URL)) as {
    rates?: { BRL?: string | number };
  } | null;
  const openErRate = Number(openErPayload?.rates?.BRL);
  if (Number.isFinite(openErRate) && openErRate > 0) {
    return { rate: Math.round(openErRate * 10000) / 10000, provider: "open-er-api" };
  }

  // 2. frankfurter.app (fast ECB daily reference)
  const frankPayload = (await fetchJsonWithTimeout(FRANKFURTER_URL)) as {
    rates?: { BRL?: string | number };
  } | null;
  const frankRate = Number(frankPayload?.rates?.BRL);
  if (Number.isFinite(frankRate) && frankRate > 0) {
    return { rate: Math.round(frankRate * 10000) / 10000, provider: "frankfurter" };
  }

  // 3. awesomeapi (last-resort fallback)
  const awesomePayload = (await fetchJsonWithTimeout(AWESOME_API_URL)) as {
    USDBRL?: { bid?: string | number };
  } | null;
  const awesomeRate = Number(awesomePayload?.USDBRL?.bid);
  if (Number.isFinite(awesomeRate) && awesomeRate > 0) {
    return { rate: Math.round(awesomeRate * 10000) / 10000, provider: "awesomeapi" };
  }

  return null;
}

async function refreshAndPersistFxRate(sql?: postgres.Sql): Promise<UsdBrlRateResult | null> {
  if (inflightRefresh) {
    return inflightRefresh;
  }

  inflightRefresh = (async () => {
    try {
      const live = await fetchLiveUsdBrlRate();
      if (!live) return null;
      const fetchedAt = new Date();
      memoryFxCache = {
        rate: live.rate,
        fetchedAt,
        source: "api",
        provider: live.provider,
      };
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
          // Non-fatal: keep memory cache fresh even if DB write fails.
        }
      }
      return {
        rate: live.rate,
        fetchedAt,
        source: "api" as const,
        provider: live.provider,
      };
    } finally {
      inflightRefresh = null;
    }
  })();

  return inflightRefresh;
}

function triggerBackgroundRefresh(sql?: postgres.Sql): void {
  void refreshAndPersistFxRate(sql).catch(() => {
    // Background SWR errors are swallowed safely.
  });
}

export async function getUsdBrlRate(
  sql?: postgres.Sql,
  options: GetUsdBrlOptions = {}
): Promise<UsdBrlRateResult> {
  const forceRefresh = Boolean(options.forceRefresh);
  const nowMs = Date.now();

  // 1. Check in-process memory cache first regardless of whether `sql` was passed!
  if (!forceRefresh && memoryFxCache) {
    const isFresh = nowMs - memoryFxCache.fetchedAt.getTime() < CACHE_TTL_MS;
    if (isFresh) {
      return {
        rate: memoryFxCache.rate,
        fetchedAt: memoryFxCache.fetchedAt,
        source: memoryFxCache.source,
        provider: memoryFxCache.provider,
      };
    }
    // Stale memory entry exists: return immediately without blocking SSR and refresh asynchronously.
    triggerBackgroundRefresh(sql);
    return {
      rate: memoryFxCache.rate,
      fetchedAt: memoryFxCache.fetchedAt,
      source: memoryFxCache.source,
      provider: memoryFxCache.provider,
    };
  }

  // 2. Check PostgreSQL `fx_rates` table when `sql` is available.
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
        if (Number.isFinite(rate) && rate > 0 && !Number.isNaN(fetchedAt.getTime())) {
          memoryFxCache = { rate, fetchedAt, source: "db", provider: "db" };
          if (nowMs - fetchedAt.getTime() >= CACHE_TTL_MS) {
            // Stale DB row: never block SSR on external HTTP! Refresh in background.
            triggerBackgroundRefresh(sql);
          }
          return { rate, fetchedAt, source: "db", provider: "db" };
        }
      }
    } catch {
      // Ignore DB lookup errors and fall through to live FX API or fallback rate.
    }
  }

  // 3. Cold start (or explicit forceRefresh): fetch live rate once.
  const refreshed = await refreshAndPersistFxRate(sql);
  if (refreshed) {
    return refreshed;
  }

  if (memoryFxCache) {
    return {
      rate: memoryFxCache.rate,
      fetchedAt: memoryFxCache.fetchedAt,
      source: memoryFxCache.source,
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
