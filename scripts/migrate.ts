import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { getDb } from "../src/lib/db";

const MIGRATIONS_DIR = join(process.cwd(), "supabase", "migrations");

async function runMigrations(): Promise<void> {
  const onlyArg = process.argv.find((arg) => arg.startsWith("--only="));
  const onlyTarget = onlyArg ? onlyArg.slice("--only=".length).trim() : null;
  const sql = getDb();

  try {
    let files = readdirSync(MIGRATIONS_DIR)
      .filter((file) => file.endsWith(".sql"))
      .sort();

    if (onlyTarget) {
      files = files.filter((file) => file === onlyTarget);
    }

    if (files.length === 0) {
      console.log("No matching migration files found in supabase/migrations.");
      return;
    }

    for (const file of files) {
      const fullPath = join(MIGRATIONS_DIR, file);
      const migrationSql = readFileSync(fullPath, "utf-8");
      console.log(`Applying migration: ${file}...`);
      try {
        await sql.begin(async (tx) => {
          await tx.unsafe(migrationSql);
        });
        console.log(`Applied migration: ${file}`);
      } catch (err: unknown) {
        const pgCode =
          err && typeof err === "object" && "code" in err ? String((err as { code?: string }).code) : "";
        if (!onlyTarget && file === "001_initial_schema.sql" && pgCode === "42P16") {
          console.log(
            "Skipped 001_initial_schema.sql view recreation (superseded by 002_scorecard_roi_columns.sql)."
          );
          continue;
        }
        throw err;
      }
    }

    console.log(`All ${files.length} migration(s) processed successfully.`);
  } finally {
    await sql.end({ timeout: 5 });
  }
}

runMigrations().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
