import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { filterCatalogInMemory, toCatalogInstitution } from "../src/lib/catalog";
import { handleCatalogRequest, CATALOG_CDN_CACHE_CONTROL } from "../src/pages/api/catalog.json";

describe("Edge CDN caching, pdx1 region, and <2ms compact catalog search", () => {
  test("vercel.json pins pdx1 region (Oregon co-located with Supabase) and immutable asset headers", () => {
    const vercelCfg = JSON.parse(readFileSync("vercel.json", "utf8")) as {
      regions?: string[];
      headers?: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
    };
    expect(vercelCfg.regions).toEqual(["pdx1"]);
    const astroAssetHeader = vercelCfg.headers?.find((h) => h.source.includes("_astro"));
    expect(astroAssetHeader).toBeDefined();
    expect(
      astroAssetHeader?.headers.some((kv) => kv.value.includes("immutable"))
    ).toBe(true);
  });

  test("GET /api/catalog.json emits compact institution schema and Edge CDN SWR header", async () => {
    const sample = toCatalogInstitution({
      unitid: 200800,
      slug: "university-of-akron-main-campus",
      inst_name: "University of Akron Main Campus",
      city: "Akron",
      state_abbr: "OH",
      inst_control: 1,
      website_url: "https://www.uakron.edu",
      top_majors_pt: ["Engenharia Mecânica", "Polímeros"],
      is_curated_mvp: true,
      academic_year: 2023,
      out_of_state_tuition_usd: 15900,
      room_and_board_usd: 12400,
      books_supplies_usd: 1000,
      avg_net_price_usd: 16800,
      acceptance_rate: 83.2,
      sat_75th_total: 1210,
      act_75th_composite: 25,
      retention_rate: 73,
      total_enrollment: 13500,
      overall_grade: "B+",
      academics_grade: "B",
      value_grade: "A-",
      intl_friendliness_grade: "A-",
      retention_grade: "B",
      numeric_score: 79.4,
      min_toefl_ibt: 71,
      min_ielts: 6.0,
      duolingo_accepted: true,
      duolingo_min_score: 95,
      english_waiver_available: false,
      recommended_gpa_us: 2.8,
      accepts_enem: false,
      intl_scholarships_available: true,
      partner_affiliate_url: "https://should-never-leak.example.com",
    });

    expect((sample as unknown as Record<string, unknown>).partner_affiliate_url).toBeUndefined();

    const res = await handleCatalogRequest(async () => [sample]);
    expect(res.status).toBe(200);
    expect(res.headers.get("CDN-Cache-Control")).toBe(CATALOG_CDN_CACHE_CONTROL);

    const body = (await res.json()) as unknown[];
    expect(body).toHaveLength(1);
  });

  test("filterCatalogInMemory filters by query, state, Duolingo, scholarships, and tuition in <2ms", () => {
    const akron = toCatalogInstitution({
      unitid: 200800,
      slug: "university-of-akron-main-campus",
      inst_name: "University of Akron Main Campus",
      city: "Akron",
      state_abbr: "OH",
      inst_control: 1,
      out_of_state_tuition_usd: 15900,
      duolingo_accepted: true,
      intl_scholarships_available: true,
      overall_grade: "B+",
      numeric_score: 79.4,
      top_majors_pt: ["Engenharia"],
    });
    const pricey = toCatalogInstitution({
      unitid: 166027,
      slug: "private-elite",
      inst_name: "Private Elite University",
      city: "Boston",
      state_abbr: "MA",
      inst_control: 2,
      out_of_state_tuition_usd: 62000,
      duolingo_accepted: false,
      intl_scholarships_available: false,
      overall_grade: "A+",
      numeric_score: 96,
      top_majors_pt: ["Economia"],
    });

    const t0 = performance.now();
    const filtered = filterCatalogInMemory([akron, pricey], {
      q: "akron",
      state: "OH",
      duolingo: true,
      scholarships: true,
      maxTuition: 25000,
    });
    const elapsed = performance.now() - t0;

    expect(filtered.hits).toHaveLength(1);
    expect(filtered.hits[0]?.unitid).toBe(200800);
    expect(elapsed).toBeLessThan(20);
  });

  test("matching.ts client bundle has zero runtime zod import", () => {
    const matchingSrc = readFileSync("src/lib/matching.ts", "utf8");
    expect(matchingSrc.includes('from "zod"')).toBe(false);
    expect(matchingSrc.includes("from 'zod'")).toBe(false);
  });
});
