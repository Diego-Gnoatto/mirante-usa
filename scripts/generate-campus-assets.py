#!/usr/bin/env python3
"""
Resumable campus reference fetcher + gflow image i2i generator for NicheEdu Brasil.
Usage:
  python scripts/generate-campus-assets.py --refs-only
  python scripts/generate-campus-assets.py
"""

import argparse
import json
import os
import re
import subprocess
import sys
import time
import urllib.parse
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parent.parent
MANIFEST_PATH = ROOT / "scripts" / "campus-assets-manifest.json"
REFS_DIR = ROOT / "tmp" / "campus-refs"
OUT_DIR = ROOT / "public" / "images" / "universities"
GFLOW_EXE = Path(os.environ.get("USERPROFILE", "")) / ".gflow-venv" / "Scripts" / "gflow.exe"

HEADERS = {
    "User-Agent": "NicheEduBrasilAssetPipeline/1.0 (contact@nicheedu.local)"
}

BAD_NAME_TOKENS = (
    "logo",
    "seal",
    "coat_of_arms",
    "crest",
    "wordmark",
    "flag",
    "map",
    "locator",
    "signature",
    "emblem",
    "icon",
    "svg",
    "protest",
    "activist",
    "truck",
    "sanitation",
    "mascot",
    "neon",
    "berlin_wall",
    "hong_kong",
    "chabad",
)


def is_good_campus_image(title: str, info: dict) -> bool:
    mime = (info.get("mime") or "").lower()
    if mime not in ("image/jpeg", "image/png", "image/webp"):
        return False
    width = info.get("width") or 0
    height = info.get("height") or 0
    if width < 600 or height < 350:
        return False
    lower_title = title.lower()
    if any(tok in lower_title for tok in BAD_NAME_TOKENS):
        return False
    return True


def search_wikimedia_commons(query: str) -> tuple[str, str, str] | None:
    """Return (image_url, source_page_url, landmark_title) from Wikimedia Commons."""
    url = "https://commons.wikimedia.org/w/api.php"
    params = {
        "action": "query",
        "generator": "search",
        "gsrsearch": query,
        "gsrnamespace": "6",
        "gsrlimit": "10",
        "prop": "imageinfo",
        "iiprop": "url|mime|size",
        "iiurlwidth": "1280",
        "format": "json",
    }
    try:
        r = httpx.get(url, params=params, headers=HEADERS, timeout=15, follow_redirects=True)
        if r.status_code != 200:
            return None
        pages = (r.json().get("query") or {}).get("pages") or {}
        # Sort by index so highest relevance comes first
        ordered = sorted(pages.values(), key=lambda p: p.get("index", 999))
        for page in ordered:
            title = page.get("title", "")
            infos = page.get("imageinfo") or []
            if not infos:
                continue
            info = infos[0]
            if not is_good_campus_image(title, info):
                continue
            dl_url = info.get("thumburl") or info.get("url")
            src_url = info.get("descriptionurl") or dl_url
            if dl_url:
                clean_landmark = re.sub(r"^File:", "", title)
                clean_landmark = re.sub(r"\.[a-zA-Z0-9]+$", "", clean_landmark).replace("_", " ")
                return dl_url, src_url, clean_landmark[:120]
    except Exception:
        return None
    return None


def search_wikipedia_media(inst_name: str) -> tuple[str, str, str] | None:
    """Fallback: search Wikipedia article for the university and pick a campus photo."""
    try:
        s = httpx.get(
            "https://en.wikipedia.org/w/api.php",
            params={
                "action": "opensearch",
                "search": inst_name,
                "limit": "1",
                "namespace": "0",
                "format": "json",
            },
            headers=HEADERS,
            timeout=15,
            follow_redirects=True,
        )
        if s.status_code != 200:
            return None
        data = s.json()
        titles = data[1] if len(data) > 1 else []
        if not titles:
            return None
        wiki_title = urllib.parse.quote(titles[0].replace(" ", "_"), safe="")
        m = httpx.get(
            f"https://en.wikipedia.org/api/rest_v1/page/media-list/{wiki_title}",
            headers=HEADERS,
            timeout=15,
            follow_redirects=True,
        )
        if m.status_code != 200:
            return None
        for item in m.json().get("items") or []:
            if item.get("type") != "image":
                continue
            title = item.get("title", "")
            lower_title = title.lower()
            if any(tok in lower_title for tok in BAD_NAME_TOKENS):
                continue
            srcset = item.get("srcset") or []
            best = srcset[-1]["src"] if srcset else None
            if not best:
                continue
            if best.startswith("//"):
                best = "https:" + best
            if not any(best.lower().endswith(ext) for ext in (".jpg", ".jpeg", ".png")):
                # Thumbnails of jpg/png often end with .jpg or .png
                if ".jpg" not in best.lower() and ".png" not in best.lower():
                    continue
            clean_landmark = re.sub(r"^File:", "", title)
            clean_landmark = re.sub(r"\.[a-zA-Z0-9]+$", "", clean_landmark).replace("_", " ")
            return best, f"https://en.wikipedia.org/wiki/{wiki_title}", clean_landmark[:120]
    except Exception:
        return None
    return None


