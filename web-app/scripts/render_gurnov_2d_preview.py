#!/usr/bin/env python3
"""Render the committed SVG puppet and isolate its actual head group for visual review."""
import argparse
import base64
import copy
import gzip
from pathlib import Path
import xml.etree.ElementTree as ET

import cairosvg
from PIL import Image


SVG_NS = "http://www.w3.org/2000/svg"
ET.register_namespace("", SVG_NS)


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
    full_path = args.output / "gurnov-puppet-full.png"
    cairosvg.svg2png(
        bytestring=svg_bytes,
        write_to=str(full_path),
        output_width=round(width * scale),
        output_height=round(height * scale),
    )
    (args.output / "gurnov-puppet.svg").write_bytes(svg_bytes)

    head = root.find(".//*[@id='head']")
    neck = root.find(".//*[@id='neck']")
    if head is None:
        raise SystemExit("SVG has no #head group")
    head_root = ET.Element(root.tag, dict(root.attrib))
    for child in root:
        if child.tag.endswith("defs") or child.tag.endswith("style"):
            head_root.append(copy.deepcopy(child))
    if neck is not None:
        head_root.append(copy.deepcopy(neck))
    head_root.append(copy.deepcopy(head))

    head_canvas_path = args.output / "gurnov-puppet-head-canvas.png"
    head_svg_canvas = ET.tostring(head_root, encoding="utf-8", xml_declaration=True)
    cairosvg.svg2png(
        bytestring=head_svg_canvas,
        write_to=str(head_canvas_path),
        output_width=round(width * 3),
        output_height=round(height * 3),
    )
    rendered_head = Image.open(head_canvas_path).convert("RGBA")
    alpha_box = rendered_head.getchannel("A").getbbox()
    if alpha_box is None:
        raise SystemExit("Head and neck layers rendered fully transparent")
    left, top, right, bottom = alpha_box
    pad = 18
    crop_box = (
        max(0, left - pad),
        max(0, top - pad),
        min(rendered_head.width, right + pad),
        min(rendered_head.height, bottom + pad),
    )
    head_png = args.output / "gurnov-puppet-head.png"
    rendered_head.crop(crop_box).save(head_png)

    crop_x = x0 + crop_box[0] / 3
    crop_y = y0 + crop_box[1] / 3
    crop_w = (crop_box[2] - crop_box[0]) / 3
    crop_h = (crop_box[3] - crop_box[1]) / 3
    head_root.attrib["viewBox"] = f"{crop_x:g} {crop_y:g} {crop_w:g} {crop_h:g}"
    head_root.attrib["width"] = str(round(crop_w * 3))
    head_root.attrib["height"] = str(round(crop_h * 3))
    head_svg = args.output / "gurnov-puppet-head.svg"
    head_svg.write_bytes(ET.tostring(head_root, encoding="utf-8", xml_declaration=True))
    (args.output / "gurnov-puppet-head.png.b64").write_text(
        base64.b64encode(head_png.read_bytes()).decode("ascii"),
        encoding="ascii",
    )

    path_count = len(root.findall(".//{" + SVG_NS + "}path"))
    layer_ids = [
        "pelvis", "torso", "neck", "head",
        "arm_left_upper", "arm_right_upper", "arm_left_forearm", "arm_right_forearm",
        "hand_left", "hand_right", "leg_left_thigh", "leg_right_thigh",
        "leg_left_shin", "leg_right_shin", "foot_left", "foot_right", "static_detail",
    ]
    missing = [name for name in layer_ids if root.find(".//*[@id='" + name + "']") is None]
    if missing:
        raise SystemExit("Missing rig layers: " + ", ".join(missing))
    head_paths = len(head.findall(".//{" + SVG_NS + "}path"))
    print("Rendered vector rig: paths=" + str(path_count) + ", layers=" + str(len(layer_ids)))
    print("Head layer paths: " + str(head_paths) + "; alpha crop: " + str(crop_box))
    print("Full preview: " + str(full_path))
    print("Head preview: " + str(head_png))


if __name__ == "__main__":
    main()
