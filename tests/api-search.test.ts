import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { handleSearchRequest } from "../src/pages/api/search";
import {
  clearDirectoryFilterControls,
  formatNetPriceEstimateSubtext,
  type DirectoryFilterControlLike,
} from "../src/lib/directory-ui";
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

describe("Directory UI helpers and clean-room constraints", () => {
  test("clearDirectoryFilterControls clears SSR-preselected state, control, checkboxes, grade, and ranges", () => {
    const controls: DirectoryFilterControlLike[] = [
      { tagName: "INPUT", type: "hidden", name: "q", value: "Miami" },
      { tagName: "INPUT", type: "hidden", name: "sort", value: "out_of_state_tuition_usd:asc" },
      { tagName: "SELECT", name: "state", value: "FL" },
      { tagName: "INPUT", type: "radio", name: "control", value: "", checked: false },
      { tagName: "INPUT", type: "radio", name: "control", value: "1", checked: true },
      { tagName: "INPUT", type: "range", value: "30000", max: "80000" },
      { tagName: "INPUT", type: "number", name: "maxTuition", value: "30000" },
      { tagName: "INPUT", type: "range", value: "40", max: "100" },
      { tagName: "INPUT", type: "number", name: "maxAcceptanceRate", value: "40" },
      { tagName: "INPUT", type: "checkbox", name: "duolingo", value: "true", checked: true },
      { tagName: "INPUT", type: "checkbox", name: "waiver", value: "true", checked: true },
      { tagName: "INPUT", type: "checkbox", name: "scholarships", value: "true", checked: true },
      { tagName: "SELECT", name: "grade", value: "A+" },
    ];

    clearDirectoryFilterControls(controls);

    expect(controls[0]?.value).toBe("");
    expect(controls[1]?.value).toBe("numeric_score:desc");
    expect(controls[2]?.value).toBe("");
    expect(controls[3]?.checked).toBe(true);
    expect(controls[4]?.checked).toBe(false);
    expect(controls[5]?.value).toBe("80000");
    expect(controls[6]?.value).toBe("");
    expect(controls[7]?.value).toBe("100");
    expect(controls[8]?.value).toBe("");
    expect(controls[9]?.checked).toBe(false);
    expect(controls[10]?.checked).toBe(false);
    expect(controls[11]?.checked).toBe(false);
    expect(controls[12]?.value).toBe("");
  });

  test("net price metric is explicitly labeled as an estimate both with and without a value", () => {
    expect(formatNetPriceEstimateSubtext("R$ 142.100")).toBe("Estimativa anual · ≈ R$ 142.100/ano");
    expect(formatNetPriceEstimateSubtext(null)).toBe("Estimativa anual após bolsas");

    const cardSource = readFileSync("src/components/directory/UniversityCard.astro", "utf-8");
    const pageSource = readFileSync("src/pages/universidades/index.astro", "utf-8");
    expect(cardSource).toContain("Custo Líquido Estimado");
    expect(pageSource).toContain("Custo Líquido Estimado");
    expect(pageSource).not.toContain("filtersForm?.reset()");
  });
});
