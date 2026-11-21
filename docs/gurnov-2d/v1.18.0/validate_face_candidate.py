#!/usr/bin/env python3
from pathlib import Path
import sys
import xml.etree.ElementTree as ET

repo_root = Path(__file__).resolve().parents[4]
default_svg = repo_root / "web-app" / "assets" / "champions" / "gurnov-puppet-head-v1.18.0-candidate.svg"
svg_path = Path(sys.argv[1]) if len(sys.argv) > 1 else default_svg
root = ET.parse(svg_path).getroot()
ns = {"svg": "http://www.w3.org/2000/svg"}
assert root.tag == "{http://www.w3.org/2000/svg}svg", "root must be SVG"
assert root.attrib.get("viewBox") == "319.667 28 129 227", "viewBox changed"
group = root.find(".//svg:g[@id='head']", ns)
assert group is not None, "head group missing"
assert group.attrib.get("data-pivot") == "381,194", "pivot changed"
assert group.attrib.get("data-face-revision") == "1.18.0", "candidate revision mismatch"
assert group.attrib.get("data-source-photo") == "1000076531.jpg", "source reference mismatch"
assert group.attrib.get("data-face-geometry") == "photo-calibrated-width,longer-nose,neutral-mouth,fuller-chin-beard"
paths = root.findall(".//svg:path", ns)
assert len(paths) == 30, f"expected 30 paths, got {len(paths)}"
assert all(p.attrib.get("d") for p in paths), "empty path geometry"
assert not root.findall(".//svg:image", ns) and not root.findall(".//svg:foreignObject", ns), "raster/foreignObject not allowed"
assert not root.findall(".//svg:video", ns), "video not allowed"
ids = [el.attrib["id"] for el in root.iter() if "id" in el.attrib]
assert len(ids) == len(set(ids)), "duplicate SVG IDs"
refs = {g.attrib["id"] for g in root.findall(".//svg:linearGradient", ns)}
assert refs == {"gurnov-v112-skin", "gurnov-v112-hair", "gurnov-v112-beard"}, "gradient set mismatch"
for el in root.iter():
    for attr in ("fill", "stroke"):
        value = el.attrib.get(attr, "")
        if value.startswith("url(#"):
            assert value[5:-1] in refs, f"unresolved gradient {value}"
    assert not any(k in el.attrib for k in ("href", "{http://www.w3.org/1999/xlink}href")), "external reference forbidden"
print(f"PASS: {svg_path.name}; 30 paths; 3 gradients; local-only SVG; pivot 381,194")