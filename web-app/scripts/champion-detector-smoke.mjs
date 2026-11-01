#!/usr/bin/env node
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const Core = require("../core.js");
const Detector = require("../detector.js");
const catalogModule = require("../assets/champions/champions.js");
const catalog = catalogModule.YZChampions;
const gurny = catalog?.champions?.find((item) => item.id === "vladimir-gurny");

// Static integration checks: live workout coaching is avatar-only.
// Archive recordings remain available on the preparation/profile pages, never as a substitute in the live camera PIP.
const appSource = readFileSync("app.js", "utf8");
const styleSource = readFileSync("style.css", "utf8");
const videoApiSource = readFileSync("../api/champion-video.js", "utf8");
const avatarStageSource = readFileSync("assets/champions/avatar-stage.js", "utf8");
const appIndexSource = readFileSync("index.html", "utf8");
const swSource = readFileSync("sw.js", "utf8");
assert.ok(appIndexSource.includes('type="module" src="assets/champions/avatar-stage.js"'), "3D avatar module must be loaded by the app");
assert.ok(avatarStageSource.includes('../../vendor/three/three.module.js'), "3D renderer must prefer the locally vendored Three.js build");
assert.ok(avatarStageSource.includes('import("../../vendor/three/three.module.js")'), "3D module must dynamically import local Three.js first");
assert.ok(avatarStageSource.includes('https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js'), "pinned CDN fallback must be present when local vendoring is unavailable");
assert.ok(swSource.includes("return c.add(path).catch(function () { return null; });"), "missing optional Three.js asset must not block service worker installation");
assert.ok(avatarStageSource.includes("setPose: function"), "3D prototype must expose exercise pose changes");
assert.ok(avatarStageSource.includes("TARGET_FPS = 30"), "3D preview must cap its frame rate for mobile efficiency");
assert.ok(avatarStageSource.includes("IntersectionObserver"), "off-screen 3D canvases must stop rendering");
assert.ok(avatarStageSource.includes("forceContextLoss"), "removed canvases must release WebGL contexts");
assert.ok(avatarStageSource.includes('addEventListener("webglcontextlost"'), "3D renderer must handle WebGL context loss");
assert.ok(avatarStageSource.includes('removeEventListener("scroll", syncRender, true)'), "fallback viewport listeners must be cleaned up");
assert.ok(avatarStageSource.includes("setVisible: function"), "3D renderer must expose visibility controls");
assert.ok(avatarStageSource.includes("const active = new Map()"), "renderer must track and dispose canvases removed while idle");
assert.ok(avatarStageSource.includes("rect.bottom <= 0"), "renderer must pause when the canvas is outside the viewport");
assert.ok(appSource.includes("coachPanel.hidden = true"), "coach overlay must be hidden after workout teardown");
assert.ok(appSource.includes("setVisible('championAvatarCanvas', false)"), "avatar must be suspended after workout teardown");
assert.ok(appSource.includes("setPaused('championAvatarCanvas', true)"), "3D avatar must pause during workout rests");
assert.ok(appSource.includes("setPaused('championAvatarCanvas', false)"), "3D avatar must resume after workout pauses");
assert.ok(avatarStageSource.includes("PHOTO_FACE_DATA_URI"), "the approved frontal face reference must be embedded in the 3D model");
assert.ok(avatarStageSource.includes("addPhotoFace") && avatarStageSource.includes("CanvasTexture"), "the face reference must be mapped to curved 3D surfaces");
assert.ok(avatarStageSource.includes("addSovietChestMark") && avatarStageSource.includes("СССР"), "the white tracksuit must carry the requested USSR inscription");
assert.ok(avatarStageSource.includes("addProfileSilhouette") && avatarStageSource.includes("new THREE.ExtrudeGeometry(beardShape"), "the model must retain 3D beard and ear volume in profile view");
assert.ok(avatarStageSource.includes("const skull = ball(parent, mat.skin") && avatarStageSource.includes("rearHairGeometry") && avatarStageSource.includes("upperHairGeometry"), "the head must keep continuous skull and silver hair volume behind the photo face");
assert.ok(avatarStageSource.includes("photoBlinkLeft") && avatarStageSource.includes("mat.blinkLid"), "the photo-textured face must keep visible animated eyelids");
assert.ok(avatarStageSource.includes("const noseBridge = 0.036") && avatarStageSource.includes("const noseTip = 0.044"), "the face surface must contain a real 3D nose bridge and tip projection");
assert.ok(avatarStageSource.includes("new THREE.MeshStandardMaterial") && avatarStageSource.includes("roughness: 0.86"), "the photographic face must respond to 3D scene lighting");
assert.ok(avatarStageSource.includes("cheekRelief") && avatarStageSource.includes("browRelief") && avatarStageSource.includes("jawTaper"), "the face mesh must include low-amplitude cheek, brow and jaw relief");
assert.ok(appSource.includes('data-avatar-view="full"') && appSource.includes('data-avatar-view="portrait"'), "the Gurny preview must provide separate full-body and face close-up views");
assert.ok(avatarStageSource.includes('canvas.dataset.avatarView === "portrait"') && avatarStageSource.includes('camera.position.set(0, 2.06, 1.70)'), "the portrait canvas must use a dedicated close-up camera");
assert.ok(avatarStageSource.includes('canvas.dataset.avatarInteractive === "true"') && avatarStageSource.includes("pointerdown") && avatarStageSource.includes("rig.root.rotation.y = orbitYaw"), "the user must be able to rotate the avatar to inspect facial and body profiles");
assert.ok(avatarStageSource.includes("details.beard.visible = showSideDetails") && avatarStageSource.includes("part.visible = showSideDetails"), "procedural beard, ears and temples must be revealed only for side inspection");
assert.ok(avatarStageSource.includes("rig.photoBlinkLeft.visible = false") && avatarStageSource.includes("rig.photoBlinkRight.visible = false"), "static photo eyelids must not be covered by misaligned synthetic blink overlays");
assert.ok(avatarStageSource.includes("canvas.dataset.avatarYaw = orbitYaw.toFixed(3)"), "avatar yaw must be observable for three-quarter preview validation");
assert.ok(avatarStageSource.includes("geometry.scale(0.19, 0.275, 0.19)") && avatarStageSource.includes('maskContext.filter = "blur(18px)"'), "the frontal face mesh must use adult head proportions and a feathered texture edge");
assert.ok(avatarStageSource.includes("Math.max(-0.62, Math.min(0.62, nextYaw))") && avatarStageSource.includes("Math.abs(Math.sin(orbitYaw)) > 0.75"), "portrait orbit must remain in a stable three-quarter range while full-body inspection can rotate freely");
assert.ok(appSource.includes('id="championAvatarCanvas"'), "3D avatar canvas must be wired into the workout");
assert.ok(appSource.includes("setChampionCoachClip(routineMove)"), "current movement must select the matching avatar pose");
assert.ok(appSource.includes("setPose(canvas, clip.kind)"), "each movement must update the avatar pose");
assert.ok(appSource.includes("panel.hidden = false") && appSource.includes("canvas.hidden = false"), "the avatar must be revealed during the exercise");
assert.ok(appSource.includes("Персональный 3D-аватар Гурного: лицо по IMG_9844.MOV"), "the workout must identify the personalized Gurny avatar");
assert.ok(appSource.includes("персональная 3D-модель v11: новое фотолицо из оригинального IMG_9844.MOV, точная маска волос и бороды, сохранённые пропорции без растяжения"), "the profile must explain the reference-based reconstruction");
assert.ok(avatarStageSource.includes('gurny-photo-reference-v11'), "the personalized Gurny avatar profile must be versioned");
assert.ok(avatarStageSource.includes("PHOTO_FACE_CROP") && avatarStageSource.includes("context.drawImage(image, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height)"), "the photographic face must be cropped to the head rather than stretched with the room and jacket background");
assert.ok(avatarStageSource.includes("x: 0, y: 0, width: 1, height: 1") && avatarStageSource.includes("traceFaceSilhouette") && avatarStageSource.includes('maskContext.filter = "blur(18px)"'), "the original undistorted face crop must use a hair-and-beard silhouette mask with a feathered edge");
assert.ok(avatarStageSource.includes('const PHOTO_FACE_DATA_URI = "data:image/jpeg;base64,'), "the face texture must use the newly extracted original video crop");
assert.ok(avatarStageSource.includes("rig.head.scale.setScalar(0.90)"), "the head must keep adult human proportions relative to the body");
assert.ok(avatarStageSource.includes("new THREE.LatheGeometry(jacketProfile, 56)"), "the tracksuit torso must use a continuous tapered 3D shell");
assert.ok(avatarStageSource.includes('easeRotation(rig.head, "y", twist ? -0.13 * wave'), "the head must counter-rotate during torso twists");
assert.ok(avatarStageSource.includes("mat.beardLight") && avatarStageSource.includes("mat.jacket") && avatarStageSource.includes("mat.blue"), "the prototype should contain distinct age, tracksuit and facial materials");
assert.ok(avatarStageSource.includes("rig.eyeLeft") && avatarStageSource.includes("blinkPhase"), "the prototype should expose basic facial animation");
assert.ok(avatarStageSource.includes("3D-контекст потерян. Обнови страницу"), "WebGL failures must explain how to recover the avatar, not switch to a video");
assert.ok(appSource.includes("идентификация инструктора в этом длинном файле ещё проверяется"), "the long archive routine must not be misattributed before full review");

