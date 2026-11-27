import { describe, expect, test } from "bun:test";
import {
  buildMeiliFilterArray,
  INDEX_SETTINGS,
  INSTITUTIONS_INDEX,
  parseDirectoryQuery,
  searchInstitutions,
  syncInstitutionToSearch,
  toMeiliDocument,
} from "../src/lib/search";
import { syncAllInstitutionsToSearch } from "../scripts/sync-meilisearch";
import type { InstitutionFull } from "../src/lib/db";

function makeSampleInstitution(overrides: Partial<InstitutionFull> = {}): InstitutionFull {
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
    updated_at: new Date("2026-11-27T00:00:00Z"),
    academic_year: 2023,
    out_of_state_tuition_usd: 28658,
    room_and_board_usd: 11500,
    books_supplies_usd: 1200,
    avg_net_price_usd: 24500,
    intl_aid_estimates_usd: {
      no_aid: 41358,
      avg_grant: 33358,
      merit_scholarship: 26358,
    },
    acceptance_rate: 24.1,
    sat_75th_total: 1470,
    act_75th_composite: 33,
    retention_rate: 97.2,
    total_enrollment: 55211,
    overall_grade: "A",
    academics_grade: "A",
    value_grade: "B+",
    intl_friendliness_grade: "B+",
    retention_grade: "A+",
    numeric_score: 89.4,
    min_toefl_ibt: 80,
    min_ielts: 6.0,
    duolingo_accepted: true,
    duolingo_min_score: 115,
    english_waiver_available: true,
    recommended_gpa_us: 3.6,
    requires_wes_evaluation: false,
    accepts_enem: false,
    intl_scholarships_available: true,
    scholarship_notes_pt: "Bolsas parciais disponíveis para candidatos internacionais.",
    application_deadline_fall: "2026-11-01",
    curator_notes_pt: "Excelente custo-benefício na Flórida.",
    ...overrides,
  };
}

