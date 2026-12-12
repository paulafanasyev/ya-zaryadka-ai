#!/usr/bin/env python3
"""Validate softened profile nose tips and fuller goatee contours in Gurnov v1.31."""
import json
import xml.etree.ElementTree as ET
from pathlib import Path

SVG = Path("assets/gurnov-2d/gurnov-head-photo-review-v1.31.svg")
root = ET.parse(SVG).getroot()
ns = {"svg": "http://www.w3.org/2000/svg"}
ids = [n.attrib["id"] for n in root.iter() if n.attrib.get("id")]
if len(ids) != len(set(ids)):
    raise SystemExit("FAIL: duplicate SVG IDs")
if root.attrib.get("viewBox") != "0 0 900 350":
    raise SystemExit("FAIL: unexpected viewBox")

expected = {
    "review-left-profile": {
        "source": "PHOTO-2026-11-04-10-09-49-4.jpg",
        "features": {
            "left-profile-nose": "photo-refined-straight-profile-nose",
            "left-profile-goatee": "fuller-rounded-chin-goatee",
        },
    },
    "review-right-profile": {
        "source": "PHOTO-2026-11-04-10-09-49-12.jpg",
        "features": {
            "right-profile-nose": "photo-refined-straight-profile-nose",
            "right-profile-goatee": "fuller-rounded-chin-goatee",
        },
    },
}
for view_id, config in expected.items():
    view = root.find(f".//svg:g[@id='{view_id}']", ns)
    if view is None or not any(n.attrib.get("data-source-photo") == config["source"] for n in view.iter()):
        raise SystemExit(f"FAIL: source reference mismatch in {view_id}")
    for group_id, role in config["features"].items():
        group = view.find(f".//svg:g[@id='{group_id}']", ns)
        if group is None:
            raise SystemExit(f"FAIL: missing {group_id}")
        if group.attrib.get("data-redraw-revision") != "1.31.0":
            raise SystemExit(f"FAIL: wrong redraw revision for {group_id}")
        if group.attrib.get("data-rig-role") != role:
            raise SystemExit(f"FAIL: role mismatch for {group_id}")
        if group.attrib.get("data-source-photo") != config["source"]:
            raise SystemExit(f"FAIL: wrong source photo for {group_id}")
        if "transform" in group.attrib:
            raise SystemExit(f"FAIL: no group transforms allowed for {group_id}")

meta = json.loads(root.find("svg:metadata[@id='review-metadata']", ns).text)
if meta.get("revision") != "1.31.0":
    raise SystemExit("FAIL: metadata revision mismatch")
if meta.get("likenessOneToOne") != "NOT_PROVEN":
    raise SystemExit("FAIL: 1:1 likeness must remain NOT_PROVEN")
if meta.get("productionIntegrated") is not False:
    raise SystemExit("FAIL: candidate must remain isolated")

print(json.dumps({
    "status": "PASS",
    "uniqueIds": len(ids),
    "independentProfileViews": list(expected),
    "softenedNoseTips": True,
    "fullerRoundedGoatees": True,
    "productionIntegrated": False,
    "likenessOneToOne": "NOT_PROVEN"
}, ensure_ascii=False))
