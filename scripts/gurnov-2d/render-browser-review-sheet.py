#!/usr/bin/env python3
"""Compose browser-captured greeting animation frames and emit a log-safe PNG."""
import base64
import hashlib
import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

source = Path(sys.argv[1])
output = Path(sys.argv[2])
labels = ["rest", "raised", "hold", "outward-pulse"]
images = []
for label in labels:
    frame = Image.open(source / ("gurnov-greeting-" + label + ".png")).convert("RGBA")
    images.append((label, frame))

cell_w = max(image.width for _, image in images)
cell_h = max(image.height for _, image in images) + 28
sheet = Image.new("RGB", (cell_w * 2, cell_h * 2), "white")
draw = ImageDraw.Draw(sheet)
font = ImageFont.load_default()
for index, (label, frame) in enumerate(images):
    col, row = index % 2, index // 2
    x = col * cell_w + (cell_w - frame.width) // 2
    y = row * cell_h + 24
    sheet.paste(frame, (x, y), frame)
    draw.text((col * cell_w + 10, row * cell_h + 5), label, fill="#172033", font=font)

output.parent.mkdir(parents=True, exist_ok=True)
sheet.save(output, format="PNG", optimize=True)
raw = output.read_bytes()
assert len(raw) > 10000, "Unexpectedly small browser review image: " + str(len(raw))
print(json.dumps({
    "status": "PASS",
    "output": str(output),
    "bytes": len(raw),
    "sha256": hashlib.sha256(raw).hexdigest(),
    "source": "real Chromium screenshots at paused CSSAnimation.currentTime samples"
}, ensure_ascii=False))
encoded = base64.b64encode(raw).decode("ascii")
print("GURNOV_BROWSER_REVIEW_BASE64_BEGIN")
for offset in range(0, len(encoded), 4000):
    print("GURNOV_BROWSER_REVIEW_B64:" + encoded[offset:offset + 4000])
print("GURNOV_BROWSER_REVIEW_BASE64_END")
