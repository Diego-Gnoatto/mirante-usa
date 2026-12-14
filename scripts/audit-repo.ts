import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

function walkFiles(dir: string, exts: string[]): string[] {
  const results: string[] = [];
  if (!existsSync(dir)) return results;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (["node_modules", ".git", ".astro", "dist", ".worktrees"].includes(entry.name)) continue;
      results.push(...walkFiles(full, exts));
    } else if (exts.some((e) => entry.name.endsWith(e))) {
      results.push(full);
    }
  }
  return results;
}

function runIcmWalkTest(): string[] {
  const errors: string[] = [];

  // 1. AGENTS.md < 80 lines & has Do NOT load / ## Check
  const agentsPath = join(process.cwd(), "AGENTS.md");
  if (!existsSync(agentsPath)) {
    errors.push("Missing AGENTS.md");
  } else {
    const lines = readFileSync(agentsPath, "utf8").split(/\r?\n/);
    if (lines.length >= 80) errors.push(`AGENTS.md too long (${lines.length}L >= 80L)`);
    const text = lines.join("\n");
    if (!text.includes("Do NOT load:")) errors.push("AGENTS.md missing 'Do NOT load:'");
    if (!text.includes("## Check")) errors.push("AGENTS.md missing '## Check'");
  }

  // 2. All 5 docs/*/CONTEXT.md < 120 lines & have Do NOT load / ## Check
  for (const area of ["ops", "analytics", "design", "presentations", "meetings"]) {
    const p = join(process.cwd(), "docs", area, "CONTEXT.md");
    if (!existsSync(p)) {
      errors.push(`Missing docs/${area}/CONTEXT.md`);
      continue;
    }
    const lines = readFileSync(p, "utf8").split(/\r?\n/);
    if (lines.length >= 120) errors.push(`docs/${area}/CONTEXT.md too long (${lines.length}L >= 120L)`);
    const text = lines.join("\n");
    if (!text.includes("Do NOT load:")) errors.push(`docs/${area}/CONTEXT.md missing 'Do NOT load:'`);
    if (!text.includes("## Check")) errors.push(`docs/${area}/CONTEXT.md missing '## Check'`);
  }

  // 3. Zero tracked references to docs/private/, zero lenis, zero .scrub-word
  const srcFiles = walkFiles(join(process.cwd(), "src"), [".ts", ".tsx", ".astro", ".css"]);
  for (const f of srcFiles) {
    const content = readFileSync(f, "utf8");
    if (content.includes("docs/private/")) errors.push(`Banned docs/private/ reference in ${f}`);
    if (/from\s+["']lenis["']/.test(content)) errors.push(`Banned lenis import in ${f}`);
    if (content.includes(".scrub-word")) errors.push(`Banned .scrub-word in ${f}`);
  }

  return errors;
}

function runCmd(cmd: string[]): void {
  const proc = Bun.spawnSync(cmd, {
    cwd: process.cwd(),
    stdout: "inherit",
    stderr: "inherit",
  });
  if (proc.exitCode !== 0) {
    throw new Error(`Command failed (${proc.exitCode}): ${cmd.join(" ")}`);
  }
}

console.log("[audit] 1/4 Running icm_walk_test...");
const icmErrors = runIcmWalkTest();
if (icmErrors.length > 0) {
  console.error("[audit] icm_walk_test FAILED:\n" + icmErrors.map((e) => `  - ${e}`).join("\n"));
  process.exit(1);
}
console.log("[audit] icm_walk_test PASSED.");

console.log("[audit] 2/4 Running astro check...");
runCmd([process.execPath, "run", "check"]);

console.log("[audit] 3/4 Running bun test...");
runCmd([process.execPath, "test"]);

console.log("[audit] 4/4 Running astro build...");
runCmd([process.execPath, "run", "build"]);

console.log("[audit] ALL GATES PASSED (exit 0).");
