#!/usr/bin/env python3
"""Validate the isolated three-view 2D head switch composition v1.37."""
import json
import xml.etree.ElementTree as ET
from pathlib import Path

SVG = Path("assets/gurnov-2d/gurnov-head-view-switch-review-v1.37.svg")
root = ET.parse(SVG).getroot()
ns = {"svg": "http://www.w3.org/2000/svg"}
if root.attrib.get("viewBox") != "0 0 420 285":
    raise SystemExit("FAIL: viewBox mismatch")
if root.attrib.get("data-head-view") != "front":
    raise SystemExit("FAIL: default view must be front")
if root.attrib.get("data-review-status") != "candidate-not-accepted":
    raise SystemExit("FAIL: candidate must remain unaccepted")
ids = [n.attrib["id"] for n in root.iter() if n.attrib.get("id")]
if len(ids) != len(set(ids)):
    raise SystemExit("FAIL: duplicate IDs in combined head switch")
if root.find(".//svg:image", ns) is not None:
    raise SystemExit("FAIL: source photo pixels must not be embedded")

expected = {
    "front": ("review-front-head-placement", "front-head", "PHOTO-2026-11-04-10-09-49-13.jpg", "translate(-174 -18)"),
    "left": ("review-left-head-placement", "left-profile-head", "PHOTO-2026-11-04-10-09-49-4.jpg", "translate(-147 -9)"),
    "right": ("review-right-head-placement", "right-profile-head", "PHOTO-2026-11-04-10-09-49-12.jpg", "translate(-195 -10)"),
}
for view, (wrapper_id, head_id, source_photo, transform) in expected.items():
    wrapper = next((n for n in root.iter() if n.attrib.get("id") == wrapper_id), None)
    if wrapper is None or wrapper.attrib.get("transform") != transform:
        raise SystemExit(f"FAIL: transform mismatch for {view}")
    if wrapper.attrib.get("data-view") != view or wrapper.attrib.get("data-source-photo") != source_photo:
        raise SystemExit(f"FAIL: source/view metadata mismatch for {view}")
    if wrapper.attrib.get("data-chin-x") != "210" or wrapper.attrib.get("data-chin-y") != "183":
        raise SystemExit(f"FAIL: chin anchor mismatch for {view}")
    if not any(n.attrib.get("id") == head_id for n in wrapper.iter()):
        raise SystemExit(f"FAIL: original head group missing for {view}")

fixed_ids = [
    "review-neck", "review-neck-skin", "review-neck-shadow",
    "review-jacket-body-shell", "review-jacket-collar-underlay",
    "review-jacket-collar-left", "review-jacket-collar-right",
    "review-jacket-inner-shirt", "review-jacket-shoulder-stripes-left",
    "review-jacket-shoulder-stripes-right",
]
for item in fixed_ids:
    if not any(n.attrib.get("id") == item for n in root.iter()):
        raise SystemExit(f"FAIL: fixed geometry missing {item}")
neck = next((n for n in root.iter() if n.attrib.get("id") == "review-neck"), None)
if neck.attrib.get("data-fit-neck-center-x") != "210":
    raise SystemExit("FAIL: neck center changed")

style = "\n".join(n.text or "" for n in root.findall(".//svg:style", ns))
for view, (wrapper_id, _, _, _) in expected.items():
    if f'svg[data-head-view="{view}"] #{wrapper_id}' not in style:
        raise SystemExit(f"FAIL: CSS switch selector missing for {view}")
if "transition:opacity 180ms ease-in-out" not in style:
    raise SystemExit("FAIL: 180ms crossfade contract missing")
if "@media(prefers-reduced-motion:reduce)" not in style or "transition:none" not in style:
    raise SystemExit("FAIL: reduced-motion override missing")

meta = json.loads(root.find("svg:metadata[@id='view-switch-metadata']", ns).text)
if meta.get("revision") != "1.37.0":
    raise SystemExit("FAIL: metadata version mismatch")
if meta.get("neckAndCollarFixed") is not True or meta.get("profilesMirrored") is not False:
    raise SystemExit("FAIL: fixed geometry/profile direction contract changed")
if meta.get("productionIntegrated") is not False or meta.get("likenessOneToOne") != "NOT_PROVEN":
    raise SystemExit("FAIL: review candidate status changed")
for view in ("front", "left", "right"):
    if meta["views"][view]["chinAnchor"] != {"x": 210, "y": 183}:
        raise SystemExit(f"FAIL: metadata anchor drift in {view}")

print(json.dumps({
    "status": "PASS",
    "uniqueIds": len(ids),
    "views": list(expected),
    "sharedChinAnchor": "210,183",
    "fixedNeckAndCollar": True,
    "profileMirroring": False,
    "crossfadeMs": 180,
    "reducedMotion": "no-transition",
    "productionIntegrated": False,
    "likenessOneToOne": "NOT_PROVEN"
}, ensure_ascii=False))
