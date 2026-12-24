#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { runInNewContext } from "node:vm";
import { spawnSync } from "node:child_process";

const fail = (message) => { throw new Error(message); };
const [html, app, serviceWorker, packageText, stage, runtime, faceRuntime, champions, encoded, profileLeft, profileRight, styleText, preview, exerciseProgram] = await Promise.all([
  readFile("index.html", "utf8"),
  readFile("app.js", "utf8"),
  readFile("sw.js", "utf8"),
  readFile("package.json", "utf8"),
  readFile("assets/champions/gurny-2d-stage.js", "utf8"),
  readFile("assets/champions/gurny-2d-puppet.js", "utf8"),
  readFile("assets/champions/gurnov-2d-face-expression.js", "utf8"),
  readFile("assets/champions/champions.js", "utf8"),
  readFile("assets/champions/gurnov-puppet.svg.gz.b64", "utf8"),
  readFile("assets/champions/gurnov-puppet-head-profile-left-layered-v1.0.svg", "utf8"),
  readFile("assets/champions/gurnov-puppet-head-profile-right-layered-v1.0.svg", "utf8"),
  readFile("style.css", "utf8"),
  readFile("gurnov-2d-preview.html", "utf8"),
  readFile("assets/champions/gurnov-exercise-program.js", "utf8")
]);
const headAssetName = stage.match(/const HEAD_URL = new URL\('([^']+)'/)?.[1];
if (!headAssetName || headAssetName.includes('/') || !headAssetName.endsWith('.svg')) {
  fail("2D stage must declare one local SVG head asset");
}
const headSvg = await readFile("assets/champions/" + headAssetName, "utf8");
const pkg = JSON.parse(packageText);
const puppetTag = html.indexOf('src="assets/champions/gurny-2d-puppet.js"');
const stageTag = html.indexOf('src="assets/champions/gurny-2d-stage.js"');
const faceTag = html.indexOf('src="assets/champions/gurnov-2d-face-expression.js"');
const exerciseProgramTag = html.indexOf('src="assets/champions/gurnov-exercise-program.js"');
if (puppetTag < 0 || faceTag < 0 || exerciseProgramTag < 0 || stageTag < 0 ||
    puppetTag > faceTag || faceTag > exerciseProgramTag || exerciseProgramTag > stageTag) {
  fail("2D rig, face controller and exercise catalog must load before the module stage adapter");
}
if (html.includes("avatar-stage.js") || html.includes("three.module.js")) fail("3D/WebGL stage must not be loaded");
if (!app.includes('id="championCoachAvatar" data-champion-avatar') || !app.includes("Рисованный 2D-образ")) fail("Champion workout must create the drawn 2D mount");
for (const view of ["front", "left_profile", "right_profile"]) {
  if (!app.includes('data-head-view="' + view + '"')) fail("Champion workout is missing the " + view + " head-view control");
}
if (!app.includes("YZChampionAvatar.setHeadView")) fail("Champion workout does not call the 2D head-view API");
if (!styleText.includes(".champion-head-view-controls") || !styleText.includes("aria-pressed")) fail("Champion head-view controls are not styled");
if (app.includes('<canvas id="championCoachAvatar"') || app.includes("трёхмерный") || app.includes("3D-модель") || app.includes("data-avatar-view-toggle")) fail("Legacy 3D canvas or view control remains in the Champion session");
if (!stage.includes("querySelectorAll('[data-champion-avatar]')") || !stage.includes("window.Gurnov2D.attach")) fail("2D adapter does not mount the 2D placeholder and rig");
if (!stage.includes("playExercise(exerciseId, repetitions = 1)") ||
    !stage.includes("window.GurnovExerciseProgram.buildSequence") ||
    !stage.includes("playSequence(steps, mode === 'loop')") ||
    !stage.includes("playExercise(target, exerciseId, repetitions = 1)")) {
  fail("2D adapter is missing finite exercise playback or its public API");
}
if (!exerciseProgram.includes("GurnovExerciseProgram") ||
    !exerciseProgram.includes("buildSequence") ||
    !exerciseProgram.includes("torso_tilts_turns") ||
    !exerciseProgram.includes("EXERCISE_NOT_READY")) {
  fail("Finite exercise catalog or safety gates are missing");
}
if (!runtime.includes("pauseSequence") || !runtime.includes("resumeSequence") || !stage.includes("playbackAction") || !stage.includes("window.Gurnov2D.pauseSequence()") || !stage.includes("window.Gurnov2D.resumeSequence()")) fail("2D playback pause/resume must preserve the current animation and respect visibility");
if (!stage.includes("function initialPlaybackState(") ||
    !stage.includes("stage.dataset.avatarPaused = canvas.dataset.avatarPaused || 'false'") ||
    !stage.includes("stage.dataset.avatarVisible = canvas.dataset.avatarVisible || 'true'") ||
    !stage.includes("stage.dataset.avatarPaused = paused ? 'true' : 'false'") ||
    !stage.includes("stage.dataset.avatarVisible = visible ? 'true' : 'false'")) {
  fail("2D stage must preserve pre-mount pause/visibility state across mounting and remounting");
}
const armsStart = stage.indexOf("case 'arms'");
const armsEnd = stage.indexOf("case 'trunkside'", armsStart);
if (armsStart < 0 || armsEnd < 0) fail("2D stage has no arm-raise choreography");
const armsCycle = stage.slice(armsStart, armsEnd);
for (const pose of ["neutral", "arms_out", "arms_up"]) {
  if (!armsCycle.includes("pose:'" + pose + "'")) fail("Arm-raise cycle is missing pose " + pose);
}
for (const alias of ["case 'armraise'", "case 'arm_raise'", "case 'warmup'"]) {
  if (!armsCycle.includes(alias)) fail("Arm-raise alias is missing: " + alias);
}
const previewControls = ["idle", "arms", "march", "squat", "neck", "twist", "trunk", "toes"];
if (!preview.includes('id="championCoachAvatar"') || !preview.includes("data-champion-avatar")) fail("2D preview has no champion avatar mount");
if (!preview.includes("assets/champions/gurny-2d-puppet.js") || !preview.includes("assets/champions/gurnov-2d-face-expression.js") || !preview.includes("assets/champions/gurny-2d-stage.js") || !preview.includes('data-expression="friendly"') || !preview.includes('id="faceBlink"')) fail("2D preview does not load the vector rig and stage");
if (!preview.includes("assets/champions/gurnov-exercise-program.js")) fail("2D preview must load the exercise program catalog");
for (const pose of previewControls) {
  if (!preview.includes('data-pose="' + pose + '"')) fail("2D preview is missing the " + pose + " control");
}
for (const view of ["front", "left_profile", "right_profile"]) {
  if (!preview.includes('data-head-view="' + view + '"')) fail("2D preview is missing the " + view + " head-view control");
}
if (/<video\b|(?:src|href)=["'][^"']+\.(?:mp4|mov|gif)(?:\?[^"']*)?["']|three\.module\.js|avatar-stage\.js/i.test(preview)) fail("3D/video preview assets must remain excluded");
const previewModule = preview.match(/<script type="module">([\s\S]*?)<\/script>/);
if (!previewModule) fail("2D preview controls script is missing");
const previewCheck = spawnSync(process.execPath, ["--input-type=module", "--check"], { input: previewModule[1], encoding: "utf8" });
if (previewCheck.status !== 0) {
  process.stderr.write(previewCheck.stderr || "");
  fail("2D preview module syntax check failed");
}

if (!stage.includes("fetch(SCRIPT_URL") || !stage.includes("gurnov-puppet.svg.gz.b64")) fail("2D adapter does not load the local vector puppet");
if (!stage.includes("HEAD_URL") || !stage.includes("currentHead.replaceWith(importedHead)")) fail("2D adapter does not replace the head with the photo-reference vector overlay");
if (pkg.dependencies.three) fail("Three.js remains a runtime dependency");
const cacheVersion = serviceWorker.match(/var CACHE = '([^']+)'/)?.[1];
if (!/^yz-v\d+$/.test(cacheVersion || "")) fail("PWA cache version is missing or malformed");
for (const profile of ["gurnov-puppet-head-profile-left-layered-v1.0.svg", "gurnov-puppet-head-profile-right-layered-v1.0.svg"]) {
  if (!serviceWorker.includes(profile)) fail("PWA offline shell is missing " + profile);
}
for (const asset of ["assets/champions/gurny-2d-puppet.js", "assets/champions/gurnov-2d-face-expression.js", "assets/champions/gurnov-exercise-program.js", "assets/champions/gurny-2d-stage.js", "assets/champions/gurnov-puppet.svg.gz.b64", "assets/champions/gurnov-puppet-head.svg", "assets/champions/" + headAssetName]) {
  if (!serviceWorker.includes(asset)) fail("PWA offline shell is missing " + asset);
}
if (serviceWorker.includes("avatar-stage.js") || serviceWorker.includes("vendor/three")) fail("PWA offline shell still references the 3D stage");

