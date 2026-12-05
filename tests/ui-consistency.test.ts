import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

function listAllFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      files.push(...listAllFiles(full));
    } else if (!/\.(jpg|jpeg|png|webp|avif|woff2?|ico)$/i.test(entry)) {
      files.push(full);
    }
  }
  return files;
}

describe("UI consistency, branding, comparator, and animation contracts", () => {
  test("public UI templates do not leak NicheEdu, Niche, or IPEDS strings", () => {
    const publicFiles = [
      "src/layouts/BaseLayout.astro",
      "src/components/profile/ReportCardHeader.astro",
      "src/components/profile/MiranteGradesGrid.astro",
      "src/components/motion/HeroShowcase.tsx",
      "src/components/motion/HomeLiveSimulator.tsx",
      "src/pages/index.astro",
      "src/pages/calculadora/index.astro",
      "src/pages/comparar/index.astro",
      "src/pages/rankings/[category].astro",
      "public/logo-mirante-usa.svg",
    ];

    for (const file of publicFiles) {
      const content = readFileSync(file, "utf-8");
      expect(content).not.toContain("NicheEdu");
      expect(content).not.toContain("IPEDS");
      expect(content).not.toContain("Niche Report Card");
      expect(content).not.toContain("Niche Score");
      expect(content).not.toMatch(/\bNiche\b/);
      expect(content).not.toMatch(/niche\s+(report|score)/i);
    }
  });

  test("comparar/index.astro does not pin the Critério column with position: sticky; left: 0", () => {
    const comparePage = readFileSync("src/pages/comparar/index.astro", "utf-8");
    expect(comparePage).not.toMatch(/\.sticky-col\s*\{[^}]*position:\s*sticky/s);
    expect(comparePage).not.toMatch(/\.sticky-col\s*\{[^}]*left:\s*0/s);
  });

  test("universidade/[slug].astro does not use gsap.from with opacity: 0 (prevents FOUC)", () => {
    const slugPage = readFileSync("src/pages/universidade/[slug].astro", "utf-8");
    expect(slugPage).not.toMatch(/gsap\.from\([^)]*opacity:\s*0/s);
  });

  test("BaseLayout.astro includes accessible mobile menu toggle and drawer", () => {
    const layout = readFileSync("src/layouts/BaseLayout.astro", "utf-8");
    const css = readFileSync("src/styles/global.css", "utf-8");
    expect(layout).toContain('id="mobile-menu-toggle"');
    expect(layout).toContain('aria-controls="mobile-nav-drawer"');
    expect(layout).toContain('id="mobile-nav-drawer"');
    expect(layout).toContain("window.innerWidth >= 1400");
    expect(css).toContain("@media (max-width: 1399px)");
  });

  test("comparar/index.astro keeps th.inst-col as table-cell (no display: flex on th)", () => {
    const comparePage = readFileSync("src/pages/comparar/index.astro", "utf-8");
    expect(comparePage).not.toMatch(/\.inst-col\s*\{[^}]*display:\s*flex/s);
  });

  test("InteractiveFlipDirectory.tsx resolves GSAP Flip safely across CJS and ESM", () => {
    const flipSrc = readFileSync("src/components/motion/InteractiveFlipDirectory.tsx", "utf-8");
    expect(flipSrc).not.toContain("const { Flip } = gsapFlip");
    expect(flipSrc).toContain("if (Flip)");
    expect(flipSrc).toContain("if (Flip && gridRef.current");
  });

  test("zero niche references exist anywhere inside src/ or public/ text files", () => {
    for (const file of [...listAllFiles("src"), ...listAllFiles("public")]) {
      const content = readFileSync(file, "utf-8");
      expect(content.toLowerCase()).not.toContain("niche");
    }
  });
});
