#!/usr/bin/env python3
"""Compose a review contact sheet from real Chromium scene screenshots; this is not a video render."""
import base64
import hashlib
import json
import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps

source = Path(sys.argv[1])
output = Path(sys.argv[2])

# Stable review order. Missing files are allowed when an earlier browser assertion
# intentionally stopped the run; the sheet still includes every captured frame.
preferred = [
    "gurnov-greeting-rest.png",
    "gurnov-greeting-raised.png",
    "gurnov-greeting-hold.png",
    "gurnov-greeting-outward-pulse.png",
    "gurnov-side-stretch-left-bend.png",
    "gurnov-side-stretch-center.png",
    "gurnov-side-stretch-right-bend.png",
    "gurnov-warm-up-shoulder-open.png",
    "gurnov-warm-up-center.png",
    "gurnov-warm-up-shoulder-close.png",
    "gurnov-arm-stretch-raised.png",
    "gurnov-arm-stretch-hold.png",
    "gurnov-arm-stretch-hold-end.png",
    "gurnov-pointing-ready.png",
    "gurnov-pointing-point.png",
    "gurnov-pointing-hold.png",
    "gurnov-victory-raised.png",
    "gurnov-victory-celebrate.png",
    "gurnov-victory-return.png",
    "gurnov-goodbye-wave-one.png",
    "gurnov-goodbye-wave-two.png",
    "gurnov-goodbye-wave-three.png",
    "gurnov-goodbye-wave-four.png",
    "gurnov-goodbye-wave-five.png",
    "gurnov-mobile-preview.png",
]
frames = []
seen = set()
for filename in preferred:
    path = source / filename
    if path.is_file():
        frames.append(path)
        seen.add(path.name)
for path in sorted(source.glob("gurnov-*.png")):
    if path.name not in seen:
        frames.append(path)
        seen.add(path.name)

if not frames:
    raise SystemExit(f"FAIL: no browser screenshots found in {source}")

cell_w = 160
cell_h = 284
columns = 5
rows = math.ceil(len(frames) / columns)
sheet = Image.new("RGB", (cell_w * columns, cell_h * rows), "#eef2f5")
draw = ImageDraw.Draw(sheet)
font = ImageFont.load_default()

for index, path in enumerate(frames):
    frame = Image.open(path).convert("RGBA")
    frame.thumbnail((cell_w - 10, cell_h - 34), Image.Resampling.LANCZOS)
    col, row = index % columns, index // columns
    x = col * cell_w + (cell_w - frame.width) // 2
    y = row * cell_h + 25
    sheet.paste(frame, (x, y), frame)
    label = path.stem.removeprefix("gurnov-").replace("-", " ")
    draw.text((col * cell_w + 5, row * cell_h + 6), label[:26], fill="#172033", font=font)

output.parent.mkdir(parents=True, exist_ok=True)
sheet.save(output, format="PNG", optimize=True)
raw = output.read_bytes()
if len(raw) < 10000:
    raise SystemExit(f"FAIL: unexpectedly small browser review sheet: {len(raw)} bytes")

print(json.dumps({
    "status": "PASS",
    "output": str(output),
    "bytes": len(raw),
    "sha256": hashlib.sha256(raw).hexdigest(),
    "frameCount": len(frames),
    "frames": [path.name for path in frames],
    "renderer": "real Chromium screenshots sampled at CSSAnimation.currentTime",
    "note": "Static contact sheet for visual review only; not a video and does not prove continuous playback."
}, ensure_ascii=False))
encoded = base64.b64encode(raw).decode("ascii")
print("GURNOV_BROWSER_REVIEW_BASE64_BEGIN")
for offset in range(0, len(encoded), 4000):
    print("GURNOV_BROWSER_REVIEW_B64:" + encoded[offset:offset + 4000])
print("GURNOV_BROWSER_REVIEW_BASE64_END")