const sessionMarkup = appSource.match(/function vSession\(\)[\s\S]*?\n\}/);
assert.ok(sessionMarkup && sessionMarkup[0].includes('data-champion-avatar'), "live coach session must contain the avatar canvas");
const liveVideoTags = sessionMarkup[0].match(/<video\b[^>]*>/g) || [];
assert.equal(liveVideoTags.length, 1, "the camera feed is the only video element in the live workout session");
assert.ok(liveVideoTags[0].includes('id="v"'), "the only live video element must be the user's camera, not a coach recording");
for (const forbidden of ["championCoachVideo", "championCoachSound", "championCoachMode", "toggleChampionCoachMode", "toggleChampionCoachSound"]) {
  assert.ok(!appSource.includes(forbidden), "live workout must not contain a video-replacement path: " + forbidden);
}
assert.ok(styleSource.includes(".champion-avatar-pip-canvas"), "3D avatar PiP must have dedicated sizing");
assert.ok(styleSource.includes('width:clamp(104px,25%,160px)'), "avatar PiP must use quarter-width sizing");
assert.ok(styleSource.includes("left:10px"), "avatar PiP must stay in the bottom-left corner");
assert.ok(!styleSource.includes(".champion-coach-pip video"), "no video-specific styles should remain in the live avatar PIP");
assert.ok(appSource.includes('id="championCoachPip"'), "avatar coach overlay must be present in the live session");
assert.ok(appSource.includes("setChampionCoachClip(routineMove)"), "the current movement must be sent to the avatar");
assert.ok(appSource.includes("function pauseChampionCoachAvatar()"), "the coach lifecycle must control the 3D avatar");
assert.ok(appSource.includes("Music.resume();"), "ambient workout music must resume without waiting for a video");
for (const movement of gurny.exerciseLibrary.movements) {
  assert.ok(videoApiSource.includes("'" + movement.video + "'"), "source clip is not allow-listed: " + movement.video);
}

