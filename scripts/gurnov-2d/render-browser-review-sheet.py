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

# A second, larger sheet makes the hand/torso silhouette legible on mobile.
# These are still discrete Chromium screenshots, never a claim of continuous video.
closeup_names = [
    "gurnov-side-stretch-left-bend.png",
    "gurnov-side-stretch-right-bend.png",
    "gurnov-arm-stretch-raised.png",
    "gurnov-pointing-point.png",
    "gurnov-victory-celebrate.png",
    "gurnov-goodbye-wave-three.png",
]
closeups = [source / name for name in closeup_names if (source / name).is_file()]
if closeups:
    closeup_w, closeup_h = 360, 650
    closeup_columns = 2
    closeup_rows = math.ceil(len(closeups) / closeup_columns)
    detail = Image.new("RGB", (closeup_w * closeup_columns, closeup_h * closeup_rows), "#eef2f5")
    detail_draw = ImageDraw.Draw(detail)
    for index, path in enumerate(closeups):
        frame = Image.open(path).convert("RGBA")
        frame.thumbnail((closeup_w - 14, closeup_h - 48), Image.Resampling.LANCZOS)
        col, row = index % closeup_columns, index // closeup_columns
        x = col * closeup_w + (closeup_w - frame.width) // 2
        y = row * closeup_h + 38
        detail.paste(frame, (x, y), frame)
        label = path.stem.removeprefix("gurnov-").replace("-", " ")
        detail_draw.text((col * closeup_w + 8, row * closeup_h + 10), label, fill="#172033", font=font)
    detail_path = output.with_name("gurnov-gesture-closeups.png")
    detail.save(detail_path, format="PNG", optimize=True)
    detail_raw = detail_path.read_bytes()
    print(json.dumps({
        "status": "PASS",
        "output": str(detail_path),
        "bytes": len(detail_raw),
        "sha256": hashlib.sha256(detail_raw).hexdigest(),
        "frameCount": len(closeups),
        "frames": [path.name for path in closeups],
        "note": "Enlarged static Chromium contact sheet for visual review, not a rendered video."
    }, ensure_ascii=False))
    detail_encoded = base64.b64encode(detail_raw).decode("ascii")
    print("GURNOV_GESTURE_CLOSEUPS_BASE64_BEGIN")
    for offset in range(0, len(detail_encoded), 4000):
        print("GURNOV_GESTURE_CLOSEUPS_B64:" + detail_encoded[offset:offset + 4000])
    print("GURNOV_GESTURE_CLOSEUPS_BASE64_END")

