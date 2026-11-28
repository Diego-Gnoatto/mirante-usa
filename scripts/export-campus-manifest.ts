import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { getDb } from "../src/lib/db";

interface Row {
  unitid: number;
  slug: string;
  inst_name: string;
  city: string;
  state_abbr: string;
  website_url: string | null;
}

async function main() {
  const sql = getDb();
  try {
    const rows = await sql<Row[]>`
      SELECT unitid, slug, inst_name, city, state_abbr, website_url
      FROM institutions
      ORDER BY unitid ASC
    `;

    mkdirSync(resolve("scripts"), { recursive: true });
    const manifest = rows.map((r) => ({
      unitid: r.unitid,
      slug: r.slug,
      inst_name: r.inst_name,
      city: r.city,
      state_abbr: r.state_abbr,
      website_url: r.website_url,
      status: "pending",
      ref_path: null as string | null,
      ref_source: null as string | null,
      landmark: null as string | null,
      output_path: `public/images/universities/${r.slug}.jpg`,
      error: null as string | null,
    }));

    writeFileSync(
      resolve("scripts/campus-assets-manifest.json"),
      JSON.stringify(manifest, null, 2),
      "utf-8"
    );
    console.log(`Exported ${manifest.length} universities to scripts/campus-assets-manifest.json`);
  } finally {
    await sql.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
