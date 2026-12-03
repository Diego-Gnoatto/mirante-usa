import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { getCanonicalRedirectUrl } from "../src/lib/canonical-host";

describe("domain configuration and canonical host redirect", () => {
  test("astro.config.mjs defines canonical miranteusa.com.br site URL", () => {
    const config = readFileSync("astro.config.mjs", "utf-8");
    expect(config).toContain('site: "https://miranteusa.com.br"');
  });

  test("getCanonicalRedirectUrl redirects www.miranteusa.com.br paths and queries to https apex", () => {
    expect(getCanonicalRedirectUrl(new URL("https://www.miranteusa.com.br/"))).toBe(
      "https://miranteusa.com.br/",
    );
    expect(
      getCanonicalRedirectUrl(new URL("http://www.miranteusa.com.br/universidades?state=FL&page=2")),
    ).toBe("https://miranteusa.com.br/universidades?state=FL&page=2");
  });

  test("getCanonicalRedirectUrl leaves ACME challenges, apex, preview, and localhost untouched", () => {
    expect(
      getCanonicalRedirectUrl(new URL("https://www.miranteusa.com.br/.well-known/acme-challenge/token123")),
    ).toBeNull();
    expect(getCanonicalRedirectUrl(new URL("https://miranteusa.com.br/universidades"))).toBeNull();
    expect(getCanonicalRedirectUrl(new URL("https://mirante-usa.vercel.app/"))).toBeNull();
    expect(getCanonicalRedirectUrl(new URL("http://localhost:4321/"))).toBeNull();
  });

  test("src/middleware.ts delegates to getCanonicalRedirectUrl with 308 redirect", () => {
    expect(existsSync("src/middleware.ts")).toBe(true);
    const middleware = readFileSync("src/middleware.ts", "utf-8");
    expect(middleware).toContain("getCanonicalRedirectUrl");
    expect(middleware).toContain("308");
  });

  test("AGENTS.md references H:\\miranteusa workspace path", () => {
    const agents = readFileSync("AGENTS.md", "utf-8");
    expect(agents).toContain("H:\\miranteusa");
    expect(agents).not.toContain("H:\\niche agency");
  });
});
