#!/usr/bin/env python3
"""Validate the active editable Gurnov SVG rig and its scene-library contract."""
import json
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

SVG_PATH = Path("assets/gurnov-2d/gurnov_2d_rig.svg")
EXPECTED_SCENES = {"idle", "greeting", "encouragement", "pointing", "warm-up", "arm-stretch", "side-stretch", "victory", "goodbye", "squat", "speaking"}
REQUIRED_GROUPS = {"head", "torso", "leftArm", "rightArm", "legs"}

def fail(message: str) -> None:
    raise SystemExit(f"FAIL: {message}")

if not SVG_PATH.is_file():
    fail(f"missing SVG: {SVG_PATH}")

try:
    root = ET.parse(SVG_PATH).getroot()
except ET.ParseError as exc:
    fail(f"SVG is not well-formed XML: {exc}")

local = lambda tag: tag.rsplit("}", 1)[-1]
if local(root.tag) != "svg":
    fail("document root is not <svg>")
if root.get("viewBox") != "0 0 420 760":
    fail(f"unexpected viewBox: {root.get('viewBox')!r}")
if root.get("data-scene") != "idle":
    fail("root default scene must remain idle")

elements = list(root.iter())
ids = [node.get("id") for node in elements if node.get("id")]
duplicates = sorted({value for value in ids if ids.count(value) > 1})
if duplicates:
    fail("duplicate IDs: " + ", ".join(duplicates))

groups = {
    node.get("id")
    for node in elements
    if local(node.tag) == "g" and node.get("id")
}
missing_groups = sorted(REQUIRED_GROUPS - groups)
if missing_groups:
    fail("required rig groups missing: " + ", ".join(missing_groups))

for forbidden in {"image", "foreignObject", "video", "iframe"}:
    if any(local(node.tag).lower() == forbidden.lower() for node in elements):
        fail(f"non-vector element is not allowed: {forbidden}")

metadata = {
    node.get("id"): node
    for node in elements
    if local(node.tag) == "metadata" and node.get("id")
}
if "gurnov-scene-library" not in metadata:
    fail("scene-library metadata missing")
if "speech-sync-timeline" not in metadata:
    fail("speech-sync metadata missing")

try:
    scene_library = json.loads(metadata["gurnov-scene-library"].text or "")
    speech_timeline = json.loads(metadata["speech-sync-timeline"].text or "")
except json.JSONDecodeError as exc:
    fail(f"metadata JSON is invalid: {exc}")

scenes = scene_library.get("scenes", [])
scene_ids = [scene.get("id") for scene in scenes]
if len(scene_ids) != len(set(scene_ids)):
    fail("duplicate scene IDs")
if set(scene_ids) != EXPECTED_SCENES:
    fail(f"scene set mismatch: {sorted(scene_ids)}")

warmup = next(scene for scene in scenes if scene["id"] == "warm-up")
if warmup.get("durationMs") != 2800 or warmup.get("loop") is not True:
    fail("warm-up must be a looping 2800 ms scene")
if warmup.get("timing", {}).get("phasesMs") != [0, 700, 1400, 2100, 2800]:
    fail("warm-up timing phases are not aligned to the 2.8 s cycle")
if warmup.get("timing", {}).get("amplitudeDegrees") != 8:
    fail("warm-up amplitude must remain within the tested 8-degree shoulder range")
arm_stretch = next(scene for scene in scenes if scene["id"] == "arm-stretch")
if arm_stretch.get("durationMs") != 2400 or arm_stretch.get("loop") is not True:
    fail("arm-stretch must be a looping 2400 ms scene")
if arm_stretch.get("timing", {}).get("angleDegrees") != 58:
    fail("arm-stretch angle contract changed unexpectedly")
if arm_stretch.get("timing", {}).get("holdStartMs") >= arm_stretch.get("timing", {}).get("holdEndMs"):
    fail("arm-stretch hold interval is invalid")

side_stretch = next(scene for scene in scenes if scene["id"] == "side-stretch")
if side_stretch.get("durationMs") != 3600 or side_stretch.get("loop") is not True:
    fail("side-stretch must be a looping 3600 ms scene")
if side_stretch.get("timing", {}).get("torsoAngleDegrees") != 7:
    fail("side-stretch torso-angle contract changed unexpectedly")

victory = next(scene for scene in scenes if scene["id"] == "victory")
if victory.get("durationMs") != 2000 or victory.get("loop") is not True:
    fail("victory must be a looping 2000 ms scene")
