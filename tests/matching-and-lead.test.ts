import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  convertBrazilGpaToUs,
  computeUniversityMatches,
  type MatchCandidate,
} from "../src/lib/matching";
import { leadPayloadSchema } from "../src/lib/matching-schema";
import {
  handleLeadPost,
  insertStudentLeadDb,
  type StudentLeadInsertInput,
} from "../src/pages/api/lead";

const SAMPLE_CANDIDATES: MatchCandidate[] = [
  {
    unitid: 1,
    slug: "state-u",
    inst_name: "State U",
    city: "Orlando",
    state_abbr: "FL",
    acceptance_rate: 75,
    recommended_gpa_us: 2.8,
    est_net_usd: 25000,
    duolingo_accepted: true,
    english_waiver_available: false,
    intl_scholarships_available: true,
    overall_grade: "B+",
    numeric_score: 76,
  },
  {
    unitid: 2,
    slug: "elite-u",
    inst_name: "Elite U",
    city: "Cambridge",
    state_abbr: "MA",
    acceptance_rate: 10,
    recommended_gpa_us: 3.9,
    est_net_usd: 60000,
    duolingo_accepted: false,
    english_waiver_available: false,
    intl_scholarships_available: false,
    overall_grade: "A+",
    numeric_score: 96,
  },
  {
    unitid: 3,
    slug: "target-u",
    inst_name: "Target Tech",
    city: "Tampa",
    state_abbr: "FL",
    acceptance_rate: 48,
    recommended_gpa_us: 3.3,
    est_net_usd: 32000,
    duolingo_accepted: true,
    english_waiver_available: true,
    intl_scholarships_available: true,
    overall_grade: "A-",
    numeric_score: 84,
  },
];

describe("GPA conversion, Safety/Target/Reach matching, and lead validation (Review Focus #3)", () => {
  test("converts valid 0-10 Brazil GPA to blended WES+Linear 4.0 US scale and rejects out-of-range", () => {
    expect(convertBrazilGpaToUs(10)).toBe(4);
    expect(convertBrazilGpaToUs(9)).toBe(3.8);
    expect(convertBrazilGpaToUs(8.8)).toBe(3.71);
    expect(convertBrazilGpaToUs(8.5)).toBe(3.58);
    expect(convertBrazilGpaToUs(7)).toBe(2.9);
    expect(convertBrazilGpaToUs(0)).toBe(0);
    expect(() => convertBrazilGpaToUs(10.5)).toThrow();
    expect(() => convertBrazilGpaToUs(-1)).toThrow();
    expect(() => convertBrazilGpaToUs(Number.NaN)).toThrow();
  });

  test("classifies undergrad candidates into Safety, Target, Reach and routes grad/english to advisor", () => {
    const undergrad = computeUniversityMatches(
      {
        target_degree: "undergrad",
        gpa_brazil: 8.5,
        english_level: "intermediate",
        annual_budget_brl: 200000,
      },
      [SAMPLE_CANDIDATES[0]!, SAMPLE_CANDIDATES[1]!],
      5.5
    );
    expect(undergrad.mode).toBe("undergrad_matches");
    expect(undergrad.gpaUs).toBe(3.58);
    expect(undergrad.matches).toHaveLength(2);
    expect(undergrad.matches[0]?.tier).toBe("Safety");
    expect(undergrad.matches[1]?.tier).toBe("Reach");
    expect(undergrad.matches[0]?.budgetFit).toBe("within_budget");
    expect(undergrad.matches[1]?.budgetFit).toBe("above_budget");

    const grad = computeUniversityMatches(
      {
        target_degree: "grad",
        gpa_brazil: 8.5,
        english_level: "advanced",
        annual_budget_brl: 150000,
      },
      SAMPLE_CANDIDATES,
      5.5
    );
    expect(grad.mode).toBe("advisor_routing");
    expect(grad.matches).toEqual([]);

    const english = computeUniversityMatches(
      {
        target_degree: "english",
        gpa_brazil: 7.0,
        english_level: "beginner",
        annual_budget_brl: 90000,
      },
      SAMPLE_CANDIDATES,
      5.5
    );
    expect(english.mode).toBe("advisor_routing");
    expect(english.matches).toEqual([]);
  });

  test("classifies Target candidates and highlights preferred_unitid", () => {
    const result = computeUniversityMatches(
      {
        target_degree: "undergrad",
        gpa_brazil: 8.5,
        english_level: "intermediate",
        annual_budget_brl: 220000,
        preferred_unitid: 2,
      },
      SAMPLE_CANDIDATES,
      5.5
    );
    const targetMatch = result.matches.find((m) => m.unitid === 3);
    const preferredMatch = result.matches.find((m) => m.unitid === 2);
    expect(targetMatch?.tier).toBe("Target");
    expect(preferredMatch?.is_preferred).toBe(true);
    expect(result.summary.safetyCount).toBe(1);
    expect(result.summary.targetCount).toBe(1);
    expect(result.summary.reachCount).toBe(1);
  });

  test("financial-gates Safety universities when estNet exceeds F-1 budget", () => {
    const gated = computeUniversityMatches(
      {
        target_degree: "undergrad",
        gpa_brazil: 9.0,
        english_level: "advanced",
        annual_budget_brl: 160000, // ~29,091 USD at 5.5
      },
      [
        {
          unitid: 101,
          slug: "stretch-safe-u",
          inst_name: "Stretch Safe U",
          state_abbr: "FL",
          acceptance_rate: 85,
          recommended_gpa_us: 2.5,
          est_net_usd: 32000, // stretch_budget (~176k BRL)
          duolingo_accepted: true,
          english_waiver_available: false,
          overall_grade: "B",
        },
        {
          unitid: 102,
          slug: "overbudget-safe-u",
          inst_name: "Overbudget Safe U",
          state_abbr: "CA",
          acceptance_rate: 85,
          recommended_gpa_us: 2.5,
          est_net_usd: 65000, // above_budget (~357.5k BRL)
          duolingo_accepted: true,
          english_waiver_available: false,
          overall_grade: "B",
        },
      ],
      5.5
    );

    const stretchMatch = gated.matches.find((m) => m.unitid === 101);
    const overMatch = gated.matches.find((m) => m.unitid === 102);

    expect(stretchMatch?.budgetFit).toBe("stretch_budget");
    expect(stretchMatch?.financialStretch).toBe(true);
    expect(stretchMatch?.tier).toBe("Target"); // Demoted from Safety -> Target due to stretch budget

    expect(overMatch?.budgetFit).toBe("above_budget");
    expect(overMatch?.tier).toBe("Reach"); // Demoted from Safety -> Reach due to over budget
    expect(gated.summary.safetyCount).toBe(0);
  });

  test("Zod schema rejects invalid email or empty WhatsApp", () => {
    expect(
      leadPayloadSchema.safeParse({
        full_name: "Ana",
        whatsapp: "",
        email: "bad",
        target_degree: "undergrad",
      }).success
    ).toBe(false);

    expect(
      leadPayloadSchema.safeParse({
        full_name: "Ana Silva",
        whatsapp: "(11) 99999-8888",
        email: "ana.silva@example.com",
        target_degree: "undergrad",
        gpa_brazil: 8.5,
        english_level: "intermediate",
        annual_budget_brl: 180000,
        utm_params: { utm_source: "instagram" },
      }).success
    ).toBe(true);
  });
});

