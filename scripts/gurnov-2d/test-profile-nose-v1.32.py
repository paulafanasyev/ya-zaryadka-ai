#!/usr/bin/env python3
"""Validate the non-hooked profile nose tips for Gurnov v1.32."""
import json
import xml.etree.ElementTree as ET
from pathlib import Path

SVG = Path("assets/gurnov-2d/gurnov-head-photo-review-v1.32.svg")
root = ET.parse(SVG).getroot()
ns = {"svg": "http://www.w3.org/2000/svg"}
ids = [n.attrib["id"] for n in root.iter() if n.attrib.get("id")]
if len(ids) != len(set(ids)):
    raise SystemExit("FAIL: duplicate SVG IDs")
expected = {
    "review-left-profile": ("left-profile-nose", "PHOTO-2026-11-04-10-09-49-4.jpg",
        "M351 116 C346 128 340 136 332 139 C330 140 327 140 326 139"),
    "review-right-profile": ("right-profile-nose", "PHOTO-2026-11-04-10-09-49-12.jpg",
        "M414 119 C418 129 424 136 439 139 C443 140 446 140 448 139"),
}
for view_id, (group_id, source, expected_path) in expected.items():
    view = root.find(f".//svg:g[@id='{view_id}']", ns)
    group = view.find(f".//svg:g[@id='{group_id}']", ns) if view is not None else None
    if group is None:
        raise SystemExit(f"FAIL: missing {group_id}")
    if group.attrib.get("data-redraw-revision") != "1.32.0":
        raise SystemExit(f"FAIL: wrong revision for {group_id}")
    if group.attrib.get("data-source-photo") != source:
        raise SystemExit(f"FAIL: wrong source photo for {group_id}")
    paths = group.findall("svg:path", ns)
    if not paths or paths[0].attrib.get("d") != expected_path:
        raise SystemExit(f"FAIL: straight nose tip contour mismatch in {group_id}")
    if "transform" in group.attrib:
        raise SystemExit(f"FAIL: unreviewed group transform in {group_id}")

meta = json.loads(root.find("svg:metadata[@id='review-metadata']", ns).text)
if meta.get("revision") != "1.32.0" or meta.get("likenessOneToOne") != "NOT_PROVEN":
    raise SystemExit("FAIL: review metadata status mismatch")
if meta.get("productionIntegrated") is not False:
    raise SystemExit("FAIL: profile candidate must remain isolated")

print(json.dumps({
    "status": "PASS",
    "uniqueIds": len(ids),
    "noseViews": list(expected),
    "hookReturnCurvesRemoved": True,
    "likenessOneToOne": "NOT_PROVEN"
}, ensure_ascii=False))