const moduleCheck = spawnSync(process.execPath, ["--input-type=module", "--check"], { input: stage, encoding: "utf8" });
if (moduleCheck.status !== 0) {
  process.stderr.write(moduleCheck.stderr || "");
  fail("2D stage ES module syntax check failed");
}
const svg = gunzipSync(Buffer.from(encoded.trim(), "base64")).toString("utf8");
const pathCount = svg.split("<path").length - 1;
if (pathCount !== 393) fail("Expected 393 authored body SVG paths, got " + pathCount);
const headMatch = headSvg.match(/<g\b(?=[^>]*\bid="head")([^>]*)>/);
const headPathCount = (headSvg.match(/<path\b/g) || []).length;
if (!headMatch || !/data-pivot="381,194"/.test(headMatch[1]) || headPathCount !== 39) {
  fail("Photo-reference head overlay must have pivot 381,194 and exactly 39 vector paths");
}
for (const [id, transform] of [["face_skin", "scale(.96 1)"], ["nose", "scale(.96 1)"]]) {
  const layer = headSvg.match(new RegExp('<g id="' + id + '"[^>]*>'));
  if (!layer || !layer[0].includes('transform="') || !layer[0].includes(transform)) fail("Missing static calibration on " + id);
}
const calibrationLayers = ["face_skin", "brows", "eyes", "nose", "moustache", "mouth", "beard"];
for (const id of calibrationLayers) {
  const layer = headSvg.match(new RegExp('<g id="' + id + '"[^>]*>'));
  if (!layer || !layer[0].includes("data-calibration-transform=")) fail("Missing calibrated transform on face layer " + id);
}
if (!headMatch[1].includes('data-face-revision="1.42.0"') || !headMatch[1].includes('data-sub-layer-revision="1.42.0"')) fail("Front head revision metadata is stale");
if (!headMatch[1].includes('data-calibration-reference="PHOTO-2026-11-04-10-09-49-13.jpg"') ||
    !headMatch[1].includes('data-calibration-secondary-reference="PHOTO-2026-11-04-10-09-49-11.jpg"') ||
    !headMatch[1].includes('data-calibration-status="archive-reviewed-provisional"')) {
  fail("Front head must retain the provenance and provisional status of its independent calibration reference");
}
if (!headMatch[1].includes('data-source-photo="PHOTO-2026-11-04-10-09-49-13.jpg"')) {
  fail("Front head overlay must remain anchored to its registered frontal photo reference");
}
if (/<(image|video|foreignObject)\b/i.test(headSvg) || /(?:href|xlink:href)="https?:/i.test(headSvg)) {
  fail("Head overlay must contain local vector paths only, with no raster/video/remote assets");
}
if (!stage.includes("startSpeaking()") || !stage.includes("stopSpeaking(duration)") || !stage.includes("basePathCount - oldHeadPathCount + overlayPathCount") || !stage.includes("expectedRuntimePathCount") || !stage.includes("data-face-revision")) {
  fail("Stage does not verify the replacement head's path count and revision");
}
if (!stage.includes("data-joint-cap") || !stage.includes("elbow-left") || !stage.includes("elbow-right")) {
  fail("Stage is missing the two vector elbow joint caps");
}
if (!stage.includes("setHeadView") || !stage.includes("HEAD_LEFT_URL") || !stage.includes("HEAD_RIGHT_URL") || !stage.includes("window.GurnovFaceExpression.attach") || !stage.includes("setExpression(name, duration)") || !stage.includes("faceExpressionRig.blink(duration)") || !stage.includes("setExpression(target, name, duration)") || !stage.includes("blink(target, duration)") || !stage.includes("scheduleBlink") || !stage.includes("const view = headController.getState().view") || !stage.includes("}, {view});") || !faceRuntime.includes("goatee") || !faceRuntime.includes("data-pivot")) {
  fail("Stage does not expose profile expression and blink control");
}
for (const [name, asset, view, source, expected] of [
  ["left profile", profileLeft, "true-left-profile", "PHOTO-2026-11-04-10-09-49-4.jpg", 34],
  ["right profile", profileRight, "true-right-profile", "PHOTO-2026-11-04-10-09-49-12.jpg", 34]
]) {
  const group = asset.match(/<g id="head"([^>]*)>/);
  const pathCount = (asset.match(/<path\b/g) || []).length;
  const featureLayerCount = (asset.match(/data-rig-layer="true"/g) || []).length;
  if (!group || !group[1].includes('data-view="' + view + '"') ||
      !group[1].includes('data-source-photo="' + source + '"') ||
      pathCount !== expected || featureLayerCount !== 11 ||
      !group[1].includes('data-rig-version="1.1.0"') ||
      asset.includes("<image") || asset.includes("<video") || asset.includes("<foreignObject")) {
    fail("Invalid independently layered " + name + " SVG source");
  }
}
const layerIds = [
  "pelvis", "torso", "neck", "head",
  "arm_left_upper", "arm_right_upper", "arm_left_forearm", "arm_right_forearm",
  "hand_left", "hand_right", "leg_left_thigh", "leg_right_thigh",
  "leg_left_shin", "leg_right_shin", "foot_left", "foot_right", "static_detail"
];
for (const id of layerIds) {
  if (!svg.includes('id="' + id + '"')) fail("Missing 2D puppet layer " + id);
}
if (svg.includes("<image") || svg.includes("<video") || svg.includes('href="http') || svg.includes('xlink:href="http')) {
  fail("Runtime puppet must be local vector paths, not a photo/video or remote asset");
}