if victory.get("expression") != "smile":
    fail("victory must request the smile expression")
if victory.get("motions", {}).get("rightArm") != "thumbs-up-raised-pulse":
    fail("victory must use the existing thumbs-up hand pose")

goodbye = next(scene for scene in scenes if scene["id"] == "goodbye")
if goodbye.get("durationMs") != 2200 or goodbye.get("loop") is not True:
    fail("goodbye must be a looping 2200 ms scene")
if goodbye.get("motions", {}).get("rightArm") != "raise-two-beat-wave-and-lower":
    fail("goodbye must use the dedicated single-arm wave")

squat = next(scene for scene in scenes if scene["id"] == "squat")
if squat.get("durationMs") != 2600 or squat.get("loop") is not True:
    fail("squat must be a looping 2600 ms scene")
if squat.get("timing", {}).get("thighDegrees") != [8, -8] or squat.get("timing", {}).get("shinDegrees") != [-18, 18]:
    fail("squat hip/knee angles do not match the calibrated half-squat preset")

speaking = next(scene for scene in scenes if scene["id"] == "speaking")
if speaking.get("durationMs") != 580 or speaking.get("timing", {}).get("frameDurationMs") != 145:
    fail("speaking demo timing must match the four-frame 145 ms loop")
if speaking.get("audioSyncStatus") != "NOT_PROVEN-awaiting-original-audio-and-cue-analysis":
    fail("speaking scene must disclose missing original audio and cue analysis")





style = next(
    (node.text or "")
    for node in elements
    if local(node.tag) == "style" and node.get("id") == "head-view-switch"
)

if "@keyframes gurnov-victory-right-arm{0%,100%{transform:rotate(-134deg)}50%{transform:rotate(-138deg)}}" not in style:
    fail("victory right-arm keyframes must remain inside the calibrated frame")
if 'svg[data-scene="victory"] #rightArm{transform:rotate(-136deg)}' not in style:
    fail("victory reduced-motion right-arm pose must match the in-frame calibration")


# Pointing keeps the wrist-local index-finger shape while limiting shoulder rotation to the tested in-frame range.
if "@keyframes gurnov-pointing-arm{0%,100%{transform:rotate(-8deg)}35%,65%{transform:rotate(-12deg)}}" not in style:
    fail("pointing shoulder keyframes must remain in the calibrated -8 to -12 degree range")
if '@media(prefers-reduced-motion:reduce){svg[data-scene="pointing"] #rightArm{animation:none;transform:rotate(-10deg)}}' not in style:
    fail("pointing reduced-motion pose must retain the calibrated in-frame shoulder angle")


# Match the source CSS to the tested eight-degree shoulder excursion.
if "@keyframes gurnov-warmup-left{0%,100%{transform:rotate(0deg)}25%{transform:rotate(-8deg)}50%{transform:rotate(0deg)}75%{transform:rotate(8deg)}}" not in style:
    fail("warm-up left arm keyframes must match the tested 8-degree range")
if "@keyframes gurnov-warmup-right{0%,100%{transform:rotate(0deg)}25%{transform:rotate(8deg)}50%{transform:rotate(0deg)}75%{transform:rotate(-8deg)}}" not in style:
    fail("warm-up right arm keyframes must mirror the tested 8-degree range")


# Squat rig hierarchy and joint pivots are a release contract: each shin/foot must
# remain attached to its thigh chain, and both sides must use the documented pivots.
def child_ids(node):
    return {child.get("id") for child in node.iter() if child.get("id")}

by_id = {node.get("id"): node for node in elements if node.get("id")}

upper_body = by_id.get("upperBody")
if upper_body is None:
    fail("head, neck, arms and torso must share the upperBody assembly")
upper_body_children = [child.get("id") for child in list(upper_body) if child.get("id")]
required_body_order = ["neck", "leftArm", "rightArm", "torso", "head"]
if upper_body_children != required_body_order:
    fail(f"upperBody draw order must be {required_body_order}, got {upper_body_children}")
if 'transform="translate(73.5 -2) rotate(4 210 170) scale(0.65)"' in ET.tostring(root, encoding="unicode"):
    fail("head views must not retain the old four-degree tilt")

