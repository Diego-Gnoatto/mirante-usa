import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { CURATED_MVP_UNITIDS } from "../scripts/curated-unitids";
import {
  normalizeIpedsBundle,
  slugifyInstitution,
  mapCipToPortuguese,
} from "../scripts/ipeds-client";

describe("IPEDS ingestion normalization", () => {
  test("curated MVP batch contains 51 unique valid UNITIDs", () => {
    expect(CURATED_MVP_UNITIDS.length).toBe(51);
    expect(new Set(CURATED_MVP_UNITIDS).size).toBe(51);
    expect(CURATED_MVP_UNITIDS).toContain(200800);
    for (const unitid of CURATED_MVP_UNITIDS) {
      expect(Number.isInteger(unitid)).toBe(true);
      expect(unitid).toBeGreaterThan(100000);
    }
  });

  test("slugifyInstitution produces clean URL-safe lowercase slug with collision fallback", () => {
    expect(slugifyInstitution("University of Florida", 134130)).toBe(
      "university-of-florida"
    );
    expect(slugifyInstitution("St. John's University - New York", 195809)).toBe(
      "st-johns-university-new-york"
    );

    const used = new Set<string>(["university-of-florida"]);
    expect(slugifyInstitution("University of Florida", 999999, used)).toBe(
      "university-of-florida-999999"
    );
  });

  test("normalizeIpedsBundle computes acceptance rate, SAT total, and intl net-price estimates safely when partial fields are null", () => {
    const normalized = normalizeIpedsBundle({
      unitid: 134130,
      directory: {
        inst_name: "University of Florida",
        city: "Gainesville",
        state_abbr: "FL",
        inst_control: 1,
        url_school: "https://www.ufl.edu",
        latitude: 29.64,
        longitude: -82.35,
      },
      tuition: { tuition_fees_ft: 28658, room_board: 11500, books_supplies: 840 },
      admissions: {
        number_applied: 66000,
        number_admitted: 15840,
        sat_crit_read_75: 720,
        sat_math_75: 750,
        act_composite_75: 33,
      },
      retention: { retention_rate: 97, full_time_enrollment: 34000 },
      financeGrantRatio: 0.2,
      completions: [{ cipcode: 110701, award_level: 5, awards: 650 }],
    });

    expect(normalized.metrics.acceptance_rate).toBe(24);
    expect(normalized.metrics.sat_75th_total).toBe(1470);
    expect(normalized.metrics.intl_aid_estimates_usd.no_aid).toBe(40998);
    expect(normalized.metrics.intl_aid_estimates_usd.avg_grant).toBeLessThan(40998);
    expect(normalized.metrics.intl_aid_estimates_usd.merit_scholarship).toBeLessThanOrEqual(
      normalized.metrics.intl_aid_estimates_usd.avg_grant!
    );
    expect(normalized.topMajorsPt.length).toBe(1);
    expect(mapCipToPortuguese(110701)).toBe("Ciência da Computação");
  });

  test("normalizeIpedsBundle handles null/missing fields and defaults major award_level to 5", () => {
    const normalized = normalizeIpedsBundle({
      unitid: 110635,
      directory: {
        inst_name: "University of California-Berkeley",
        city: "Berkeley",
        state_abbr: "CA",
        inst_control: 1,
        url_school: "www.berkeley.edu",
        latitude: null,
        longitude: null,
      },
      tuition: null,
      admissions: {
        number_applied: 0,
        number_admitted: 0,
        sat_crit_read_75: null,
        sat_math_75: null,
        act_composite_75: null,
      },
      retention: null,
      financeGrantRatio: null,
      completions: [
        { cipcode: 520201, award_level: null, awards: 400 },
        { cipcode: 149999, award_level: 5, awards: 250 },
      ],
    });

    expect(normalized.institution.website_url).toBe("https://www.berkeley.edu");
    expect(normalized.metrics.acceptance_rate).toBeNull();
    expect(normalized.metrics.sat_75th_total).toBeNull();
    expect(normalized.metrics.out_of_state_tuition_usd).toBeNull();
    expect(normalized.metrics.intl_aid_estimates_usd.no_aid).toBeNull();
    expect(normalized.metrics.intl_aid_estimates_usd.avg_grant).toBeNull();
    expect(normalized.majors[0].award_level).toBe(5);
    expect(normalized.majors[0].major_name_pt).toBe("Administração de Empresas");
    expect(normalized.majors[1].major_name_pt).toBe("Engenharia");
  });

  test("sync-ipeds passes explicit PostgreSQL text OID 25 for top_majors_pt array serialization", () => {
    const syncSource = readFileSync("scripts/sync-ipeds.ts", "utf-8");
    expect(syncSource).toContain("tx.array(inst.top_majors_pt, 25)");
  });
});
