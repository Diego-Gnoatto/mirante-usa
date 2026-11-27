import { describe, expect, test } from "bun:test";
import { handleSearchRequest } from "../src/pages/api/search";
import type { NormalizedDirectoryParams } from "../src/lib/search";

describe("GET /api/search", () => {
  test("returns JSON search payload and clamps invalid pagination", async () => {
    const req = new Request(
      "http://localhost/api/search?q=Miami&page=-5&sort=out_of_state_tuition_usd:asc"
    );
    const res = await handleSearchRequest(req, async (params) => ({
      hits: [],
      totalHits: 0,
      facetDistribution: {},
      engine: "meilisearch",
      appliedPage: params.page,
    }));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/json");
    const body = await res.json();
    expect(body.engine).toBe("meilisearch");
    expect(body.appliedPage).toBe(1);
  });

  test("parses all directory filters and passes normalized params to searchFn", async () => {
    let receivedParams: NormalizedDirectoryParams | undefined;
    const req = new Request(
      "http://localhost/api/search?q=Florida&state=fl&control=1&maxTuition=32000&maxAcceptanceRate=45&duolingo=true&waiver=1&scholarships=true&grade=a-&sort=acceptance_rate:desc&page=2&limit=24"
    );

    const res = await handleSearchRequest(req, async (params) => {
      receivedParams = params;
      return {
        hits: [],
        totalHits: 0,
        totalPages: 1,
        page: params.page,
        limit: params.limit,
        facetDistribution: { state_abbr: { FL: 3 } },
        engine: "postgres-fallback",
      };
    });

    expect(res.status).toBe(200);
    expect(receivedParams).toEqual({
      q: "Florida",
      state: "FL",
      control: 1,
      maxTuition: 32000,
      maxAcceptanceRate: 45,
      duolingo: true,
      waiver: true,
      scholarships: true,
      grade: "A-",
      sort: "acceptance_rate:desc",
      page: 2,
      limit: 24,
    });

    const body = await res.json();
    expect(body.engine).toBe("postgres-fallback");
    expect(body.facetDistribution.state_abbr.FL).toBe(3);
  });

  test("handles search backend failure gracefully without crashing", async () => {
    const req = new Request("http://localhost/api/search?q=Boston");
    const res = await handleSearchRequest(req, async () => {
      throw new Error("Database connection unavailable");
    });

    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.hits).toEqual([]);
    expect(body.totalHits).toBe(0);
    expect(typeof body.error).toBe("string");
  });
});