assert.ok(gurny.exerciseLibrary.coachReferenceVideo === "IMG_9844.MOV", "Gurny's coaching reference video must be explicit in the catalog");
assert.ok(videoApiSource.includes("'IMG_9844.MOV'"), "Gurny's coaching reference video must be allowed by the streaming API");


function pose() {
  const p = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 1 }));
  const put = (i, x, y, z = 0) => { p[i] = { x, y, z, visibility: 1 }; };
  put(0, 0.5, 0.19);
  put(7, 0.46, 0.21); put(8, 0.54, 0.21);
  put(11, 0.4, 0.3); put(12, 0.6, 0.3);
  put(13, 0.38, 0.4); put(14, 0.62, 0.4);
  put(15, 0.37, 0.48); put(16, 0.63, 0.48);
  put(23, 0.43, 0.56); put(24, 0.57, 0.56);
  put(25, 0.42, 0.72); put(26, 0.58, 0.72);
  put(27, 0.42, 0.9); put(28, 0.58, 0.9);
  return p;
}

function countSequence(kind, frames) {
  const detector = Detector.createDetector(kind);
  assert.equal(detector.supported, true, kind + " detector must be supported");
  detector.reset(0);
  for (const [time, mutate] of frames) {
    const p = pose();
    if (mutate) mutate(p);
    detector.update(p, time);
  }
  return detector.count();
}

assert.ok(gurny, "Vladimir Gurny catalog entry must exist");
const lib = gurny.exerciseLibrary;
assert.equal(lib.sourceVideos.length, 15, "all source videos should remain in the archive inventory");
assert.equal(lib.movements.length, 9, "only visually mapped movement clips should be offered for counting");
assert.equal(new Set(lib.movements.map((m) => m.video)).size, lib.movements.length, "mapped clips must be unique");

for (const movement of lib.movements) {
  assert.ok(lib.sourceVideos.includes(movement.video), "mapped clip missing from source inventory: " + movement.video);
  assert.ok(Core.EXERCISES[movement.kind], "missing exercise definition for " + movement.kind);
  assert.equal(Detector.createDetector(movement.kind).supported, true, "missing detector for " + movement.kind);
}

assert.equal(countSequence("neck", [
  [0, null],
  [300, (p) => { p[7].y = 0.30; p[8].y = 0.12; }],
  [600, null],
]), 1, "neck detector should count a full tilt cycle");

assert.equal(countSequence("twist", [
  [0, null],
  [300, (p) => { p[11].z = 0.05; p[12].z = -0.05; }],
  [600, null],
]), 1, "twist detector should count a full twist cycle");

assert.equal(countSequence("trunk", [
  [0, null],
  [300, (p) => { p[11].y = 0.45; p[12].y = 0.45; }],
  [600, null],
]), 1, "trunk detector should count a bend-and-return cycle");

const smooth = Detector.smoother(0.5);
const first = pose(); first[11].z = 0.1;
const second = pose(); second[11].z = 0.3;
assert.equal(smooth(first)[11].z, 0.1);
assert.equal(smooth(second)[11].z, 0.2);

assert.ok(avatarStageSource.includes("easeRotation") && avatarStageSource.includes("poseEase = 1 - Math.exp"), "exercise poses must transition smoothly without snapping");

console.log("Champion detector smoke: PASS (9 mapped clips, 3 new movement counters)");