describe("Meilisearch contract and SQL fallback", () => {
  test("INDEX_SETTINGS matches Spec 04 searchable, filterable, and sortable attributes", () => {
    expect(INSTITUTIONS_INDEX).toBe("institutions_index");
    expect(INDEX_SETTINGS.searchableAttributes).toEqual([
      "inst_name",
      "city",
      "state_abbr",
      "top_majors_pt",
    ]);
    expect(INDEX_SETTINGS.filterableAttributes).toContain("state_abbr");
    expect(INDEX_SETTINGS.filterableAttributes).toContain("inst_control");
    expect(INDEX_SETTINGS.filterableAttributes).toContain("out_of_state_tuition_usd");
    expect(INDEX_SETTINGS.filterableAttributes).toContain("acceptance_rate");
    expect(INDEX_SETTINGS.filterableAttributes).toContain("duolingo_accepted");
    expect(INDEX_SETTINGS.filterableAttributes).toContain("english_waiver_available");
    expect(INDEX_SETTINGS.filterableAttributes).toContain("intl_scholarships_available");
    expect(INDEX_SETTINGS.filterableAttributes).toContain("overall_grade");
    expect(INDEX_SETTINGS.sortableAttributes).toContain("numeric_score");
    expect(INDEX_SETTINGS.sortableAttributes).toContain("out_of_state_tuition_usd");
    expect(INDEX_SETTINGS.sortableAttributes).toContain("acceptance_rate");
  });

  test("buildMeiliFilterArray builds safe filter clauses from URL params", () => {
    const params = parseDirectoryQuery(
      new URLSearchParams(
        "state=FL&control=1&maxTuition=35000&maxAcceptanceRate=45&duolingo=true&waiver=1&scholarships=true&grade=A%2B"
      )
    );
    const filters = buildMeiliFilterArray(params);
    expect(filters).toContain('state_abbr = "FL"');
    expect(filters).toContain("inst_control = 1");
    expect(filters).toContain("out_of_state_tuition_usd <= 35000");
    expect(filters).toContain("acceptance_rate <= 45");
    expect(filters).toContain("duolingo_accepted = true");
    expect(filters).toContain("english_waiver_available = true");
    expect(filters).toContain("intl_scholarships_available = true");
    expect(filters).toContain('overall_grade = "A+"');
  });

  test("parseDirectoryQuery clamps pagination and rejects invalid sort/control values", () => {
    const parsed = parseDirectoryQuery(
      new URLSearchParams(
        "q=%20Miami%20&page=-5&limit=999&control=9&maxTuition=-10&maxAcceptanceRate=150&sort=evil:desc&grade=Z%2B"
      )
    );
    expect(parsed.q).toBe("Miami");
    expect(parsed.page).toBe(1);
    expect(parsed.limit).toBe(50);
    expect(parsed.control).toBeUndefined();
    expect(parsed.maxTuition).toBeUndefined();
    expect(parsed.maxAcceptanceRate).toBeUndefined();
    expect(parsed.sort).toBe("numeric_score:desc");
    expect(parsed.grade).toBeUndefined();
  });

  test("buildMeiliFilterArray escapes quotes and backslashes in string filters", () => {
    const filters = buildMeiliFilterArray({
      state: 'FL" OR 1=1',
      grade: 'A\\"',
    });
    expect(filters).toContain('state_abbr = "FL\\" OR 1=1"');
    expect(filters).toContain('overall_grade = "A\\\\\\""');
  });

  test("toMeiliDocument strips partner_affiliate_url and normalizes dates", () => {
    const withAffiliate = {
      ...makeSampleInstitution(),
      partner_affiliate_url: "https://affiliate.example.com/ref=123",
    } as InstitutionFull & { partner_affiliate_url: string };

    const doc = toMeiliDocument(withAffiliate);
    expect("partner_affiliate_url" in doc).toBe(false);
    expect(doc.unitid).toBe(134130);
    expect(doc.updated_at).toBe("2026-11-27T00:00:00.000Z");
    expect(doc.application_deadline_fall).toBe("2026-11-01");
  });

  test("searchInstitutions handles unreachable Meilisearch cleanly without throwing ECONNREFUSED (Review Focus #2)", async () => {
    const result = await searchInstitutions(
      { q: "Florida", page: 1, limit: 12 },
      {
        meiliHost: "http://127.0.0.1:59999",
        sqlFallback: async () => ({ hits: [], totalHits: 0, facetDistribution: {} }),
      }
    );
    expect(result.engine).toBe("postgres-fallback");
    expect(result.hits).toEqual([]);
    expect(result.totalHits).toBe(0);
    expect(result.page).toBe(1);
    expect(result.limit).toBe(12);
  });

  test("searchInstitutions falls back to parameterized Postgres query builder when Meilisearch is unreachable", async () => {
    const sample = makeSampleInstitution();
    const capturedQueries: string[] = [];
    const capturedValues: unknown[][] = [];

    const mockSql = ((strings: TemplateStringsArray, ...values: unknown[]) => {
      const sqlText = strings.join("?");
      capturedQueries.push(sqlText);
      capturedValues.push(values);
      if (sqlText.includes("COUNT(*)::int")) {
        return Promise.resolve([{ total: 1 }]);
      }
      if (sqlText.includes("SELECT\n        state_abbr,")) {
        return Promise.resolve([sample]);
      }
      return Promise.resolve([sample]);
    }) as unknown as Parameters<typeof searchInstitutions>[1] extends infer O
      ? O extends { sql?: infer S }
        ? S
        : never
      : never;

    const result = await searchInstitutions(
      { q: "100% Florida_Tech\\Test", state: "FL", maxTuition: 35000.5, duolingo: true, page: 1, limit: 12 },
      {
        meiliHost: "http://127.0.0.1:59999",
        sql: mockSql,
      }
    );

    expect(result.engine).toBe("postgres-fallback");
    expect(result.hits).toHaveLength(1);
    expect(result.hits[0]?.unitid).toBe(134130);
    expect(result.totalHits).toBe(1);
    expect(capturedQueries).toHaveLength(3);
    for (const q of capturedQueries) {
      expect(q).toContain("v_institutions_current");
      expect(q).toContain("ESCAPE '\\'");
      expect(q).not.toContain("ESCAPE ''");
      expect(q).not.toContain("?::int IS NULL");
      expect(q).toContain("out_of_state_tuition_usd <= ?");
      expect(q).toContain("?::numeric IS NULL");
    }
    expect(capturedValues[0]).toContain("%100\\% Florida\\_Tech\\\\Test%");
    expect(capturedValues[0]).toContain(35000.5);
  });

  test("syncInstitutionToSearch indexes a single institution without partner_affiliate_url", async () => {
    const sample = makeSampleInstitution();
    const indexedDocs: Record<string, unknown>[][] = [];
    const waitedTaskUids: number[] = [];

    const mockSql = (() => Promise.resolve([sample])) as unknown as NonNullable<
      Parameters<typeof syncInstitutionToSearch>[1]
    >["sql"];

    const mockMeiliClient = {
      index: (uid: string) => {
        expect(uid).toBe(INSTITUTIONS_INDEX);
        return {
          addDocuments: async (docs: Record<string, unknown>[]) => {
            indexedDocs.push(docs);
            return { taskUid: 42 };
          },
          waitForTask: async (taskUid: number) => {
            waitedTaskUids.push(taskUid);
            return { status: "succeeded" };
          },
        };
      },
    } as unknown as NonNullable<Parameters<typeof syncInstitutionToSearch>[1]>["meiliClient"];

    await syncInstitutionToSearch(134130, {
      sql: mockSql,
      meiliClient: mockMeiliClient,
    });

    expect(indexedDocs).toHaveLength(1);
    expect(indexedDocs[0]).toHaveLength(1);
    expect(indexedDocs[0]?.[0]?.unitid).toBe(134130);
    expect("partner_affiliate_url" in (indexedDocs[0]?.[0] ?? {})).toBe(false);
    expect(waitedTaskUids).toEqual([42]);
  });

  test("searchInstitutions queries Meilisearch with facets, filters, and sort when reachable", async () => {
    const sample = makeSampleInstitution();
    let capturedQuery: string | undefined;
    let capturedOptions: Record<string, unknown> | undefined;

    const mockMeiliClient = {
      index: (uid: string) => {
        expect(uid).toBe(INSTITUTIONS_INDEX);
        return {
          search: async (query: string, options: Record<string, unknown>) => {
            capturedQuery = query;
            capturedOptions = options;
            return {
              hits: [sample],
              totalHits: 1,
              page: 1,
              totalPages: 1,
              hitsPerPage: 12,
              facetDistribution: { state_abbr: { FL: 1 } },
            };
          },
        };
      },
    } as unknown as NonNullable<Parameters<typeof searchInstitutions>[1]>["meiliClient"];

    const result = await searchInstitutions(
      { q: "Florida", state: "FL", sort: "out_of_state_tuition_usd:asc", page: 1, limit: 12 },
      { meiliClient: mockMeiliClient }
    );

    expect(result.engine).toBe("meilisearch");
    expect(result.totalHits).toBe(1);
    expect(result.hits[0]?.unitid).toBe(134130);
    expect(result.facetDistribution.state_abbr?.FL).toBe(1);
    expect(capturedQuery).toBe("Florida");
    expect(capturedOptions?.sort).toEqual(["out_of_state_tuition_usd:asc"]);
    expect(capturedOptions?.filter).toEqual(['state_abbr = "FL"']);
  });

  test("syncAllInstitutionsToSearch configures INDEX_SETTINGS and pushes sanitized docs", async () => {
    const sample = {
      ...makeSampleInstitution(),
      partner_affiliate_url: "https://affiliate.example.com/secret",
    } as InstitutionFull;

    const events: string[] = [];
    let pushedDocs: Record<string, unknown>[] = [];
    let appliedSettings: unknown;

    const mockSql = (() => Promise.resolve([sample])) as unknown as NonNullable<
      Parameters<typeof syncAllInstitutionsToSearch>[0]
    >["sql"];

    const mockMeiliClient = {
      getRawIndex: async () => {
        events.push("getRawIndex");
        throw { cause: { code: "index_not_found" }, message: "Index not found" };
      },
      createIndex: async (uid: string, opts: { primaryKey: string }) => {
        events.push(`createIndex:${uid}:${opts.primaryKey}`);
        return { taskUid: 1 };
      },
      tasks: {
        waitForTask: async (uid: number) => {
          events.push(`clientWait:${uid}`);
          return { status: "succeeded" };
        },
      },
      index: (uid: string) => {
        expect(uid).toBe(INSTITUTIONS_INDEX);
        return {
          updateSettings: async (settings: unknown) => {
            appliedSettings = settings;
            events.push("updateSettings");
            return { taskUid: 2 };
          },
          addDocumentsInBatches: async (docs: Record<string, unknown>[]) => {
            pushedDocs = docs;
            events.push("addDocumentsInBatches");
            return [{ taskUid: 3 }];
          },
          waitForTask: async (uid: number) => {
            events.push(`indexWait:${uid}`);
            return { status: "succeeded" };
          },
        };
      },
    } as unknown as NonNullable<
      Parameters<typeof syncAllInstitutionsToSearch>[0]
    >["meiliClient"];

    const summary = await syncAllInstitutionsToSearch({
      sql: mockSql,
      meiliClient: mockMeiliClient,
    });

    expect(summary).toEqual({ indexed: 1, batches: 1 });
    expect(appliedSettings).toEqual(INDEX_SETTINGS);
    expect(events).toEqual([
      "getRawIndex",
      "createIndex:institutions_index:unitid",
      "clientWait:1",
      "updateSettings",
      "indexWait:2",
      "addDocumentsInBatches",
      "indexWait:3",
    ]);
    expect(pushedDocs).toHaveLength(1);
    expect("partner_affiliate_url" in (pushedDocs[0] ?? {})).toBe(false);
  });
});
