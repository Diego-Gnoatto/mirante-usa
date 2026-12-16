import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { getCanonicalRedirectUrl, SITE_URL } from "../src/lib/canonical-host";
import {
  buildBreadcrumbJsonLd,
  buildCanonicalUrl,
  buildOrganizationAndWebsiteJsonLd,
  resolveAbsoluteAssetUrl,
} from "../src/lib/seo";
import { renderSitemapXml } from "../src/pages/sitemap.xml";

describe("SEO release, crawlability, and structured data contracts", () => {
  test("middleware removes PIN gate, honors x-forwarded-host, and keeps noindex strictly scoped", () => {
    const middleware = readFileSync("src/middleware.ts", "utf-8");
    expect(middleware).not.toContain("PREVIEW_PIN");
    expect(middleware).not.toContain("mirantepreview2026");
    expect(middleware).not.toContain("Ambiente protegido");
    expect(middleware).toContain("x-forwarded-host");
    expect(middleware).toContain("308");
    expect(middleware).toContain('"/admin"');
    expect(middleware).toContain('"/api"');
    expect(middleware).toContain('.endsWith(".vercel.app")');
  });

  test("getCanonicalRedirectUrl detects www host via proxy header even when url.hostname is apex", () => {
    const redirectUrl = getCanonicalRedirectUrl(
      new URL("https://miranteusa.com.br/universidades?state=OH"),
      "www.miranteusa.com.br"
    );
    expect(redirectUrl).toBe("https://miranteusa.com.br/universidades?state=OH");
    expect(
      getCanonicalRedirectUrl(new URL("https://miranteusa.com.br/universidades"), "miranteusa.com.br")
    ).toBeNull();
  });

  test("public/robots.txt opens public crawling while blocking admin and api", () => {
    const robots = readFileSync("public/robots.txt", "utf-8");
    expect(robots).toContain("Allow: /");
    expect(robots).toContain("Disallow: /admin");
    expect(robots).toContain("Disallow: /api/");
    expect(robots).toContain("Sitemap: https://miranteusa.com.br/sitemap.xml");
    expect(robots).not.toMatch(/^Disallow:\s*\/\s*$/m);
  });

  test("BaseLayout enables indexing by default with canonical, OG raster image, and Twitter tags", () => {
    const layout = readFileSync("src/layouts/BaseLayout.astro", "utf-8");
    expect(layout).not.toContain('<meta name="robots" content="noindex, nofollow" />');
    expect(layout).toContain('<meta name="robots" content={resolvedRobots} />');
    expect(layout).toContain('(process.env.VERCEL_ENV ?? import.meta.env.VERCEL_ENV) === "preview"');
    expect(layout).toContain('<link rel="canonical" href={resolvedCanonical} />');
    expect(layout).toContain('name="twitter:card" content="summary_large_image"');
    expect(layout).toContain('property="og:image" content={resolvedOgImage}');
    expect(resolveAbsoluteAssetUrl()).toBe(
      `${SITE_URL}/images/universities/university-of-akron-main-campus.jpg`
    );
  });

  test("SEO helpers build canonical URLs and Organization/WebSite/Breadcrumb JSON-LD", () => {
    expect(buildCanonicalUrl("/")).toBe("https://miranteusa.com.br/");
    expect(buildCanonicalUrl("/universidades/")).toBe("https://miranteusa.com.br/universidades");

    const orgSite = buildOrganizationAndWebsiteJsonLd();
    const graph = orgSite["@graph"] as Array<Record<string, unknown>>;
    expect(graph).toHaveLength(2);
    expect(graph[0]?.["@type"]).toBe("Organization");
    expect(graph[1]?.["@type"]).toBe("WebSite");
    expect(graph[1]?.inLanguage).toBe("pt-BR");

    const breadcrumbs = buildBreadcrumbJsonLd([
      { name: "Início", path: "/" },
      { name: "Universidades", path: "/universidades" },
    ]);
    expect(breadcrumbs["@type"]).toBe("BreadcrumbList");
  });

  test("renderSitemapXml emits valid escaped XML urlset entries", () => {
    const xml = renderSitemapXml([
      {
        loc: "https://miranteusa.com.br/",
        lastmod: "2026-12-05",
        changefreq: "daily",
        priority: "1.0",
      },
      {
        loc: "https://miranteusa.com.br/universidade/a&b",
        changefreq: "weekly",
        priority: "0.8",
      },
    ]);
    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain("<loc>https://miranteusa.com.br/</loc>");
    expect(xml).toContain("<loc>https://miranteusa.com.br/universidade/a&amp;b</loc>");
    expect(xml).toContain("<lastmod>2026-12-05</lastmod>");
  });
});