describe("POST /api/lead handler (Phase 1 isolated student_leads capture)", () => {
  test("validates payload, stores student_leads with espocrm_lead_id = null, and returns unlocked undergrad report", async () => {
    let insertedRecord: StudentLeadInsertInput | undefined;
    const req = new Request("http://localhost/api/lead", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        full_name: "Lucas Oliveira",
        whatsapp: "+55 11 98765-4321",
        email: "lucas@example.com",
        target_degree: "undergrad",
        gpa_brazil: 8.5,
        english_level: "intermediate",
        annual_budget_brl: 200000,
        utm_params: { utm_source: "google", utm_campaign: "calc" },
      }),
    });

    const res = await handleLeadPost(req, {
      loadCandidates: async () => SAMPLE_CANDIDATES,
      getFxRate: async () => ({ rate: 5.5, fetchedAt: new Date(), source: "fallback" }),
      insertLead: async (record) => {
        insertedRecord = record;
        return { id: "lead-uuid-123", created_at: new Date("2026-11-27T12:00:00Z") };
      },
    });

    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.leadId).toBe("lead-uuid-123");
    expect(body.mode).toBe("undergrad_matches");
    expect(Array.isArray(body.matches)).toBe(true);
    expect(body.matches.length).toBe(3);

    expect(insertedRecord).toBeDefined();
    expect(insertedRecord?.espocrm_lead_id).toBeNull();
    expect(insertedRecord?.gpa_brazil).toBe(8.5);
    expect(insertedRecord?.gpa_us_converted).toBe(3.58);
    expect(insertedRecord?.utm_params).toEqual({ utm_source: "google", utm_campaign: "calc" });
    expect(insertedRecord?.matched_unitids.length).toBe(3);
  });

  test("routes grad/english leads to advisor_routing with empty matched_unitids", async () => {
    let insertedRecord: StudentLeadInsertInput | undefined;
    const req = new Request("http://localhost/api/lead", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        full_name: "Marina Costa",
        whatsapp: "11988887777",
        email: "marina@example.com",
        target_degree: "grad",
        gpa_brazil: 9.0,
        english_level: "advanced",
        annual_budget_brl: 150000,
      }),
    });

    const res = await handleLeadPost(req, {
      loadCandidates: async () => SAMPLE_CANDIDATES,
      getFxRate: async () => ({ rate: 5.5, fetchedAt: new Date(), source: "fallback" }),
      insertLead: async (record) => {
        insertedRecord = record;
        return { id: "lead-grad-1", created_at: new Date() };
      },
    });

    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.mode).toBe("advisor_routing");
    expect(body.matches).toEqual([]);
    expect(insertedRecord?.matched_unitids).toEqual([]);
    expect(insertedRecord?.espocrm_lead_id).toBeNull();
  });

  test("returns 400 on invalid lead payload or undergrad missing gpa_brazil without hitting database", async () => {
    let insertCalled = false;
    const req = new Request("http://localhost/api/lead", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        full_name: "A",
        whatsapp: "123",
        email: "invalid-email",
        target_degree: "undergrad",
      }),
    });

    const res = await handleLeadPost(req, {
      insertLead: async () => {
        insertCalled = true;
        return { id: "should-not-happen", created_at: new Date() };
      },
    });

    expect(res.status).toBe(400);
    expect(insertCalled).toBe(false);

    // Undergrad without gpa_brazil or with gpa_brazil: null must also fail validation (400)
    for (const badBody of [
      {
        full_name: "Ana Silva",
        whatsapp: "+55 11 98765-4321",
        email: "ana@example.com",
        target_degree: "undergrad",
      },
      {
        full_name: "Ana Silva",
        whatsapp: "+55 11 98765-4321",
        email: "ana@example.com",
        target_degree: "undergrad",
        gpa_brazil: null,
      },
    ]) {
      const missingGpaReq = new Request("http://localhost/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(badBody),
      });
      const missingGpaRes = await handleLeadPost(missingGpaReq, {
        insertLead: async () => {
          insertCalled = true;
          return { id: "should-not-happen", created_at: new Date() };
        },
      });
      expect(missingGpaRes.status).toBe(400);
      expect(insertCalled).toBe(false);
    }

    // Grad / english without gpa_brazil must still succeed (201)
    for (const degree of ["grad", "english"] as const) {
      let savedRecord: StudentLeadInsertInput | undefined;
      const advisorReq = new Request("http://localhost/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: "Bruno Mendes",
          whatsapp: "(11) 98765-4321",
          email: "bruno@example.com",
          target_degree: degree,
        }),
      });
      const advisorRes = await handleLeadPost(advisorReq, {
        insertLead: async (record) => {
          savedRecord = record;
          return { id: `lead-${degree}`, created_at: new Date() };
        },
      });
      expect(advisorRes.status).toBe(201);
      expect(savedRecord?.gpa_brazil).toBeNull();
      expect(savedRecord?.gpa_us_converted).toBeNull();
      expect(savedRecord?.matched_unitids).toEqual([]);
    }
  });

  test("insertStudentLeadDb passes PostgreSQL int4 OID 23 to sql.array for non-empty and empty matched_unitids", async () => {
    const arrayCalls: Array<{ value: unknown; type: unknown }> = [];
    const jsonCalls: unknown[] = [];

    const mockSql = Object.assign(
      async (_strings: TemplateStringsArray, ..._values: unknown[]) => [
        { id: "db-uuid-1", created_at: new Date("2026-11-27T12:00:00Z") },
      ],
      {
        array: (value: unknown, type?: unknown) => {
          arrayCalls.push({ value, type });
          return { value, type };
        },
        json: (value: unknown) => {
          jsonCalls.push(value);
          return value;
        },
      }
    );

    await insertStudentLeadDb(
      {
        full_name: "Carla Dias",
        whatsapp: "11999998888",
        email: "carla@example.com",
        gpa_brazil: 8.5,
        gpa_us_converted: 3.4,
        english_level: "intermediate",
        annual_budget_brl: 200000,
        target_degree: "undergrad",
        matched_unitids: [134130, 135717],
        utm_params: { utm_source: "meta" },
        espocrm_lead_id: null,
      },
      mockSql as unknown as Parameters<typeof insertStudentLeadDb>[1]
    );

    await insertStudentLeadDb(
      {
        full_name: "Diego Lima",
        whatsapp: "11999997777",
        email: "diego@example.com",
        gpa_brazil: null,
        gpa_us_converted: null,
        english_level: null,
        annual_budget_brl: null,
        target_degree: "english",
        matched_unitids: [],
        utm_params: {},
        espocrm_lead_id: null,
      },
      mockSql as unknown as Parameters<typeof insertStudentLeadDb>[1]
    );

    expect(arrayCalls).toEqual([
      { value: [134130, 135717], type: 23 },
      { value: [], type: 23 },
    ]);
    expect(jsonCalls).toEqual([{ utm_source: "meta" }, {}]);
  });

  test("calculator wizard and matching code obey clean-room, empty-GPA validation, and Phase 1 isolation constraints", () => {
    const wizardSrc = readFileSync("src/components/calculator/MatchWizard.astro", "utf-8");
    const matchingSrc = readFileSync("src/lib/matching.ts", "utf-8");
    const leadApiSrc = readFileSync("src/pages/api/lead.ts", "utf-8");

    expect(wizardSrc).not.toContain("innerHTML");
    expect(wizardSrc).not.toContain("partner_affiliate_url");
    expect(matchingSrc).not.toContain("partner_affiliate_url");
    expect(leadApiSrc).not.toContain("partner_affiliate_url");
    expect(leadApiSrc.toLowerCase()).not.toContain("espocrm.");
    expect(wizardSrc).toContain("Pell Grant");
    expect(wizardSrc).toContain('raw === "" || !gpaInput.checkValidity()');
    expect(wizardSrc).toMatch(/id="wizard-gpa-input"[\s\S]*?step="0\.01"/);
  });
});
