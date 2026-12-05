import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  isStemOptCip,
  mapCampusSetting,
  mapCarnegieTier,
} from "../scripts/stem-cip";
import { buildIcsCalendarData } from "../src/lib/institution-profile";
import { parseDirectoryQuery } from "../src/lib/search";

describe("v2 enrichment helpers, DHS STEM OPT, and ICS calendar", () => {
  test("classifies official DHS STEM OPT CIP codes accurately", () => {
    expect(isStemOptCip(110701)).toBe(true); // Computer Science
    expect(isStemOptCip(141901)).toBe(true); // Mechanical Engineering
    expect(isStemOptCip(307101)).toBe(true); // Data Analytics
    expect(isStemOptCip(521301)).toBe(true); // Management Science / Business Analytics
    expect(isStemOptCip(450603)).toBe(true); // Econometrics & Quantitative Economics
    expect(isStemOptCip(520201)).toBe(false); // General Business Admin
    expect(isStemOptCip(450601)).toBe(false); // General Economics
    expect(isStemOptCip(420101)).toBe(false); // General Psychology
  });

  test("maps College Scorecard Carnegie Basic and Locale codes cleanly", () => {
    expect(mapCarnegieTier(15)).toBe("R1 (Alta Pesquisa)");
    expect(mapCarnegieTier(16)).toBe("R2 (Pesquisa)");
    expect(mapCarnegieTier(14)).toBe("Associate / Community");
    expect(mapCarnegieTier(29)).toBe("Especializada em Negócios");
    expect(mapCampusSetting(11)).toBe("urban");
    expect(mapCampusSetting(21)).toBe("suburban");
    expect(mapCampusSetting(41)).toBe("rural");
  });

  test("parses v2 directory query parameters safely", () => {
    const parsed = parseDirectoryQuery(
      new URLSearchParams(
        "q=UAkron&stemOpt=true&noFee=1&testOptional=true&pathway=true&campusSetting=urban&carnegie=R2+(Pesquisa)&sort=numeric_score_v2:desc"
      )
    );
    expect(parsed.q).toBe("UAkron");
    expect(parsed.stemOpt).toBe(true);
    expect(parsed.noFee).toBe(true);
    expect(parsed.testOptional).toBe(true);
    expect(parsed.pathway).toBe(true);
    expect(parsed.campusSetting).toBe("urban");
    expect(parsed.carnegie).toBe("R2 (Pesquisa)");
    expect(parsed.sort).toBe("numeric_score_v2:desc");
  });

  test("builds valid RFC 5545 .ics calendar payload for deadlines", () => {
    const ics = buildIcsCalendarData({
      unitid: 200800,
      inst_name: "University of Akron Main Campus",
      city: "Akron",
      state_abbr: "OH",
      application_deadline_fall: "2027-06-01",
      i20_deadline_fall: "2027-07-16",
      arrival_date_fall: "2027-08-18",
    });

    expect(ics).not.toBeNull();
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("DTSTART;VALUE=DATE:20270601");
    expect(ics).toContain("DTSTART;VALUE=DATE:20270716");
    expect(ics).toContain("DTSTART;VALUE=DATE:20270818");
    expect(ics).toContain("END:VCALENDAR");
  });

  test("004 migration file defines strictly additive columns, institution_grades_v2, and v_institutions_v2", () => {
    const sql = readFileSync("supabase/migrations/004_v2_enrichment_and_rating_v2.sql", "utf-8");
    expect(sql).toContain("CREATE TABLE IF NOT EXISTS institution_grades_v2");
    expect(sql).toContain("CREATE OR REPLACE VIEW v_institutions_v2");
    expect(sql).not.toContain("DROP TABLE");
    expect(sql).not.toContain("DROP VIEW");
    expect(sql).not.toContain("CREATE OR REPLACE VIEW v_institutions_current");
  });
});
