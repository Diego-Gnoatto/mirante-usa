import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  buildCollegeJsonLd,
  buildCostBreakdownData,
  formatBrazilianGpaEquivalent,
  formatFallDeadline,
  formatRetentionRate,
  formatTestScore75th,
  getInstitutionBySlug,
  serializeJsonLd,
} from "../src/lib/institution-profile";
import type { InstitutionFull } from "../src/lib/db";

function makeBaseInstitution(overrides: Partial<InstitutionFull> = {}): InstitutionFull {
  return {
    unitid: 134130,
    slug: "university-of-florida",
    inst_name: "University of Florida",
    city: "Gainesville",
    state_abbr: "FL",
    inst_control: 1,
    website_url: "https://www.ufl.edu",
    latitude: 29.6436,
    longitude: -82.3549,
    top_majors_pt: ["Ciência da Computação", "Engenharia"],
    is_curated_mvp: true,
    updated_at: "2026-11-27T00:00:00.000Z",
    academic_year: 2024,
    out_of_state_tuition_usd: 28658,
    room_and_board_usd: 11600,
    books_supplies_usd: 1200,
    avg_net_price_usd: 24500,
    intl_aid_estimates_usd: {
      no_aid: 41458,
      avg_grant: 34458,
      merit_scholarship: 27458,
    },
    acceptance_rate: 23.0,
    sat_75th_total: 1470,
    act_75th_composite: 33,
    retention_rate: 97.0,
    total_enrollment: 54814,
    overall_grade: "A+",
    academics_grade: "A+",
    value_grade: "A",
    intl_friendliness_grade: "B+",
    retention_grade: "A+",
    numeric_score: 93.4,
    min_toefl_ibt: 80,
    min_ielts: 6.5,
    duolingo_accepted: true,
    duolingo_min_score: 110,
    english_waiver_available: false,
    recommended_gpa_us: 3.6,
    requires_wes_evaluation: true,
    accepts_enem: false,
    intl_scholarships_available: true,
    scholarship_notes_pt: "Bolsas por mérito para calouros internacionais.",
    application_deadline_fall: "2027-01-15",
    curator_notes_pt: "Excelente custo-benefício entre públicas de pesquisa.",
    ...overrides,
  };
}

