#!/usr/bin/env python3
"""Validate the isolated three-view photo-referenced Gurnov head review sheet."""
import json
import re
import xml.etree.ElementTree as ET
from pathlib import Path

SVG = Path("assets/gurnov-2d/gurnov-head-photo-review-v1.28.svg")
root = ET.parse(SVG).getroot()
ns = {"svg": "http://www.w3.org/2000/svg"}
if root.attrib.get("viewBox") != "0 0 900 350":
    raise SystemExit("FAIL: unexpected review sheet viewBox")
ids = [node.attrib["id"] for node in root.iter() if node.attrib.get("id")]
if len(ids) != len(set(ids)):
    raise SystemExit("FAIL: duplicate SVG ids")
if root.attrib.get("data-review-status") != "candidate-not-accepted":
    raise SystemExit("FAIL: candidate must remain marked as not accepted")
if root.find(".//svg:image", ns) is not None:
    raise SystemExit("FAIL: photo pixels must not be embedded in this vector-only review sheet")

expected = {
    "review-front": "PHOTO-2026-11-04-10-09-49-13.jpg",
    "review-left-profile": "PHOTO-2026-11-04-10-09-49-4.jpg",
    "review-right-profile": "PHOTO-2026-11-04-10-09-49-12.jpg",
}
for group_id, photo in expected.items():
    group = root.find(f".//svg:g[@id='{group_id}']", ns)
    if group is None:
        raise SystemExit(f"FAIL: missing {group_id}")
    head = next((n for n in group.iter() if n.attrib.get("data-source-photo") == photo), None)
    if head is None:
        raise SystemExit(f"FAIL: {group_id} does not retain exact source photo metadata {photo}")
    if not any(n.tag.endswith("path") for n in group.iter()):
        raise SystemExit(f"FAIL: {group_id} contains no vector path geometry")

metadata = root.find("svg:metadata[@id='review-metadata']", ns)
payload = json.loads(metadata.text)
if payload.get("productionIntegrated") is not False:
    raise SystemExit("FAIL: review sheet must explicitly remain isolated from production")
if payload.get("likenessOneToOne") != "NOT_PROVEN":
    raise SystemExit("FAIL: likeness status must remain NOT_PROVEN")

print(json.dumps({
    "status": "PASS",
    "file": str(SVG),
    "uniqueIds": len(ids),
    "views": list(expected),
    "photoPixelsEmbedded": False,
    "productionIntegrated": False,
    "likenessOneToOne": "NOT_PROVEN"
}, ensure_ascii=False))