# Shoulder-to-hand continuity: sleeve, cuff and palm geometry must remain
# descendants of one rotating arm group, rather than detached top-level pieces.
for arm_id, required_parts, shoulder in (
    ("leftArm", {"left-sleeve-shape", "left-cuff", "left-hand-neutral", "left-palm"}, (143, 224)),
    ("rightArm", {"right-sleeve-shape", "right-cuff", "right-hand-neutral", "right-hand-neutral-shape"}, (277, 224)),
):
    arm = by_id.get(arm_id)
    if arm is None:
        fail(f"missing articulated arm group: {arm_id}")
    descendants = child_ids(arm)
    missing_parts = sorted(required_parts - descendants)
    if missing_parts:
        fail(f"{arm_id} is not a continuous sleeve-cuff-hand assembly: {missing_parts}")
    sleeve = by_id.get(f"{'left' if arm_id == 'leftArm' else 'right'}-sleeve-shape")
    match = re.search(r"M\s*(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)", sleeve.get("d", ""))
    if not match:
        fail(f"{arm_id} sleeve has no measurable shoulder anchor")
    sx, sy = map(float, match.groups())
    if abs(sx - shoulder[0]) > 3 or abs(sy - shoulder[1]) > 15:
        fail(f"{arm_id} shoulder pivot is detached from sleeve root: pivot={shoulder}, sleeve=({sx}, {sy})")
    hand_group = by_id.get("left-hand-neutral" if arm_id == "leftArm" else "right-hand-neutral")
    if hand_group is None or hand_group not in list(arm.iter()):
        fail(f"{arm_id} neutral hand must rotate with its sleeve")

# Geometric overlap checks: IDs alone do not prove that adjacent vector parts touch.
# These conservative path-control bounds must overlap at sleeve/cuff, cuff/palm,
# and sleeve/jacket interfaces so a transform cannot expose a visible seam.
def path_control_bounds(element_id):
    node = by_id.get(element_id)
    if node is None or local(node.tag) != "path":
        fail(f"continuity geometry must be a <path>: {element_id}")
    values = [float(value) for value in re.findall(r"-?\d+(?:\.\d+)?", node.get("d", ""))]
    if len(values) < 4 or len(values) % 2:
        fail(f"path coordinates cannot be measured safely: {element_id}")
    points = list(zip(values[0::2], values[1::2]))
    return (min(x for x, _ in points), min(y for _, y in points),
            max(x for x, _ in points), max(y for _, y in points))

def require_overlap(first_id, second_id):
    first = path_control_bounds(first_id)
    second = path_control_bounds(second_id)
    overlap_width = min(first[2], second[2]) - max(first[0], second[0])
    overlap_height = min(first[3], second[3]) - max(first[1], second[1])
    if overlap_width <= 0 or overlap_height <= 0:
        fail(f"visible seam risk: {first_id} does not overlap {second_id}; bounds={first},{second}")
    return {"parts": [first_id, second_id], "overlapViewBox": [round(overlap_width, 2), round(overlap_height, 2)]}

arm_overlap_checks = []
for side in ("left", "right"):
    arm_overlap_checks.extend([
        require_overlap(f"{side}-sleeve-shape", f"{side}-cuff"),
        require_overlap(f"{side}-cuff", "left-palm" if side == "left" else "right-hand-neutral-shape"),
        require_overlap(f"{side}-sleeve-shape", "jacket-body-shell"),
    ])

# Canonical illustration rebuild: clothing, hands, footwear and beard must stay as authored vector layers.
for required_visual_id in (
    "jacket-body-shell", "jacket-central-zipper", "jacket-collar-left",
    "jacket-collar-right", "jacket-hem-band", "jacket-shoulder-stripes-left",
    "jacket-shoulder-stripes-right", "left-sleeve-stripe-outer",
    "right-sleeve-stripe-outer", "left-hand-neutral", "left-fingers",
    "right-hand-neutral", "right-hand-neutral-fingers",
    "left-trouser-leg", "right-trouser-leg", "left-pants-stripe",
    "right-pants-stripe", "left-shoe-upper", "right-shoe-upper",
    "left-shoe-laces", "right-shoe-laces", "front-full-beard-silhouette",
):
    if required_visual_id not in by_id:
        fail(f"canonical 2D anatomy/clothing layer missing: {required_visual_id}")

# Arm-only scenes must not be swallowed by the former global safety override.
safety_start = style.find("Shoulder pivots are calibrated")
safety_end = style.find("/* Anatomical joint coordinates", safety_start)
if safety_start < 0 or safety_end < 0:
    fail("calibrated shoulder-pivot safety block is missing")
