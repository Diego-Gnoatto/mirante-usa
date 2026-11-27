import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { getDb } from "../src/lib/db";

const MIGRATIONS_DIR = join(process.cwd(), "supabase", "migrations");

async function runMigrations(): Promise<void> {
  const sql = getDb();

  try {
    const files = readdirSync(MIGRATIONS_DIR)
      .filter((file) => file.endsWith(".sql"))
      .sort();

    if (files.length === 0) {
      console.log("No migration files found in supabase/migrations.");
      return;
    }

    for (const file of files) {
      const fullPath = join(MIGRATIONS_DIR, file);
      const migrationSql = readFileSync(fullPath, "utf-8");
      console.log(`Applying migration: ${file}...`);
      await sql.begin(async (tx) => {
        await tx.unsafe(migrationSql);
      });
      console.log(`Applied migration: ${file}`);
    }

    console.log(`All ${files.length} migration(s) completed successfully.`);
  } finally {
    await sql.end({ timeout: 5 });
  }
}

runMigrations().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
