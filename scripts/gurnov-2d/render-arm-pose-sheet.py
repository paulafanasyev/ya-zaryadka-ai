#!/usr/bin/env python3
"""Render static sampled poses for visual joint review; this is not an animation render."""
import base64
import hashlib
import io
import json
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

import cairosvg
from PIL import Image, ImageDraw, ImageFont

SOURCE = Path("assets/gurnov-2d/gurnov_2d_rig.svg")
OUTPUT = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("gurnov-arm-pose-sheet.png")
POSES = [
    ("greeting: +126 / -126", "greeting", 126, -126),
    ("greeting: -126 / +126", "greeting", -126, 126),
    ("greeting: +126 / +126", "greeting", 126, 126),
    ("greeting: -126 / -126", "greeting", -126, -126),
]
CELL_W, CELL_H = 270, 475
AVATAR_W, AVATAR_H = 250, 452
SHEET_W, SHEET_H = CELL_W * 2, CELL_H * 2

if not SOURCE.is_file():
    raise SystemExit(f"FAIL: missing SVG source: {SOURCE}")

sheet = Image.new("RGB", (SHEET_W, SHEET_H), "white")
draw = ImageDraw.Draw(sheet)
font = ImageFont.load_default()

for index, (label, scene, left_angle, right_angle) in enumerate(POSES):
    root = ET.parse(SOURCE).getroot()
    if root.get("viewBox") != "0 0 420 760":
        raise SystemExit("FAIL: unexpected SVG viewBox")
    root.set("data-scene", scene)
    # Test whether the torso's current paint order is masking raised sleeves.
    # This changes only the diagnostic copy, never the canonical SVG source.
    if scene == "greeting":
        upper = next((node for node in root.iter() if node.get("id") == "upperBody"), None)
        if upper is None:
            raise SystemExit("FAIL: missing upperBody assembly")
        children = {node.get("id"): node for node in list(upper) if node.get("id")}
        required = ("neck", "torso", "leftArm", "rightArm", "head")
        if any(name not in children for name in required):
            raise SystemExit("FAIL: greeting depth-test layers are incomplete")
        for child in list(upper):
            upper.remove(child)
        for name in required:
            upper.append(children[name])
    nodes = {node.get("id"): node for node in root.iter() if node.get("id")}
    for node_id, angle, pivot in (
        ("leftArm", left_angle, (143, 224)),
        ("rightArm", right_angle, (277, 224)),
    ):
        node = nodes.get(node_id)
        if node is None:
            raise SystemExit(f"FAIL: missing articulated group {node_id}")
        # Mirror the live CSS animation mechanism: the stylesheet owns
        # transform-box and transform-origin in SVG viewBox coordinates.
        if angle:
            node.set("style", f"transform: rotate({angle}deg)")
        else:
            node.attrib.pop("style", None)
        node.attrib.pop("transform", None)

    svg_bytes = ET.tostring(root, encoding="utf-8", xml_declaration=True)
    png_bytes = cairosvg.svg2png(
        bytestring=svg_bytes,
        output_width=AVATAR_W,
        output_height=AVATAR_H,
    )
    avatar = Image.open(io.BytesIO(png_bytes)).convert("RGBA")

    column, row = index % 2, index // 2
    x = column * CELL_W + (CELL_W - AVATAR_W) // 2
    y = row * CELL_H + 22
    sheet.paste(avatar, (x, y), avatar)
    draw.text((column * CELL_W + 12, row * CELL_H + 5), label, fill="#172033", font=font)

OUTPUT.parent.mkdir(parents=True, exist_ok=True)
sheet.save(OUTPUT, format="PNG", optimize=True)
raw = OUTPUT.read_bytes()
if len(raw) < 10000:
    raise SystemExit(f"FAIL: rendered pose sheet is unexpectedly small: {len(raw)} bytes")

print(json.dumps({
    "status": "PASS",
    "output": str(OUTPUT),
    "bytes": len(raw),
    "sha256": hashlib.sha256(raw).hexdigest(),
    "poses": [{"label": p[0], "scene": p[1], "leftArmDegrees": p[2], "rightArmDegrees": p[3]} for p in POSES],
    "renderMode": "static CSS transform samples using live SVG viewBox pivot rules; keyframe interpolation is not rendered"
}, ensure_ascii=False))

# Artifact upload may be blocked by the repository's Actions storage quota.
# Emit the small review image in bounded log chunks so it remains retrievable.
encoded = base64.b64encode(raw).decode("ascii")
print("GURNOV_POSE_SHEET_BASE64_BEGIN")
for offset in range(0, len(encoded), 4000):
    print("GURNOV_POSE_SHEET_B64:" + encoded[offset:offset + 4000])
print("GURNOV_POSE_SHEET_BASE64_END")
