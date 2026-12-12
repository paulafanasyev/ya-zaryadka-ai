#!/usr/bin/env python3
"""Validate the isolated v1.35 head/neck/collar fit sheet."""
import json
import xml.etree.ElementTree as ET
from pathlib import Path

SVG = Path("assets/gurnov-2d/gurnov-head-neck-collar-review-v1.35.svg")
root = ET.parse(SVG).getroot()
ns = {"svg": "http://www.w3.org/2000/svg"}

if root.attrib.get("viewBox") != "0 0 420 285":
    raise SystemExit("FAIL: unexpected fit-sheet viewBox")
if root.attrib.get("data-review-status") != "candidate-not-accepted":
    raise SystemExit("FAIL: review candidate must not be marked accepted")
ids = [n.attrib["id"] for n in root.iter() if n.attrib.get("id")]
if len(ids) != len(set(ids)):
    raise SystemExit("FAIL: duplicate SVG IDs")
if root.find(".//svg:image", ns) is not None:
    raise SystemExit("FAIL: reference photo pixels must not be embedded")

head = root.find(".//svg:g[@id='review-photo-head-placement/svg:review-photo-head']", ns)
if head is None:
    # ElementTree does not support slash in a direct XPath predicate reliably; find by ID.
    head = next((n for n in root.iter() if n.attrib.get("id") == "review-photo-head"), None)
placement = next((n for n in root.iter() if n.attrib.get("id") == "review-photo-head-placement"), None)
if head is None or placement is None:
    raise SystemExit("FAIL: embedded front head group missing")
if placement.attrib.get("transform") != "translate(-174 -18)":
    raise SystemExit("FAIL: front-head placement transform changed")
if head.attrib.get("data-source-photo") != "PHOTO-2026-11-04-10-09-49-13.jpg":
    raise SystemExit("FAIL: frontal photo source metadata missing")

face = next((n for n in head.iter() if n.attrib.get("id") == "front-face_skin"), None)
if face is None:
    raise SystemExit("FAIL: front face silhouette missing")
expected_calibration = "translate(384 0) scale(1.08 1) translate(-384 0)"
if face.attrib.get("transform") != expected_calibration:
    raise SystemExit("FAIL: face width calibration changed unexpectedly")
if face.attrib.get("data-calibration-transform") != expected_calibration:
    raise SystemExit("FAIL: face width calibration metadata mismatch")

required = [
    "review-neck", "review-neck-skin", "review-neck-shadow",
    "review-jacket-body-shell", "review-jacket-collar-underlay",
    "review-jacket-collar-left", "review-jacket-collar-right",
    "review-jacket-inner-shirt", "review-jacket-shoulder-stripes-left",
    "review-jacket-shoulder-stripes-right",
]
for item in required:
    if not any(n.attrib.get("id") == item for n in root.iter()):
        raise SystemExit(f"FAIL: missing neck/collar element {item}")

neck = next(n for n in root.iter() if n.attrib.get("id") == "review-neck")
if neck.attrib.get("data-fit-neck-center-x") != "210":
    raise SystemExit("FAIL: neck center not aligned to stage center")
if neck.attrib.get("data-fit-neck-top-y") != "164" or neck.attrib.get("data-fit-neck-center-top-y") != "173" or neck.attrib.get("data-fit-neck-bottom-y") != "232":
    raise SystemExit("FAIL: neck vertical bounds changed")
if head.attrib.get("data-fit-face-center-x") != "210":
    raise SystemExit("FAIL: face center not aligned to neck center")
if head.attrib.get("data-fit-beard-bottom-y") != "183":
    raise SystemExit("FAIL: beard bottom fit marker changed")

metadata = json.loads(root.find("svg:metadata[@id='fit-metadata']", ns).text)
if metadata.get("revision") != "1.35.0":
    raise SystemExit("FAIL: metadata revision mismatch")
if metadata.get("productionIntegrated") is not False:
    raise SystemExit("FAIL: candidate must remain isolated")
if metadata.get("likenessOneToOne") != "NOT_PROVEN":
    raise SystemExit("FAIL: 1:1 likeness must remain NOT_PROVEN")

face_width = 79 * 1.08
face_height = 119
face_ratio = face_width / face_height
if abs(face_ratio - metadata.get("measuredFaceWidthRatio", 0)) > 0.002:
    raise SystemExit("FAIL: face width ratio mismatch")
if not 0.70 <= face_ratio <= 0.73:
    raise SystemExit("FAIL: face width/height ratio outside intended calibration band")
if abs(metadata["faceCenterX"] - metadata["neckCenterX"]) > 1:
    raise SystemExit("FAIL: face and neck centers are not aligned")
if metadata["headNeckOverlap"] != metadata["beardBottomY"] - metadata["neckCenterTopY"]:
    raise SystemExit("FAIL: head/neck overlap calculation mismatch")
if metadata["collarTopY"] - metadata["beardBottomY"] != metadata["beardCollarGap"]:
    raise SystemExit("FAIL: beard-to-collar gap calculation mismatch")
if metadata["beardCollarGap"] != 7:
    raise SystemExit("FAIL: beard-to-collar clearance changed unexpectedly")

print(json.dumps({
    "status": "PASS",
    "uniqueIds": len(ids),
    "faceWidthHeightRatio": round(face_ratio, 3),
    "faceCenterX": metadata["faceCenterX"],
    "neckCenterX": metadata["neckCenterX"],
    "headNeckOverlapUnits": metadata["headNeckOverlap"],
    "beardCollarGapUnits": metadata["beardCollarGap"],
    "collarTopY": metadata["collarTopY"],
    "productionIntegrated": False,
    "likenessOneToOne": "NOT_PROVEN"
}, ensure_ascii=False))
