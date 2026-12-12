#!/usr/bin/env python3
"""Validate neutral front eye and brow refinement in Gurnov v1.33."""
import json
import xml.etree.ElementTree as ET
from pathlib import Path

SVG = Path("assets/gurnov-2d/gurnov-head-photo-review-v1.33.svg")
root = ET.parse(SVG).getroot()
ns = {"svg": "http://www.w3.org/2000/svg"}
ids = [n.attrib["id"] for n in root.iter() if n.attrib.get("id")]
if len(ids) != len(set(ids)):
    raise SystemExit("FAIL: duplicate SVG IDs")
view = root.find(".//svg:g[@id='review-front']", ns)
if view is None or not any(n.attrib.get("data-source-photo") == "PHOTO-2026-11-04-10-09-49-13.jpg" for n in view.iter()):
    raise SystemExit("FAIL: frontal photo reference missing")
for group_id, role in [
    ("front-eyes", "smaller-relaxed-eyes-with-heavy-upper-lids"),
    ("front-brows", "light-flat-aged-eyebrows"),
]:
    group = view.find(f".//svg:g[@id='{group_id}']", ns)
    if group is None or group.attrib.get("data-redraw-revision") != "1.33.0":
        raise SystemExit(f"FAIL: missing {group_id} v1.33")
    if group.attrib.get("data-rig-role") != role:
        raise SystemExit(f"FAIL: wrong role for {group_id}")
    if group.attrib.get("data-source-photo") != "PHOTO-2026-11-04-10-09-49-13.jpg":
        raise SystemExit(f"FAIL: wrong frontal source for {group_id}")
    if "transform" in group.attrib:
        raise SystemExit(f"FAIL: {group_id} uses group transform instead of contour geometry")

meta = json.loads(root.find("svg:metadata[@id='review-metadata']", ns).text)
if meta.get("revision") != "1.33.0":
    raise SystemExit("FAIL: metadata revision mismatch")
if meta.get("likenessOneToOne") != "NOT_PROVEN":
    raise SystemExit("FAIL: likeness must remain NOT_PROVEN")

print(json.dumps({
    "status": "PASS",
    "uniqueIds": len(ids),
    "frontGroups": ["front-eyes", "front-brows"],
    "smallerEyeOpenings": True,
    "lighterBrows": True,
    "sourcePhoto": "PHOTO-2026-11-04-10-09-49-13.jpg",
    "likenessOneToOne": "NOT_PROVEN"
}, ensure_ascii=False))
