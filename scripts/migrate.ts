import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { getDb } from "../src/lib/db";

const MIGRATIONS_DIR = join(process.cwd(), "supabase", "migrations");

function sha256(content: string): string {
  return createHash("sha256").update(content, "utf8").digest("hex");
}

async function runMigrations(): Promise<void> {
  const sql = getDb();

  try {
    await sql`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        filename TEXT PRIMARY KEY,
        sha256 TEXT NOT NULL,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `;

    const files = readdirSync(MIGRATIONS_DIR)
      .filter((file) => file.endsWith(".sql"))
      .sort();

    if (files.length === 0) {
      console.log("No migration files found in supabase/migrations.");
      return;
    }

    const existing = await sql<{ filename: string; sha256: string }[]>`
      SELECT filename, sha256 FROM schema_migrations
    `;
    const appliedMap = new Map(existing.map((r) => [r.filename, r.sha256]));

    // Baseline 001..006 if schema already exists in live DB
    if (appliedMap.size === 0) {
      const [{ exists }] = await sql<{ exists: boolean }[]>`
        SELECT to_regclass('public.institutions') IS NOT NULL AS exists
      `;
      if (exists) {
        for (const file of files) {
          if (/^00[1-3]_/.test(file)) {
            const hash = sha256(readFileSync(join(MIGRATIONS_DIR, file), "utf-8"));
            await sql`
              INSERT INTO schema_migrations (filename, sha256)
              VALUES (${file}, ${hash})
              ON CONFLICT (filename) DO NOTHING
            `;
            appliedMap.set(file, hash);
            console.log(`Baselined existing migration: ${file}`);
          }
        }
      }
    }

    let newlyApplied = 0;
    for (const file of files) {
      const fullPath = join(MIGRATIONS_DIR, file);
      const migrationSql = readFileSync(fullPath, "utf-8");
      const hash = sha256(migrationSql);

      if (appliedMap.has(file)) {
        console.log(`Skipping already applied migration: ${file}`);
        continue;
      }

      console.log(`Applying migration: ${file}...`);
      await sql.begin(async (tx) => {
        await tx.unsafe(migrationSql);
        await tx`
          INSERT INTO schema_migrations (filename, sha256)
          VALUES (${file}, ${hash})
        `;
      });
      newlyApplied++;
      console.log(`Applied migration: ${file}`);
    }

    console.log(
      `Migration check complete (${newlyApplied} newly applied, ${files.length} total files).`
    );
  } finally {
    await sql.end({ timeout: 5 });
  }
}

runMigrations().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
