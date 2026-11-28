import { readdirSync, renameSync, statSync, unlinkSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import sharp from "sharp";

const DIR = resolve("public/images/universities");
const FFMPEG =
  process.env.FFMPEG_PATH ||
  "C:\\Users\\diego\\.bun\\install\\cache\\@ffmpeg-installer\\win32-x64@4.1.0@@@1\\ffmpeg.exe";

async function main() {
  const jpgs = readdirSync(DIR)
    .filter((f) => f.endsWith(".jpg"))
    .sort();

  let origBytes = 0;
  let jpgBytes = 0;
  let webpBytes = 0;
  let avifBytes = 0;

  for (const file of jpgs) {
    const slug = file.replace(/\.jpg$/, "");
    const jpgPath = join(DIR, file);
    const tmpJpgPath = join(DIR, `${slug}.tmp.jpg`);
    const webpPath = join(DIR, `${slug}.webp`);
    const avifPath = join(DIR, `${slug}.avif`);

    origBytes += statSync(jpgPath).size;

    // 1. ffmpeg: resize width=1200 height=auto (-2 keeps even height) -> JPEG
    const rJpg = spawnSync(
      FFMPEG,
      ["-y", "-i", jpgPath, "-vf", "scale=1200:-2", "-q:v", "4", tmpJpgPath],
      { encoding: "utf-8" }
    );
    if (rJpg.status !== 0) {
      throw new Error(`ffmpeg jpg failed for ${file}: ${rJpg.stderr}`);
    }

    // 2. ffmpeg: resize width=1200 height=auto -> WebP
    const rWebp = spawnSync(
      FFMPEG,
      ["-y", "-i", jpgPath, "-vf", "scale=1200:-2", "-c:v", "libwebp", "-quality", "82", webpPath],
      { encoding: "utf-8" }
    );
    if (rWebp.status !== 0) {
      throw new Error(`ffmpeg webp failed for ${file}: ${rWebp.stderr}`);
    }

    // Replace original jpg with compressed 1200px jpg
    unlinkSync(jpgPath);
    renameSync(tmpJpgPath, jpgPath);

    // 3. sharp: encode 1200px jpg -> AVIF (ffmpeg 4.1 lacks avif muxer)
    await sharp(jpgPath)
      .avif({ quality: 55, effort: 4 })
      .toFile(avifPath);

    jpgBytes += statSync(jpgPath).size;
    webpBytes += statSync(webpPath).size;
    avifBytes += statSync(avifPath).size;

    console.log(
      `[OK] ${slug}: jpg=${Math.round(statSync(jpgPath).size / 1024)}KB webp=${Math.round(
        statSync(webpPath).size / 1024
      )}KB avif=${Math.round(statSync(avifPath).size / 1024)}KB`
    );
  }

  const mb = (b: number) => (b / (1024 * 1024)).toFixed(2);
  console.log(
    `\nCompressed ${jpgs.length} images (1200xauto): orig=${mb(origBytes)}MB -> jpg=${mb(
      jpgBytes
    )}MB | webp=${mb(webpBytes)}MB | avif=${mb(avifBytes)}MB`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
