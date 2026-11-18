#!/usr/bin/env python3
"""Render the committed SVG puppet for visual review; no raster image is used at runtime."""
import argparse
import base64
import gzip
from pathlib import Path
import xml.etree.ElementTree as ET

import cairosvg
from PIL import Image


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()

    encoded = args.input.read_text(encoding="ascii").strip()
    svg_bytes = gzip.decompress(base64.b64decode(encoded, validate=True))
    root = ET.fromstring(svg_bytes)
    view_box = [float(value) for value in root.attrib.get("viewBox", "0 0 768 1024").replace(",", " ").split()]
    if len(view_box) != 4:
        raise SystemExit("SVG viewBox must contain four numbers")
    x0, y0, width, height = view_box
    scale = 2.0

    args.output.mkdir(parents=True, exist_ok=True)
    svg_path = args.output / "gurnov-puppet.svg"
    svg_path.write_bytes(svg_bytes)

    full_path = args.output / "gurnov-puppet-full.png"
    cairosvg.svg2png(
        bytestring=svg_bytes,
        write_to=str(full_path),
        output_width=round(width * scale),
        output_height=round(height * scale),
    )

    rendered = Image.open(full_path).convert("RGBA")
    # Head and neck bounds from the 17-layer rig coordinate system.
    head_box = (
        round((x0 + 300) * scale),
        round((y0 + 20) * scale),
        round((x0 + 470) * scale),
        round((y0 + 245) * scale),
    )
    head_path = args.output / "gurnov-puppet-head.png"
    rendered.crop(head_box).save(head_path)

    # A cropped SVG is committed for direct visual inspection; it remains documentation-only.
    ET.register_namespace("", "http://www.w3.org/2000/svg")
    root.attrib["viewBox"] = f"{x0 + 300:g} {y0 + 20:g} 170 225"
    root.attrib["width"] = "680"
    root.attrib["height"] = "900"
    head_svg_path = args.output / "gurnov-puppet-head.svg"
    head_svg_path.write_bytes(ET.tostring(root, encoding="utf-8", xml_declaration=True))
    head_b64_path = args.output / "gurnov-puppet-head.png.b64"
    head_b64_path.write_text(base64.b64encode(head_path.read_bytes()).decode("ascii"), encoding="ascii")

    path_count = len(root.findall(".//{http://www.w3.org/2000/svg}path"))
    layer_ids = [
        "pelvis", "torso", "neck", "head",
        "arm_left_upper", "arm_right_upper", "arm_left_forearm", "arm_right_forearm",
        "hand_left", "hand_right", "leg_left_thigh", "leg_right_thigh",
        "leg_left_shin", "leg_right_shin", "foot_left", "foot_right", "static_detail",
    ]
    missing = [name for name in layer_ids if root.find(".//*[@id='" + name + "']") is None]
    if missing:
        raise SystemExit("Missing rig layers: " + ", ".join(missing))
    print("Rendered vector rig: paths=" + str(path_count) + ", layers=" + str(len(layer_ids)))
    print("Full preview: " + str(full_path))
    print("Head preview: " + str(head_path))


if __name__ == "__main__":
    main()