const movementStart = champions.indexOf("movements: [");
if (movementStart < 0) fail("Gurny source movement list is missing");
const movementBlock = champions.slice(movementStart);
const movementKinds = movementBlock.split("kind: '").slice(1).map((part) => part.split("'")[0].toLowerCase());
const movementPoses = movementBlock.split("avatarPose: '").slice(1).map((part) => part.split("'")[0].toLowerCase());
for (const kind of new Set([...movementKinds, ...movementPoses])) {
  if (!stage.includes("case '" + kind + "'")) fail("No 2D choreography mapping for source movement " + kind);
}

const ids = [
  "pelvis", "torso", "neck", "head",
  "arm_left_upper", "arm_right_upper", "arm_left_forearm", "arm_right_forearm",
  "hand_left", "hand_right", "leg_left_thigh", "leg_right_thigh",
  "leg_left_shin", "leg_right_shin", "foot_left", "foot_right", "static_detail"
];
const pivots = {
  pelvis:"387,516", torso:"383,486", neck:"385,211", head:"381,194",
  arm_left_upper:"257,238", arm_right_upper:"511,238",
  arm_left_forearm:"221,401", arm_right_forearm:"585,401",
  hand_left:"215,535", hand_right:"591,535",
  leg_left_thigh:"322,520", leg_right_thigh:"447,520",
  leg_left_shin:"322,700", leg_right_shin:"434,700",
  foot_left:"302,884", foot_right:"433,884", static_detail:"383,406"
};
const nodes = new Map(ids.map((id) => [id, {
  getAttribute(name) { return name === "data-pivot" ? pivots[id] : null; },
  setAttribute() {}
}]));
const fakeSvg = {
  getElementById(id) { return nodes.get(id) || null; },
  querySelectorAll(selector) { return selector === "path" ? new Array(pathCount) : []; }
};
const sandbox = {
  window: {},
  performance: { now: () => 0 },
  requestAnimationFrame: () => 0,
  cancelAnimationFrame: () => {}
};
runInNewContext(runtime, sandbox, { filename: "gurny-2d-puppet.js" });
const rig = sandbox.window.Gurnov2D;
if (!rig) fail("Gurnov2D runtime did not register");
if (rig.poses.arms_out.arm_left_upper !== 50 || rig.poses.arms_up.arm_left_upper !== 110) fail("Arm exercise angles exceed the updated safe pose limits");
const report = rig.attach(fakeSvg);
if (report.layers !== 17 || report.pathCount !== 393) fail("2D rig attach report is inconsistent");
for (const pose of Object.keys(rig.poses)) await rig.setPose(pose, 0);
await rig.playSequence([{ pose: "march_left", duration: 0 }, { pose: "neutral", duration: 0 }], false);
if (Math.abs(rig.getState().pose.leg_left_thigh) > 0.001) fail("Sequence did not return to neutral");
if (!rig.getState().loaded || rig.getState().layers !== 17) fail("2D rig state is not ready");
const faceLayerIds = ["hair", "brows", "eyes", "moustache", "mouth", "beard"];
const faceCalibration = {
  hair: "",
  brows: "translate(383 0) scale(1 1) translate(-383 0)",
  eyes: "translate(383 0) scale(.9 1) translate(-383 0)",
  moustache: "translate(386.5 160) scale(.92 .78) translate(-386.5 -160)",
  mouth: "translate(386 0) scale(1 1) translate(-386 0)",
  beard: "translate(386 187) scale(1.08 1.1) translate(-386 -187)"
};
const faceNodes = new Map(faceLayerIds.map((id) => [id, {
  attrs: { "data-calibration-transform": faceCalibration[id] },
  getAttribute(name) { return this.attrs[name] ?? null; },
  setAttribute(name, value) { this.attrs[name] = value; }
}]));
const faceSandbox = { window: {}, performance: { now: () => 0 }, requestAnimationFrame: () => 0, cancelAnimationFrame: () => {} };
runInNewContext(faceRuntime, faceSandbox, { filename: "gurnov-2d-face-expression.js" });
const faceRig = faceSandbox.window.GurnovFaceExpression.attach({ getElementById(id) { return faceNodes.get(id) || null; } });
await faceRig.setExpression("friendly", 0);
await faceRig.setExpression("speaking", 0);
if (!faceNodes.get("mouth").getAttribute("transform").includes("scale(1 1.6500)")) fail("Speaking expression did not open the vector mouth layer");
await faceRig.setExpression("neutral", 0);
if (!faceRig.startSpeaking() || !faceRig.getState().isSpeaking) fail("Speaking-mouth loop did not start");
await faceRig.stopSpeaking(0);
if (faceRig.getState().isSpeaking || faceRig.getState().mouth !== 1) fail("Speaking-mouth loop did not stop at neutral");
for (const id of faceLayerIds) {
  const transform = faceNodes.get(id).getAttribute("transform") || "";
  if (faceCalibration[id] && !transform.includes(faceCalibration[id])) fail("Facial expression overwrote the calibrated geometry of " + id);
}
if (!faceNodes.get("beard").getAttribute("transform").includes("scale(1.08 1.1)")) fail("Goatee calibration is not preserved during expression changes");
faceRig.dispose();