describe("institution profile helper and Schema.org JSON-LD", () => {
  test("builds valid CollegeOrUniversity Schema.org JSON-LD", () => {
    const jsonLd = buildCollegeJsonLd({
      unitid: 134130,
      slug: "university-of-florida",
      inst_name: "University of Florida",
      city: "Gainesville",
      state_abbr: "FL",
      inst_control: 1,
      website_url: "https://www.ufl.edu",
    });

    expect(jsonLd["@context"]).toBe("https://schema.org");
    expect(jsonLd["@type"]).toBe("CollegeOrUniversity");
    expect(jsonLd.name).toBe("University of Florida");
    expect((jsonLd.address as Record<string, string>).addressLocality).toBe("Gainesville");
    expect((jsonLd.address as Record<string, string>).addressRegion).toBe("FL");
    expect((jsonLd.address as Record<string, string>).addressCountry).toBe("US");
  });

  test("serializeJsonLd escapes HTML-breaking characters to prevent </script> XSS", () => {
    const jsonLd = buildCollegeJsonLd(
      {
        unitid: 134130,
        slug: "test-univ",
        inst_name: 'Test </script><script>alert("xss")</script> & College',
        city: "Miami",
        state_abbr: "FL",
        inst_control: 1,
        website_url: "https://example.edu",
      },
      "https://evil.example/</script><script>alert(1)</script>"
    );

    const serialized = serializeJsonLd(jsonLd);
    expect(serialized).not.toContain("</script>");
    expect(serialized).not.toContain("<");
    expect(serialized).not.toContain(">");
    expect(serialized).not.toContain("&");
    expect(serialized).toContain("\\u003c/script\\u003e");
    expect(serialized).toContain("\\u0026");

    const parsed = JSON.parse(serialized) as Record<string, unknown>;
    expect(parsed.name).toBe('Test </script><script>alert("xss")</script> & College');
    expect(parsed.url).toBe("https://evil.example/</script><script>alert(1)</script>");

    const routeSource = readFileSync("src/pages/universidade/[slug].astro", "utf-8");
    expect(routeSource).toContain("serializeJsonLd");
    expect(routeSource).not.toContain("JSON.stringify(jsonLd)");
    expect(routeSource).toContain("Promise.all");
    expect(routeSource).toContain("getUsdBrlRate(sql)");
    expect(routeSource).toContain("Astro.response.status === 404");
    expect(routeSource).toContain("Astro.response.status === 503");
    expect(routeSource).toContain("const canonicalUrl = isErrorResponse ? undefined : pageUrl;");
    expect(routeSource).toContain('<meta name="robots" content="noindex" slot="head" />');
  });

  test("formats Brazilian GPA equivalence safely when recommended_gpa_us is null (Review Focus #1)", () => {
    expect(formatBrazilianGpaEquivalent(3.4)).toContain("8.5");
    expect(formatBrazilianGpaEquivalent(null)).toBe("Não informado");
    expect(formatBrazilianGpaEquivalent(undefined)).toBe("Não informado");
    expect(formatBrazilianGpaEquivalent(Number.NaN)).toBe("Não informado");
  });

  test("formats optional IPEDS metrics with 'Não informado' when null (Review Focus #1)", () => {
    expect(formatTestScore75th(1470)).toBe("1470");
    expect(formatTestScore75th(null)).toBe("Não informado");
    expect(formatTestScore75th(0)).toBe("Não informado");
    expect(formatRetentionRate(96.4)).toBe("96,4%");
    expect(formatRetentionRate(null)).toBe("Não informado");
  });

  test("builds cost breakdown and F-1 international net cost estimates safely when partial fields are null", () => {
    const partial = makeBaseInstitution({
      out_of_state_tuition_usd: 30000,
      room_and_board_usd: null,
      books_supplies_usd: null,
      avg_net_price_usd: null,
      intl_aid_estimates_usd: null,
    });

    const data = buildCostBreakdownData(partial, 5.8);
    expect(data.lineItems.find((item) => item.key === "tuition")?.usdLabel).toContain("30");
    expect(data.lineItems.find((item) => item.key === "room_and_board")?.usdLabel).toBe(
      "Não informado"
    );
    expect(data.lineItems.find((item) => item.key === "books")?.brlLabel).toBe("Não informado");
    expect(data.tiers.find((tier) => tier.key === "no_aid")?.usdLabel).toBe("Não informado");
    expect(data.tiers.find((tier) => tier.key === "avg_grant")?.usdLabel).toBe("Não informado");
    expect(data.tiers.find((tier) => tier.key === "merit_scholarship")?.usdLabel).toBe(
      "Não informado"
    );
  });

  test("formats Fall deadline and countdown gracefully for valid and null dates", () => {
    const future = formatFallDeadline("2027-01-15", new Date("2026-11-27T12:00:00Z"));
    expect(future.formattedDate).toContain("2027");
    expect(future.countdownLabel).toContain("dias");
    expect(future.isPast).toBe(false);

    const missing = formatFallDeadline(null);
    expect(missing.formattedDate).toBe("Não informado");
    expect(missing.countdownLabel).toBe("Consulte o calendário oficial da universidade");
  });

  test("getInstitutionBySlug returns null for blank slugs and loads profile + majors from sql", async () => {
    expect(await getInstitutionBySlug("   ")).toBeNull();

    const row = makeBaseInstitution();
    let callCount = 0;
    const mockSql = ((strings: TemplateStringsArray, ...values: unknown[]) => {
      callCount += 1;
      const query = strings.join(" ");
      if (query.includes("v_institutions_current")) {
        expect(values[0]).toBe("university-of-florida");
        return Promise.resolve([row]);
      }
      if (query.includes("institution_majors")) {
        expect(values[0]).toBe("university-of-florida");
        return Promise.resolve([
          {
            cipcode: 110701,
            major_name_pt: "Ciência da Computação",
            award_level: 5,
            awards_count: 620,
            academic_year: 2024,
          },
        ]);
      }
      return Promise.resolve([]);
    }) as unknown as Parameters<typeof getInstitutionBySlug>[1];

    const profile = await getInstitutionBySlug("university-of-florida", mockSql);
    expect(callCount).toBe(2);
    expect(profile).not.toBeNull();
    expect(profile?.inst_name).toBe("University of Florida");
    expect(profile?.majors).toHaveLength(1);
    expect(profile?.majors[0]?.major_name_pt).toBe("Ciência da Computação");
  });

  test("profile components and route never render partner_affiliate_url", () => {
    const filesToCheck = [
      "src/lib/institution-profile.ts",
      "src/components/profile/ReportCardHeader.astro",
      "src/components/profile/MiranteGradesGrid.astro",
      "src/components/profile/CostBreakdownCard.astro",
      "src/components/profile/AdmissionsScatterGauge.astro",
      "src/components/profile/BrazilRequirementsSection.astro",
      "src/pages/universidade/[slug].astro",
    ];

    for (const file of filesToCheck) {
      try {
        const content = readFileSync(file, "utf-8");
        expect(content).not.toContain("partner_affiliate_url");
      } catch {
        // File existence will be enforced once implementation is added.
        throw new Error(`Missing expected profile file: ${file}`);
      }
    }
  });
});
