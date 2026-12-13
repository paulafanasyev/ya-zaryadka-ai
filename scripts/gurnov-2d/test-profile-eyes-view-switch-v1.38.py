#!/usr/bin/env python3
"""Validate softened, photo-referenced profile eyes and brows in view switch v1.38."""
import json
import xml.etree.ElementTree as ET
from pathlib import Path

SVG = Path("assets/gurnov-2d/gurnov-head-view-switch-review-v1.38.svg")
root = ET.parse(SVG).getroot()
ns = {"svg": "http://www.w3.org/2000/svg"}
ids = [n.attrib["id"] for n in root.iter() if n.attrib.get("id")]
if len(ids) != len(set(ids)):
    raise SystemExit("FAIL: duplicate SVG IDs")
if root.attrib.get("data-head-view") != "front":
    raise SystemExit("FAIL: default view must remain front")
expected = {
    "left": {
        "eyes": ("left-profile-eyes", "PHOTO-2026-11-04-10-09-49-4.jpg"),
        "brows": ("left-profile-brows", "PHOTO-2026-11-04-10-09-49-4.jpg"),
        "wrapper": "review-left-head-placement",
    },
    "right": {
        "eyes": ("right-profile-eyes", "PHOTO-2026-11-04-10-09-49-12.jpg"),
        "brows": ("right-profile-brows", "PHOTO-2026-11-04-10-09-49-12.jpg"),
        "wrapper": "review-right-head-placement",
    },
}
for side, conf in expected.items():
    wrapper = next((n for n in root.iter() if n.attrib.get("id") == conf["wrapper"]), None)
    if wrapper is None:
        raise SystemExit(f"FAIL: missing {side} view wrapper")
    for key in ("eyes", "brows"):
        group_id, photo = conf[key]
        group = next((n for n in wrapper.iter() if n.attrib.get("id") == group_id), None)
        if group is None:
            raise SystemExit(f"FAIL: missing {group_id}")
        if group.attrib.get("data-redraw-revision") != "1.38.0":
            raise SystemExit(f"FAIL: wrong revision for {group_id}")
        if group.attrib.get("data-source-photo") != photo:
            raise SystemExit(f"FAIL: wrong photo source for {group_id}")
        if not group.findall("svg:path", ns):
            raise SystemExit(f"FAIL: missing eye/brow vector paths in {group_id}")
        if "transform" in group.attrib:
            raise SystemExit(f"FAIL: {group_id} must retain native profile geometry")

metadata = json.loads(root.find("svg:metadata[@id='view-switch-metadata']", ns).text)
if metadata.get("revision") != "1.38.0" or metadata.get("profileEyeRefinement") != "1.38.0":
    raise SystemExit("FAIL: metadata revision mismatch")
if metadata.get("likenessOneToOne") != "NOT_PROVEN":
    raise SystemExit("FAIL: likeness must remain NOT_PROVEN")
if metadata.get("neckAndCollarFixed") is not True:
    raise SystemExit("FAIL: neck/collar fixed geometry changed")
for view in ("front", "left", "right"):
    if metadata["views"][view]["chinAnchor"] != {"x": 210, "y": 183}:
        raise SystemExit(f"FAIL: anchor drift in {view}")

print(json.dumps({
    "status": "PASS",
    "uniqueIds": len(ids),
    "profileEyesAndBrows": list(expected),
    "photoSourcesIndependent": True,
    "sharedChinAnchor": "210,183",
    "neckAndCollarFixed": True,
    "likenessOneToOne": "NOT_PROVEN"
}, ensure_ascii=False))
