#!/usr/bin/env python3
"""Validate independent left/right profile head-to-neck/collar fit candidates v1.36."""
import json
import xml.etree.ElementTree as ET
from pathlib import Path

CASES = {
    "left": {
        "file": "assets/gurnov-2d/gurnov-left-profile-neck-collar-review-v1.36.svg",
        "view": "true-left-profile",
        "head": "left-profile-head",
        "source": "PHOTO-2026-11-04-10-09-49-4.jpg",
        "transform": "translate(-147 -9)",
        "chin_x": "210",
        "direction": "facing-left",
    },
    "right": {
        "file": "assets/gurnov-2d/gurnov-right-profile-neck-collar-review-v1.36.svg",
        "view": "true-right-profile",
        "head": "right-profile-head",
        "source": "PHOTO-2026-11-04-10-09-49-12.jpg",
        "transform": "translate(-195 -10)",
        "chin_x": "210",
        "direction": "facing-right",
    },
}
NS = {"svg": "http://www.w3.org/2000/svg"}

for side, config in CASES.items():
    root = ET.parse(config["file"]).getroot()
    if root.attrib.get("viewBox") != "0 0 420 285":
        raise SystemExit(f"FAIL: {side} viewBox mismatch")
    if root.attrib.get("data-review-status") != "candidate-not-accepted":
        raise SystemExit(f"FAIL: {side} candidate must remain unaccepted")
    ids = [n.attrib["id"] for n in root.iter() if n.attrib.get("id")]
    if len(ids) != len(set(ids)):
        raise SystemExit(f"FAIL: duplicate SVG IDs in {side}")
    if root.find(".//svg:image", NS) is not None:
        raise SystemExit(f"FAIL: photo pixels embedded in {side} candidate")

    placement = next((n for n in root.iter() if n.attrib.get("id") == "review-profile-head-placement"), None)
    if placement is None or placement.attrib.get("transform") != config["transform"]:
        raise SystemExit(f"FAIL: wrong head placement for {side}")
    head = next((n for n in placement.iter() if n.attrib.get("id") == config["head"]), None)
    if head is None:
        raise SystemExit(f"FAIL: missing real profile group for {side}")
    if head.attrib.get("data-view") != config["view"]:
        raise SystemExit(f"FAIL: {side} view direction changed")
    if head.attrib.get("data-source-photo") != config["source"]:
        raise SystemExit(f"FAIL: wrong exact source photo for {side}")
    if head.attrib.get("data-calibration-status") not in (
        "independent-reference-not-pixel-matched",
        "source-archive-not-revalidated",
    ):
        raise SystemExit(f"FAIL: {side} calibration status was altered")

    neck = next((n for n in root.iter() if n.attrib.get("id") == "review-neck"), None)
    if neck is None or neck.attrib.get("data-fit-neck-center-x") != "210":
        raise SystemExit(f"FAIL: neck center mismatch in {side}")
    expected_parts = [
        "review-jacket-body-shell", "review-jacket-collar-underlay",
        "review-jacket-collar-left", "review-jacket-collar-right",
        "review-jacket-inner-shirt", "review-jacket-shoulder-stripes-left",
        "review-jacket-shoulder-stripes-right",
    ]
    for element_id in expected_parts:
        if not any(n.attrib.get("id") == element_id for n in root.iter()):
            raise SystemExit(f"FAIL: missing {element_id} in {side}")

    metadata = json.loads(root.find("svg:metadata[@id='fit-metadata']", NS).text)
    if metadata.get("revision") != "1.36.0":
        raise SystemExit(f"FAIL: metadata revision mismatch for {side}")
    if metadata.get("view") != side:
        raise SystemExit(f"FAIL: metadata view mismatch for {side}")
    if metadata.get("sourcePhoto") != config["source"]:
        raise SystemExit(f"FAIL: metadata source mismatch for {side}")
    if metadata.get("profileNotMirrored") is not True:
        raise SystemExit(f"FAIL: profile {side} must not be mirrored")
    if metadata.get("chinAnchorPlaced") != {"x": 210, "y": 183}:
        raise SystemExit(f"FAIL: chin placement mismatch for {side}")
    if metadata.get("headNeckOverlap") != 10:
        raise SystemExit(f"FAIL: head/neck overlap mismatch for {side}")
    if metadata.get("beardCollarGap") != 7:
        raise SystemExit(f"FAIL: beard/collar gap mismatch for {side}")
    if metadata.get("productionIntegrated") is not False:
        raise SystemExit(f"FAIL: {side} candidate was integrated into production")
    if metadata.get("likenessOneToOne") != "NOT_PROVEN":
        raise SystemExit(f"FAIL: likeness status altered for {side}")

print(json.dumps({
    "status": "PASS",
    "views": {
        side: {
            "sourcePhoto": cfg["source"],
            "transform": cfg["transform"],
            "chinAnchor": "210,183",
            "headNeckOverlap": 10,
            "beardCollarGap": 7,
            "mirrored": False,
        }
        for side, cfg in CASES.items()
    },
    "productionIntegrated": False,
    "likenessOneToOne": "NOT_PROVEN",
}, ensure_ascii=False))
