import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";

describe("workspace isolation and project scaffold", () => {
  test("project isolation rules forbid Agência Local Web resources", () => {
    expect(existsSync("AGENTS.md")).toBe(true);
    expect(existsSync(".agents/rules/project-isolation.md")).toBe(true);
    const rules = readFileSync(".agents/rules/project-isolation.md", "utf-8");
    expect(rules).toContain("espocrm");
    expect(rules).toContain("alw-paperclip");
  });

  test("docker-compose defines isolated mirante-usa meilisearch service", () => {
    const compose = readFileSync("docker-compose.yml", "utf-8");
    expect(compose).toContain("name: mirante-usa");
    expect(compose).toContain("mirante-usa-meilisearch");
    expect(compose).toContain("getmeili/meilisearch");
  });

  test("normalized specs exist in docs/specs and package.json has astro + deps", () => {
    expect(existsSync("docs/specs/01-prd-mvp-scope.md")).toBe(true);
    expect(existsSync("docs/specs/04-clean-room-rating-spec.md")).toBe(true);
    const pkg = JSON.parse(readFileSync("package.json", "utf-8"));
    expect(pkg.dependencies.astro).toBeDefined();
    expect(pkg.dependencies.postgres).toBeDefined();
    expect(pkg.dependencies.meilisearch).toBeDefined();
    expect(pkg.dependencies.zod).toBeDefined();
  });
});