safety_block = style[safety_start:safety_end]
if ('svg[data-scene]:not([data-scene="encouragement"]) #leftArm' in safety_block
        or 'svg[data-scene]:not([data-scene="encouragement"]) #rightArm' in safety_block):
    fail("global safety block still suppresses calibrated arm choreography")
if 'svg[data-scene="squat"] #leftArm' not in safety_block or 'svg[data-scene="squat"] #rightArm' not in safety_block:
    fail("squat arm choreography must remain gated until lower-body rig validation")

# Side-stretch animates the shared upperBody parent, not the jacket torso alone.
for gated_selector in (
    'svg[data-scene]:not([data-scene="encouragement"]):not([data-scene="side-stretch"]) #upperBody',
    'svg[data-scene]:not([data-scene="encouragement"]):not([data-scene="side-stretch"]) #neck',
    'svg[data-scene]:not([data-scene="encouragement"]):not([data-scene="side-stretch"]) #head',
):
    if gated_selector not in safety_block:
        fail(f"body safety gate must exempt side-stretch: {gated_selector}")
if 'svg[data-scene]:not([data-scene="encouragement"]) #upperBody' in safety_block:
    fail("global safety gate still suppresses side-stretch upperBody animation")
if 'svg[data-scene="side-stretch"] #upperBody{transform-box:view-box;transform-origin:210px 430px;animation-name:gurnov-side-stretch-torso}' not in style:
    fail("side-stretch must rotate the whole upperBody assembly around the waist pivot")
if '@keyframes gurnov-side-stretch-neck{0%,20%,100%{transform:rotate(0deg)}38%,45%{transform:rotate(3.5deg)}50%,57%{transform:rotate(0deg)}72%,80%{transform:rotate(-3.5deg)}}' not in style:
    fail("side-stretch neck must counter-rotate relative to upperBody")
if '@keyframes gurnov-side-stretch-head{0%,20%,100%{transform:rotate(0deg)}38%,45%{transform:rotate(3.5deg)}50%,57%{transform:rotate(0deg)}72%,80%{transform:rotate(-3.5deg)}}' not in style:
    fail("side-stretch head must counter-rotate relative to upperBody")


# The late neutral-hand fallback must not override scene-specific pointing/thumbs-up hands.
neutral_hand_fallback = 'svg[data-scene]:not([data-scene="encouragement"]):not([data-scene="pointing"]):not([data-scene="victory"]) #right-hand-neutral{display:inline!important}'
hidden_hand_fallback = ('svg[data-scene]:not([data-scene="encouragement"]):not([data-scene="pointing"]):not([data-scene="victory"]) #right-hand-encouragement,\n'
                        'svg[data-scene]:not([data-scene="encouragement"]):not([data-scene="pointing"]):not([data-scene="victory"]) #right-hand-pointing{display:none!important}')
if neutral_hand_fallback not in style or hidden_hand_fallback not in style:
    fail("neutral-hand fallback must exclude encouragement, pointing and victory scenes")
if 'svg[data-scene]:not([data-scene="encouragement"]) #right-hand-neutral{display:inline!important}' in style:
    fail("unscoped neutral-hand fallback still overrides scene-specific gesture layers")
for scene_rule in (
    'svg[data-scene="pointing"] #right-hand-pointing{display:inline}',
    'svg[data-scene="victory"] #right-hand-encouragement{display:inline}',
    'svg[data-scene="goodbye"] #right-hand-neutral{display:inline}',
):
    if scene_rule not in style:
        fail(f"scene-specific hand visibility rule missing: {scene_rule}")


# Every animated arm scene must inherit the one calibrated viewBox pivot.
arm_scene_rules = re.findall(r"svg\[data-scene[^{}]*#(?:leftArm|rightArm)[^{}]*\{([^{}]*)\}", style)
if not arm_scene_rules:
    fail("no scene-specific arm rules found")
if any("transform-box:fill-box" in rule or "transform-origin:" in rule for rule in arm_scene_rules):
    fail("arm scene overrides a calibrated shoulder pivot with a local fill-box pivot")

# Greeting arms must rise outward on mirrored pivots; inward rotations make the torso
# occlude one hand and pull the other arm across the chest.
if r'0%,100%{transform:rotate(4deg)}25%,55%{transform:rotate(132deg)}75%{transform:rotate(136deg)}' not in style:
    fail("greeting left arm must raise to the calibrated symmetric V pose and pulse outward")
