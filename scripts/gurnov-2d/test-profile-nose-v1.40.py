#!/usr/bin/env python3
"""Validate reduced nose projection and preserved cheek/ear geometry in v1.40."""
import json
import xml.etree.ElementTree as ET
from pathlib import Path

SVG = Path("assets/gurnov-2d/gurnov-head-view-switch-review-v1.40.svg")
root = ET.parse(SVG).getroot()
ns = {"svg": "http://www.w3.org/2000/svg"}
ids = [n.attrib["id"] for n in root.iter() if n.attrib.get("id")]
if len(ids) != len(set(ids)):
    raise SystemExit("FAIL: duplicate SVG IDs")
if root.attrib.get("data-head-view") != "front":
    raise SystemExit("FAIL: default view changed")

expected = {
    "left": {
        "wrapper": "review-left-head-placement",
        "source": "PHOTO-2026-11-04-10-09-49-4.jpg",
        "face": ("left-profile-face_skin", "M361 73 C373 62 393 60 408 72 C418 87 417 112 412 137 C407 158 396 176 380 183 C366 181 355 172 351 160 C348 151 345 145 339 142 C333 139 331 137 331 134 C334 127 339 121 344 115 C347 108 347 94 350 85 C352 79 356 75 361 73Z"),
        "nose": ("left-profile-nose", "M351 116 C347 127 342 134 335 137 C333 138 331 138 330 137"),
    },
    "right": {
        "wrapper": "review-right-head-placement",
        "source": "PHOTO-2026-11-04-10-09-49-12.jpg",
        "face": ("right-profile-face_skin", "M410 67 C419 77 421 95 417 115 C420 126 423 134 430 139 C434 143 432 147 426 149 C430 153 429 157 425 159 C420 161 416 158 413 158 C412 169 407 179 400 185 C387 183 376 173 372 160 C368 146 367 127 369 109 C371 91 387 72 410 67Z"),
        "nose": ("right-profile-nose", "M414 119 C418 129 423 135 435 138 C438 139 441 139 443 138"),
    },
}
for side, config in expected.items():
    wrapper = next((n for n in root.iter() if n.attrib.get("id") == config["wrapper"]), None)
    if wrapper is None or wrapper.attrib.get("data-source-photo") != config["source"]:
        raise SystemExit(f"FAIL: wrong source in {side} view")
    for key in ("face", "nose"):
        group_id, path_d = config[key]
        group = next((n for n in wrapper.iter() if n.attrib.get("id") == group_id), None)
        if group is None or group.attrib.get("data-source-photo") != config["source"]:
            raise SystemExit(f"FAIL: missing photo-bound {group_id}")
        path = group.find("svg:path", ns)
        if path is None or path.attrib.get("d") != path_d:
            raise SystemExit(f"FAIL: contour mismatch in {group_id}")
        if group.attrib.get("data-redraw-revision") != ("1.40.0" if key == "nose" else "1.39.0"):
            raise SystemExit(f"FAIL: wrong contour revision in {group_id}")

meta = json.loads(root.find("svg:metadata[@id='view-switch-metadata']", ns).text)
if meta.get("revision") != "1.40.0" or meta.get("profileNoseProjection") != "1.40.0":
    raise SystemExit("FAIL: v1.40 metadata mismatch")
if meta.get("likenessOneToOne") != "NOT_PROVEN" or meta.get("neckAndCollarFixed") is not True:
    raise SystemExit("FAIL: review candidate status changed")
for view in ("front", "left", "right"):
    if meta["views"][view]["chinAnchor"] != {"x": 210, "y": 183}:
        raise SystemExit(f"FAIL: shared anchor changed in {view}")

print(json.dumps({
    "status": "PASS",
    "uniqueIds": len(ids),
    "reducedNoseProjection": ["left", "right"],
    "cheekAndJawGeometry": "preserved-v1.39",
    "sharedChinAnchor": "210,183",
    "neckAndCollarFixed": True,
    "likenessOneToOne": "NOT_PROVEN"
}, ensure_ascii=False))