def download_image(url: str, dest_base: Path) -> Path | None:
    try:
        r = httpx.get(url, headers=HEADERS, timeout=25, follow_redirects=True)
        if r.status_code != 200 or len(r.content) < 15_000:
            return None
        ct = (r.headers.get("content-type") or "").lower()
        ext = ".png" if "png" in ct or url.lower().endswith(".png") else ".jpg"
        dest = dest_base.with_suffix(ext)
        dest.write_bytes(r.content)
        return dest
    except Exception:
        return None


def save_manifest(manifest: list[dict]) -> None:
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")


def fetch_all_refs(manifest: list[dict], limit: int | None = None) -> None:
    REFS_DIR.mkdir(parents=True, exist_ok=True)
    processed = 0
    for item in manifest:
        if item.get("ref_path") and (ROOT / item["ref_path"]).exists():
            continue
        if limit is not None and processed >= limit:
            break
        name = item["inst_name"]
        slug = item["slug"]
        queries = [
            f"{name} campus",
            f"{name} building",
            f"{name}",
        ]
        found = search_wikipedia_media(name)
        if not found:
            for q in queries:
                found = search_wikimedia_commons(q)
                if found:
                    break

        if found:
            dl_url, src_url, landmark = found
            saved = download_image(dl_url, REFS_DIR / slug)
            if saved:
                item["ref_path"] = str(saved.relative_to(ROOT)).replace("\\", "/")
                item["ref_source"] = src_url
                item["landmark"] = landmark
                item["error"] = None
                print(f"[REF OK] {slug} -> {landmark}")
            else:
                item["error"] = f"Failed to download ref from {dl_url}"
                print(f"[REF ERR] {slug}: download failed")
        else:
            item["error"] = "No Wikimedia/Wikipedia campus image found"
            print(f"[REF MISS] {slug}: no image found")

        save_manifest(manifest)
        processed += 1
        time.sleep(0.4)


def generate_images(manifest: list[dict], limit: int | None = None, jitter_s: float = 2.5) -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    if not GFLOW_EXE.exists():
        print(f"ERROR: gflow.exe not found at {GFLOW_EXE}", file=sys.stderr)
        sys.exit(1)

    generated = 0
    for item in manifest:
        out_rel = item["output_path"]
        out_abs = ROOT / out_rel
        if item.get("status") == "done" and out_abs.exists() and out_abs.stat().st_size > 20_000:
            continue
        if limit is not None and generated >= limit:
            break

        ref_rel = item.get("ref_path")
        if not ref_rel or not (ROOT / ref_rel).exists():
            print(f"[SKIP] {item['slug']}: missing ref_path")
            continue

        landmark = item.get("landmark") or f"{item['inst_name']} main campus"
        prompt = (
            f"Editorial architectural photography of {item['inst_name']} campus featuring {landmark} "
            f"in {item['city']}, {item['state_abbr']}, faithfully preserving the real building proportions "
            f"and architectural details from the reference image, bathed in warm golden morning sunlight, "
            f"lush emerald green trees, crisp 35mm lens, shallow depth of field, natural color grading "
            f"with deep forest green and warm ivory tones, no text, no watermarks, no logos"
        )

        cmd = [
            str(GFLOW_EXE),
            "image",
            "i2i",
            prompt,
            "--ref",
            str(ROOT / ref_rel),
            "--model",
            "nano2",
            "--aspect",
            "16:9",
            "--out-file",
            str(out_abs),
            "--json",
        ]

        print(f"[GEN] {item['slug']} ({landmark})...")
        proc = subprocess.run(cmd, capture_output=True, text=True, cwd=str(ROOT))
        # gflow writes warnings to stderr/stdout; parse JSON object from stdout
        stdout = proc.stdout.strip()
        parsed = None
        if "{" in stdout:
            try:
                parsed = json.loads(stdout[stdout.index("{") :])
            except Exception:
                parsed = None

        if parsed and parsed.get("status") == "ok" and out_abs.exists() and out_abs.stat().st_size > 20_000:
            item["status"] = "done"
            item["error"] = None
            img_info = (parsed.get("images") or [{}])[0]
            item["media_name"] = img_info.get("media_name")
            print(f"[GEN OK] {item['slug']} -> {out_rel} ({out_abs.stat().st_size // 1024} KB)")
        else:
            err_msg = (proc.stderr or stdout or f"exit {proc.returncode}")[-400:]
            item["status"] = "error"
            item["error"] = err_msg
            print(f"[GEN ERR] {item['slug']}: {err_msg}")

        save_manifest(manifest)
        generated += 1
        time.sleep(jitter_s)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--refs-only", action="store_true")
    parser.add_argument("--limit", type=int, default=None)
    parser.add_argument("--jitter", type=float, default=2.5)
    args = parser.parse_args()

    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    fetch_all_refs(manifest, limit=args.limit if args.refs_only else None)
    if not args.refs_only:
        generate_images(manifest, limit=args.limit, jitter_s=args.jitter)

    done = sum(1 for m in manifest if m.get("status") == "done")
    refs = sum(1 for m in manifest if m.get("ref_path"))
    print(f"Summary: refs={refs}/{len(manifest)}, generated={done}/{len(manifest)}")


if __name__ == "__main__":
    main()
