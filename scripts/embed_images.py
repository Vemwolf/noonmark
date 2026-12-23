#!/usr/bin/env python3
"""Compress painted art in assets/ and embed as JPEG data URIs in src/assets/images.js.

Keeps index.html a single offline file. Usage: python3 scripts/embed_images.py
"""
import base64
import io
import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
# key -> (source file in assets/, target width, jpeg quality)
SPECS = {
    "backdropDay": ("backdropDay.jpg", 1600, 72),
    "backdropEclipse": ("backdropEclipse.jpg", 1600, 72),
    "artClear": ("artClear.jpg", 880, 78),
    "artGameOver": ("artGameOver.jpg", 880, 78),
    "artVictory": ("artVictory.jpg", 880, 78),
    "artChaptersBanner": ("artChaptersBanner.jpg", 1024, 76),
    "texTravertine": ("texTravertine.jpg", 512, 76),
}


def main() -> None:
    out = {}
    for key, (name, width, quality) in SPECS.items():
        src_path = ROOT / "assets" / name
        if not src_path.exists():
            print(f"{key}: SKIPPED ({name} not found)")
            continue
        im = Image.open(src_path).convert("RGB")
        if im.width != width:
            im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
        buf = io.BytesIO()
        im.save(buf, "JPEG", quality=quality, optimize=True, progressive=True)
        out[key] = "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()
        print(f"{key}: {im.width}x{im.height} {len(buf.getvalue())} bytes")
    target = ROOT / "src" / "assets" / "images.js"
    target.write_text(
        "/**\n * Painted art generated with Gemini image model, compressed JPEG data URIs\n"
        " * so the single-file bundle stays fully offline. Regenerate via scripts/embed_images.py.\n */\n"
        "export const IMAGES = " + json.dumps(out, indent=2) + ";\n"
    )


if __name__ == "__main__":
    main()