if r'0%,100%{transform:rotate(-4deg)}25%,55%{transform:rotate(-132deg)}75%{transform:rotate(-136deg)}' not in style:
    fail("greeting right arm must mirror the calibrated symmetric V pose")
if 'svg[data-scene="greeting"] #leftArm{animation:none;transform:rotate(132deg)}svg[data-scene="greeting"] #rightArm{animation:none;transform:rotate(-132deg)}' not in style:
    fail("reduced-motion greeting pose must remain symmetric and outward")

greeting_contract = next((scene for scene in scene_library.get("scenes", []) if scene.get("id") == "greeting"), None)
if not greeting_contract:
    fail("greeting scene is missing from the scene library")
if greeting_contract.get("reducedMotion") != "hold-symmetric-raised-greeting-pose":
    fail("greeting scene contract must describe the static symmetric raised pose")
greeting_timing = greeting_contract.get("timing", {})
if greeting_timing.get("leftArmDegrees") != [4, 132, 132, 136, 4]:
    fail("greeting left-arm timing must match the rendered V-pose choreography")
if greeting_timing.get("rightArmDegrees") != [-4, -132, -132, -136, -4]:
    fail("greeting right-arm timing must mirror the left arm")

for pivot in (
    "#leftArm{transform-origin:143px 224px!important}",
    "#rightArm{transform-origin:277px 224px!important}",
    "#leftArm,#rightArm{transform-box:view-box!important}",
):
    if pivot not in style:
        fail(f"anatomical shoulder pivot missing: {pivot}")

squat_rig = by_id.get("squatLegRig")
if squat_rig is None:
    fail("dedicated squat leg rig is missing")
for side, expected in (("legL", {"shinL", "thighL"}), ("legR", {"shinR", "thighR"})):
    group = by_id.get(side)
    if group is None or not expected.issubset(child_ids(group)):
        fail(f"{side} must retain its own shin and thigh child groups")
    if group not in list(squat_rig.iter()):
        fail(f"{side} must remain inside the dedicated squat rig")
if by_id["torso"] in list(squat_rig.iter()):
    fail("torso must remain an independent pivot from the squat leg rig")

squat_pivots = {
    'svg[data-scene="squat"][data-squat-preview="true"] #legL{transform-origin:175px 435px',
    'svg[data-scene="squat"][data-squat-preview="true"] #legR{transform-origin:245px 435px',
    'svg[data-scene="squat"][data-squat-preview="true"] #shinL{transform-origin:166px 552px',
    'svg[data-scene="squat"][data-squat-preview="true"] #shinR{transform-origin:256px 552px',
    'svg[data-scene="squat"][data-squat-preview="true"] #torso{transform-origin:210px 430px',
}
for pivot in squat_pivots:
    if pivot not in style:
        fail(f"squat joint pivot contract missing: {pivot}")

for token in (
    'svg[data-scene="warm-up"] #leftArm',
    'svg[data-scene="warm-up"] #rightArm',
    "@keyframes gurnov-warmup-left",
    "@keyframes gurnov-warmup-right",
    'svg[data-scene="arm-stretch"] #leftArm',
    'svg[data-scene="arm-stretch"] #rightArm',
    "@keyframes gurnov-arm-stretch-left",
    "@keyframes gurnov-arm-stretch-right",
    'svg[data-scene="side-stretch"] #upperBody',
    'svg[data-scene="side-stretch"] #head',
    "@keyframes gurnov-side-stretch-left-arm",
    "@keyframes gurnov-side-stretch-right-arm",
    "@keyframes gurnov-side-stretch-torso",
    "@keyframes gurnov-side-stretch-neck",
    "@keyframes gurnov-side-stretch-head",
    'svg[data-scene="victory"] #right-hand-encouragement',
    'svg[data-scene="victory"] #leftArm',
    "@keyframes gurnov-victory-left-arm",
    "@keyframes gurnov-victory-right-arm",
    'svg[data-scene="goodbye"] #rightArm',
    "@keyframes gurnov-goodbye-wave",
    '#squatLegRig{display:none}',
    'svg[data-scene="squat"][data-squat-preview="true"] #legL',
    'svg[data-scene="squat"][data-squat-preview="true"] #legR',
    'svg[data-scene="squat"][data-squat-preview="true"] #shinL',
    'svg[data-scene="squat"][data-squat-preview="true"] #shinR',
    "@keyframes gurnov-squat-left-thigh",
    "@keyframes gurnov-squat-right-thigh",
    "@keyframes gurnov-squat-left-shin",
    "@keyframes gurnov-squat-right-shin",
    "@keyframes gurnov-squat-torso",
    "prefers-reduced-motion:reduce",
):
    if token not in style:
        fail(f"warm-up CSS contract missing: {token}")

