import type { APIRoute } from "astro";
import { getDb } from "../lib/db";
import { SITE_URL } from "../lib/canonical-host";
import { RANKING_CATEGORIES } from "../lib/rankings";

export interface SitemapEntry {
  loc: string;
  lastmod?: string;
  changefreq: "daily" | "weekly" | "monthly";
  priority: string;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function formatLastMod(value: unknown): string | undefined {
  if (!value) return undefined;
  const d = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(d.getTime())) return undefined;
  return d.toISOString().slice(0, 10);
}

export function renderSitemapXml(entries: SitemapEntry[]): string {
  const urls = entries
    .map((entry) => {
      const lastmodTag = entry.lastmod ? `\n    <lastmod>${escapeXml(entry.lastmod)}</lastmod>` : "";
      return `  <url>
    <loc>${escapeXml(entry.loc)}</loc>${lastmodTag}
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
}

export const GET: APIRoute = async () => {
  const today = new Date().toISOString().slice(0, 10);
  const entries: SitemapEntry[] = [
    { loc: `${SITE_URL}/`, lastmod: today, changefreq: "daily", priority: "1.0" },
    { loc: `${SITE_URL}/universidades`, lastmod: today, changefreq: "daily", priority: "0.9" },
    { loc: `${SITE_URL}/calculadora`, lastmod: today, changefreq: "weekly", priority: "0.8" },
    { loc: `${SITE_URL}/comparar`, lastmod: today, changefreq: "weekly", priority: "0.7" },
    ...Object.values(RANKING_CATEGORIES).map((cat) => ({
      loc: `${SITE_URL}${cat.canonicalPath}`,
      lastmod: today,
      changefreq: "weekly" as const,
      priority: "0.85",
    })),
  ];

  try {
    const sql = getDb();
    const rows = await sql<{ slug: string; updated_at: string | Date | null }[]>`
      SELECT slug, updated_at
      FROM v_institutions_current
      WHERE slug IS NOT NULL AND slug <> ''
      ORDER BY numeric_score DESC NULLS LAST, inst_name ASC
    `;
    for (const row of rows) {
      const slug = String(row.slug ?? "").trim();
      if (!slug) continue;
      entries.push({
        loc: `${SITE_URL}/universidade/${encodeURIComponent(slug)}`,
        lastmod: formatLastMod(row.updated_at) ?? today,
        changefreq: "weekly",
        priority: "0.8",
      });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`[sitemap.xml] Database lookup skipped: ${message}`);
  }

  return new Response(renderSitemapXml(entries), {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
};
