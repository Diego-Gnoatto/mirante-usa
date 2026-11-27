import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  usdToBrl,
  formatUsd,
  formatBrl,
  DEFAULT_USD_BRL_RATE,
  getUsdBrlRate,
} from "../src/lib/currency";
import { getDb } from "../src/lib/db";

describe("001_initial_schema.sql and currency helpers", () => {
  test("schema defines all spec tables, fixes, and ranking views", () => {
    const sql = readFileSync("supabase/migrations/001_initial_schema.sql", "utf-8");
    for (const token of [
      "CREATE TABLE IF NOT EXISTS institutions",
      "top_majors_pt TEXT[]",
      "unitid INTEGER NOT NULL REFERENCES institutions(unitid)",
      "intl_aid_estimates_usd JSONB",
      "CREATE TABLE IF NOT EXISTS institution_majors",
      "retention_grade VARCHAR(2) NOT NULL",
      "english_waiver_available BOOLEAN DEFAULT FALSE",
      "recommended_gpa_us NUMERIC(3,2)",
      "CREATE TABLE IF NOT EXISTS fx_rates",
      "utm_params JSONB",
      "CREATE OR REPLACE VIEW v_institutions_current",
      "CREATE OR REPLACE VIEW v_ranking_best_overall",
      "CREATE OR REPLACE VIEW v_ranking_most_affordable",
      "CREATE OR REPLACE VIEW v_ranking_florida",
      "CREATE OR REPLACE VIEW v_ranking_english_waiver",
    ]) {
      expect(sql).toContain(token);
    }
  });

  test("currency helpers convert and format USD and BRL deterministically", () => {
    expect(DEFAULT_USD_BRL_RATE).toBe(5.8);
    expect(usdToBrl(10000, 5.5)).toBe(55000);
    expect(formatUsd(42500)).toContain("42");
    expect(formatBrl(246500)).toContain("R$");
    expect(formatUsd(null)).toBe("Não informado");
    expect(formatBrl(null)).toBe("Não informado");
  });

  test("getUsdBrlRate falls back to DEFAULT_USD_BRL_RATE when db and api fail", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () => {
      throw new Error("network disabled in unit test");
    }) as unknown as typeof fetch;

    try {
      const result = await getUsdBrlRate();
      expect(result.rate).toBe(DEFAULT_USD_BRL_RATE);
      expect(result.source).toBe("fallback");
      expect(result.fetchedAt).toBeInstanceOf(Date);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  test("getDb throws clear error when DATABASE_URL is missing", () => {
    const prev = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    try {
      expect(() => getDb()).toThrow("DATABASE_URL");
    } finally {
      if (prev !== undefined) {
        process.env.DATABASE_URL = prev;
      }
    }
  });
});