const profileFaceLayerIds = ["hair", "brows", "eyes", "moustache", "mouth", "goatee"];
const profileFacePivots = { brows:"358,104", eyes:"358,114", moustache:"344,147", mouth:"348,154", goatee:"353,173" };
const profileFaceNodes = new Map(profileFaceLayerIds.map((id) => [id, {
  attrs: {},
  getAttribute(name) { return name === "data-pivot" ? profileFacePivots[id] ?? null : this.attrs[name] ?? null; },
  setAttribute(name, value) { this.attrs[name] = value; }
}]));
const profileFaceSandbox = { window: {}, performance: { now: () => 0 }, requestAnimationFrame: () => 0, cancelAnimationFrame: () => {} };
runInNewContext(faceRuntime, profileFaceSandbox, { filename: "gurnov-2d-face-expression-profile.js" });
const profileFaceRig = profileFaceSandbox.window.GurnovFaceExpression.attach({
  getElementById(id) { return profileFaceNodes.get(id) || null; }
}, { view: "left_profile" });
await profileFaceRig.setExpression("friendly", 0);
if (!profileFaceNodes.get("eyes").getAttribute("transform").includes("translate(358 114) scale(1 1.0200)")) fail("Left profile eye pivot is not applied");
if (!profileFaceNodes.get("goatee").getAttribute("transform").includes("rotate(-0.2500 353 173)")) fail("Left profile goatee layer is not animated");
await profileFaceRig.blink(0);
if (!profileFaceNodes.get("eyes").getAttribute("transform").includes("scale(1 1.0200)")) fail("Left profile blink did not restore the eye layer");
profileFaceRig.dispose();
console.log("Gurnov 2D app smoke: PASS (17 rig layers, 393 authored body paths, 2 dynamic elbow caps, 39/34/34 head-view sources, three-way app controls, safe arm angles, 17 named poses including isolated neck/twist/forward-bend/squat staging, offline profile assets; no 3D runtime)");
