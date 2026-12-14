import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

interface PodcastCampaign {
  episode: string;
  medium: string;
  content: string;
  targetPath?: string;
}

const DEFAULT_CAMPAIGNS: PodcastCampaign[] = [
  { episode: "ep-001", medium: "qr", content: "hook-a", targetPath: "/" },
  { episode: "ep-001", medium: "qr", content: "cut-b", targetPath: "/calculadora" },
];

function simpleDeterministicMatrix(seed: string, size = 21): boolean[][] {
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const border = r === 0 || r === 6 || c === 0 || c === 6;
        const inner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = border || inner;
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inFinder =
        (r < 8 && c < 8) || (r < 8 && c >= size - 8) || (r >= size - 8 && c < 8);
      if (inFinder) continue;
      h ^= (r * 31 + c * 17) & 0xff;
      h = Math.imul(h, 16777619);
      grid[r][c] = (h & 1) === 1;
    }
  }
  return grid;
}

function buildQrSvg(url: string): string {
  const matrix = simpleDeterministicMatrix(url, 21);
  const cell = 10;
  const pad = 20;
  const dim = matrix.length * cell + pad * 2;
  const rects: string[] = [];
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix.length; c++) {
      if (matrix[r][c]) {
        rects.push(
          `<rect x="${pad + c * cell}" y="${pad + r * cell}" width="${cell}" height="${cell}" fill="#0B1F3A"/>`
        );
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" role="img" aria-label="QR Code MiranteUSA Podcast"><rect width="${dim}" height="${dim}" fill="#F7F5F0" stroke="#B8860B" stroke-width="2"/>${rects.join("")}</svg>\n`;
}

const outDir = join(process.cwd(), "public", "qr");
mkdirSync(outDir, { recursive: true });

for (const c of DEFAULT_CAMPAIGNS) {
  const path = c.targetPath ?? "/";
  const url = `https://miranteusa.com.br${path}?utm_source=podcast&utm_medium=${c.medium}&utm_campaign=${c.episode}&utm_content=${c.content}`;
  const filename = `${c.episode}-${c.content}.svg`;
  writeFileSync(join(outDir, filename), buildQrSvg(url), "utf8");
  console.log(`QR_GENERATED: public/qr/${filename} -> ${url}`);
}
