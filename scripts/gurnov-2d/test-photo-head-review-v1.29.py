#!/usr/bin/env python3
"""Validate hand-redrawn, photo-referenced hair paths in Gurnov's 1.29 three-view sheet."""
import json
import xml.etree.ElementTree as ET
from pathlib import Path

SVG = Path("assets/gurnov-2d/gurnov-head-photo-review-v1.29.svg")
root = ET.parse(SVG).getroot()
ns = {"svg": "http://www.w3.org/2000/svg"}
if root.attrib.get("viewBox") != "0 0 900 350":
    raise SystemExit("FAIL: unexpected review sheet viewBox")
ids = [node.attrib["id"] for node in root.iter() if node.attrib.get("id")]
if len(ids) != len(set(ids)):
    raise SystemExit("FAIL: duplicate SVG ids")
if root.attrib.get("data-review-status") != "candidate-not-accepted":
    raise SystemExit("FAIL: candidate must remain not accepted")
if root.find(".//svg:image", ns) is not None:
    raise SystemExit("FAIL: source photo pixels must not be embedded")

expected = {
    "review-front": ("front-hair", "PHOTO-2026-11-04-10-09-49-13.jpg"),
    "review-left-profile": ("left-profile-hair", "PHOTO-2026-11-04-10-09-49-4.jpg"),
    "review-right-profile": ("right-profile-hair", "PHOTO-2026-11-04-10-09-49-12.jpg"),
}
for view_id, (hair_id, photo) in expected.items():
    view = root.find(f".//svg:g[@id='{view_id}']", ns)
    if view is None:
        raise SystemExit(f"FAIL: missing {view_id}")
    head = next((n for n in view.iter() if n.attrib.get("data-source-photo") == photo), None)
    if head is None:
        raise SystemExit(f"FAIL: {view_id} lost its source photo metadata")
    hair = view.find(f".//svg:g[@id='{hair_id}']", ns)
    if hair is None:
        raise SystemExit(f"FAIL: {view_id} missing custom hair layer")
    if hair.attrib.get("data-redraw-revision") != "1.29.0":
        raise SystemExit(f"FAIL: {hair_id} is not marked as hand-redrawn revision 1.29")
    if "transform" in hair.attrib:
        raise SystemExit(f"FAIL: {hair_id} must use actual contours, not group scaling")
    paths = hair.findall("svg:path", ns)
    if len(paths) < 6:
        raise SystemExit(f"FAIL: {hair_id} has insufficient hand-drawn contour/detail paths")
    if any(not p.attrib.get("d") for p in paths):
        raise SystemExit(f"FAIL: empty path in {hair_id}")

metadata = root.find("svg:metadata[@id='review-metadata']", ns)
payload = json.loads(metadata.text)
if payload.get("revision") != "1.29.0":
    raise SystemExit("FAIL: review metadata revision mismatch")
if payload.get("productionIntegrated") is not False:
    raise SystemExit("FAIL: review sheet must stay isolated from production")
if payload.get("likenessOneToOne") != "NOT_PROVEN":
    raise SystemExit("FAIL: likeness must remain NOT_PROVEN")

print(json.dumps({
    "status": "PASS",
    "file": str(SVG),
    "uniqueIds": len(ids),
    "views": list(expected),
    "hairLayers": {view: data[0] for view, data in expected.items()},
    "manualContours": True,
    "groupScaling": False,
    "productionIntegrated": False,
    "likenessOneToOne": "NOT_PROVEN"
}, ensure_ascii=False))
