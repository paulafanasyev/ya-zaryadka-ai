#!/usr/bin/env python3
"""Validate photo-referenced nose, moustache and goatee redraw in both profile views."""
import json
import xml.etree.ElementTree as ET
from pathlib import Path

SVG = Path("assets/gurnov-2d/gurnov-head-photo-review-v1.30.svg")
root = ET.parse(SVG).getroot()
ns = {"svg": "http://www.w3.org/2000/svg"}
ids = [node.attrib["id"] for node in root.iter() if node.attrib.get("id")]
if len(ids) != len(set(ids)):
    raise SystemExit("FAIL: duplicate SVG IDs")
if root.attrib.get("viewBox") != "0 0 900 350":
    raise SystemExit("FAIL: viewBox changed unexpectedly")

expected = {
    "review-left-profile": {
        "source": "PHOTO-2026-11-04-10-09-49-4.jpg",
        "groups": ["left-profile-nose", "left-profile-moustache", "left-profile-goatee"],
    },
    "review-right-profile": {
        "source": "PHOTO-2026-11-04-10-09-49-12.jpg",
        "groups": ["right-profile-nose", "right-profile-moustache", "right-profile-goatee"],
    },
}
for view_id, config in expected.items():
    view = root.find(f".//svg:g[@id='{view_id}']", ns)
    if view is None or not any(n.attrib.get("data-source-photo") == config["source"] for n in view.iter()):
        raise SystemExit(f"FAIL: source photo reference mismatch for {view_id}")
    for group_id in config["groups"]:
        group = view.find(f".//svg:g[@id='{group_id}']", ns)
        if group is None or group.attrib.get("data-redraw-revision") != "1.30.0":
            raise SystemExit(f"FAIL: missing manual 1.30 group {group_id}")
        if group.attrib.get("data-source-photo") != config["source"]:
            raise SystemExit(f"FAIL: {group_id} lost its true profile source")
        if not group.findall("svg:path", ns):
            raise SystemExit(f"FAIL: {group_id} has no vector paths")
        if "transform" in group.attrib:
            raise SystemExit(f"FAIL: {group_id} uses an unreviewed transform")

metadata = json.loads(root.find("svg:metadata[@id='review-metadata']", ns).text)
if metadata.get("revision") != "1.30.0":
    raise SystemExit("FAIL: metadata revision mismatch")
if metadata.get("likenessOneToOne") != "NOT_PROVEN":
    raise SystemExit("FAIL: 1:1 likeness must remain NOT_PROVEN")
if metadata.get("productionIntegrated") is not False:
    raise SystemExit("FAIL: candidate was integrated into production unexpectedly")

print(json.dumps({
    "status": "PASS",
    "uniqueIds": len(ids),
    "profileFeatureGroups": {k: v["groups"] for k, v in expected.items()},
    "trueProfilesRemainIndependent": True,
    "likenessOneToOne": "NOT_PROVEN"
}, ensure_ascii=False))
