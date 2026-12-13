#!/usr/bin/env python3
"""Validate photo-guided cheek, jaw and ear contour refinement in view switch v1.39."""
import json
import xml.etree.ElementTree as ET
from pathlib import Path

SVG = Path("assets/gurnov-2d/gurnov-head-view-switch-review-v1.39.svg")
root = ET.parse(SVG).getroot()
ns = {"svg": "http://www.w3.org/2000/svg"}
ids = [n.attrib["id"] for n in root.iter() if n.attrib.get("id")]
if len(ids) != len(set(ids)):
    raise SystemExit("FAIL: duplicate SVG IDs")
if root.attrib.get("data-head-view") != "front":
    raise SystemExit("FAIL: default front view changed")

expected = {
    "left": {
        "source": "PHOTO-2026-11-04-10-09-49-4.jpg",
        "groups": {
            "left-profile-face_skin": ("narrower-cheek-and-defined-lower-jaw", "1.39.0"),
            "left-profile-ear_back": ("reduced-profile-ear-base", "1.39.0"),
            "left-profile-ear_front_detail": ("reduced-ear-inner-detail", "1.39.0"),
            "left-profile-eyes": ("smaller-relaxed-profile-eye-heavy-upper-lid", "1.38.0"),
            "left-profile-brows": ("soft-neutral-aged-profile-brow", "1.38.0"),
        },
        "wrapper": "review-left-head-placement",
    },
    "right": {
        "source": "PHOTO-2026-11-04-10-09-49-12.jpg",
        "groups": {
            "right-profile-face_skin": ("narrower-cheek-and-defined-lower-jaw", "1.39.0"),
            "right-profile-ear_back": ("reduced-profile-ear-base", "1.39.0"),
            "right-profile-eyes": ("smaller-relaxed-profile-eye-heavy-upper-lid", "1.38.0"),
            "right-profile-brows": ("soft-neutral-aged-profile-brow", "1.38.0"),
        },
        "wrapper": "review-right-head-placement",
    },
}
for side, conf in expected.items():
    wrapper = next((n for n in root.iter() if n.attrib.get("id") == conf["wrapper"]), None)
    if wrapper is None or wrapper.attrib.get("data-source-photo") != conf["source"]:
        raise SystemExit(f"FAIL: wrong source wrapper for {side}")
    for group_id, (role, revision) in conf["groups"].items():
        group = next((n for n in wrapper.iter() if n.attrib.get("id") == group_id), None)
        if group is None:
            raise SystemExit(f"FAIL: missing {group_id}")
        if group.attrib.get("data-rig-role") != role:
            raise SystemExit(f"FAIL: role mismatch for {group_id}")
        if group.attrib.get("data-redraw-revision") != revision:
            raise SystemExit(f"FAIL: revision mismatch for {group_id}")
        if group.attrib.get("data-source-photo") != conf["source"]:
            raise SystemExit(f"FAIL: source photo mismatch for {group_id}")
        if "transform" in group.attrib:
            raise SystemExit(f"FAIL: native profile geometry must remain unscaled in {group_id}")

meta = json.loads(root.find("svg:metadata[@id='view-switch-metadata']", ns).text)
if meta.get("revision") != "1.39.0" or meta.get("profileJawAndEarRefinement") != "1.39.0":
    raise SystemExit("FAIL: metadata revision mismatch")
if meta.get("likenessOneToOne") != "NOT_PROVEN":
    raise SystemExit("FAIL: likeness status changed")
if meta.get("neckAndCollarFixed") is not True:
    raise SystemExit("FAIL: neck/collar geometry must remain fixed")
for view in ("front", "left", "right"):
    if meta["views"][view]["chinAnchor"] != {"x": 210, "y": 183}:
        raise SystemExit(f"FAIL: shared anchor changed in {view}")

print(json.dumps({
    "status": "PASS",
    "uniqueIds": len(ids),
    "refinedFeatures": {side: list(conf["groups"]) for side, conf in expected.items()},
    "independentPhotoSources": True,
    "sharedChinAnchor": "210,183",
    "neckAndCollarFixed": True,
    "likenessOneToOne": "NOT_PROVEN"
}, ensure_ascii=False))