if speech_timeline.get("timebase") != "milliseconds":
    fail("speech timeline timebase must be milliseconds")
if not isinstance(speech_timeline.get("cues"), list):
    fail("speech timeline cues must be an array")

desc = next((node.text or "" for node in elements if local(node.tag) == "desc"), "")
if any(selector not in desc for selector in ('data-scene="warm-up"', 'data-scene="arm-stretch"', 'data-scene="side-stretch"', 'data-scene="victory"', 'data-scene="goodbye"', 'data-scene="squat"', 'data-scene="speaking"')):
    fail("SVG accessible description does not document all exercise selectors")

preview_path = Path("web-app/gurnov-editable-rig-preview.html")
if not preview_path.is_file():
    fail(f"editable-rig preview page is missing: {preview_path}")
preview = preview_path.read_text(encoding="utf-8")
if "../assets/gurnov-2d/gurnov_2d_rig.svg" not in preview:
    fail("editable-rig preview does not load the canonical SVG source file")
for scene_id in EXPECTED_SCENES:
    if f'data-scene="{scene_id}"' not in preview:
        fail(f"editable-rig preview is missing scene control: {scene_id}")
if "clamp(160px,26vw,370px)" not in preview:
    fail("editable-rig preview does not keep the avatar in the left quarter-screen column")
if "Демонстрация артикуляции" not in preview or "не синхронизирована" not in preview:
    fail("preview must disclose that speech demo is not audio-synchronized")

active_scenes = {"idle", "encouragement", "greeting", "side-stretch", "warm-up", "arm-stretch", "pointing", "victory", "goodbye"}
for scene_id in EXPECTED_SCENES - active_scenes:
    pattern = rf'<button[^>]*data-scene="{re.escape(scene_id)}"[^>]*disabled'
    if not re.search(pattern, preview):
        fail(f"unvalidated scene button must be visibly disabled: {scene_id}")
for scene_id in active_scenes:
    pattern = rf'<button[^>]*data-scene="{re.escape(scene_id)}"[^>]*>'
    match = re.search(pattern, preview)
    if not match or "disabled" in match.group(0):
        fail(f"validated scene must remain enabled: {scene_id}")
if "указание, победа и прощание проходят отдельные проверки движений" not in preview:
    fail("preview must disclose the pointing/victory/goodbye browser tests")
if "Разминка и растяжка рук — тестовые" not in preview:
    fail("preview must disclose the warm-up and arm-stretch browser test candidates")
if "Боковая растяжка — тестовая" not in preview:
    fail("preview must disclose that side-stretch remains a tested candidate")
if "Приветствие, указание, победа и прощание проходят отдельные проверки движений и границ SVG в Chromium" not in preview:
    fail("preview must disclose the real-browser greeting validation")
if "Остальные сцены отключены" not in preview:
    fail("preview must explain that unfinished scenes are disabled")

if "three.js" in preview.lower() or "webgl" in preview.lower():
    fail("editable-rig preview must remain strictly 2D")


print(json.dumps({
    "status": "PASS",
    "file": str(SVG_PATH),
    "uniqueIds": len(ids),
    "requiredGroups": sorted(REQUIRED_GROUPS),
    "scenes": sorted(scene_ids),
    "warmupDurationMs": warmup["durationMs"],
    "armStretchDurationMs": arm_stretch["durationMs"],
    "sideStretchDurationMs": side_stretch["durationMs"],
    "victoryDurationMs": victory["durationMs"],
    "goodbyeDurationMs": goodbye["durationMs"],
    "squatDurationMs": squat["durationMs"],
    "speakingDemoDurationMs": speaking["durationMs"],
    "speechCueCount": len(speech_timeline["cues"]),
    "armContinuityOverlaps": arm_overlap_checks,
    "renderer": "checked separately by the workflow's CairoSVG render step"
}, ensure_ascii=False, indent=2))
