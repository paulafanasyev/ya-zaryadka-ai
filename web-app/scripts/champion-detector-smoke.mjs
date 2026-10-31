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

// Static integration checks: the coach occupies the requested bottom-left quarter,
// starts hidden until the first mapped clip, and takes audio priority when enabled.
const appSource = readFileSync("app.js", "utf8");
const styleSource = readFileSync("style.css", "utf8");
const videoApiSource = readFileSync("../api/champion-video.js", "utf8");
const avatarStageSource = readFileSync("assets/champions/avatar-stage.js", "utf8");
const appIndexSource = readFileSync("index.html", "utf8");
const swSource = readFileSync("sw.js", "utf8");
assert.ok(appIndexSource.includes('type="module" src="assets/champions/avatar-stage.js"'), "3D avatar module must be loaded by the app");
assert.ok(avatarStageSource.includes('../../vendor/three/three.module.js'), "3D renderer must use the locally vendored Three.js build");
assert.ok(swSource.includes("return c.add(path).catch(function () { return null; });"), "missing optional Three.js asset must not block service worker installation");
assert.ok(!avatarStageSource.includes('cdn.jsdelivr.net/npm/three@'), "runtime 3D rendering must not depend on a CDN");
assert.ok(avatarStageSource.includes('import("../../vendor/three/three.module.js")'), "3D module must dynamically import the local vendored package");
assert.ok(avatarStageSource.includes("setPose: function"), "3D prototype must expose exercise pose changes");
assert.ok(avatarStageSource.includes("TARGET_FPS = 30"), "3D preview must cap its frame rate for mobile efficiency");
assert.ok(avatarStageSource.includes("IntersectionObserver"), "off-screen 3D canvases must stop rendering");
assert.ok(avatarStageSource.includes("forceContextLoss"), "removed canvases must release WebGL contexts");
assert.ok(avatarStageSource.includes('addEventListener("webglcontextlost"'), "3D renderer must handle WebGL context loss");
assert.ok(avatarStageSource.includes('removeEventListener("scroll", syncRender, true)'), "fallback viewport listeners must be cleaned up");
assert.ok(appSource.includes("coachVideo.removeAttribute('src')"), "workout teardown must release the source video resource");
assert.ok(appSource.includes("coachPanel.hidden = true"), "coach overlay must be hidden after workout teardown");
assert.ok(avatarStageSource.includes("setVisible: function"), "3D renderer must expose visibility controls");
assert.ok(avatarStageSource.includes("const active = new Map()"), "renderer must track and dispose canvases removed while idle");
assert.ok(avatarStageSource.includes("rect.bottom <= 0"), "renderer must pause when the canvas is outside the viewport");
assert.ok(appSource.includes("S.phase !== 'rest') {"), "original audio must remain paused during workout rests");
assert.ok(appSource.includes("setVisible(canvas, false)"), "video mode must suspend the hidden 3D canvas");
assert.ok(appSource.includes("setPaused('championAvatarCanvas', true)"), "3D avatar must pause during workout rests");
assert.ok(appSource.includes("S.phase !== 'rest'"), "original video must not start while the workout is resting");
assert.ok(appSource.includes("S.phase === 'rest'"), "switching to 3D mode during rest must preserve the pause");
assert.ok(avatarStageSource.includes("PHOTO_FACE_DATA_URI"), "the approved frontal face reference must be embedded in the 3D model");
assert.ok(avatarStageSource.includes("addPhotoFace") && avatarStageSource.includes("CanvasTexture"), "the face reference must be mapped to curved 3D surfaces");
assert.ok(avatarStageSource.includes("addSovietChestMark") && avatarStageSource.includes("СССР"), "the white tracksuit must carry the requested USSR inscription");
assert.ok(avatarStageSource.includes("addProfileSilhouette") && avatarStageSource.includes("new THREE.ExtrudeGeometry(beardShape"), "the model must retain 3D beard and ear volume in profile view");
assert.ok(avatarStageSource.includes("const skull = ball(parent, mat.skin") && avatarStageSource.includes("rearHairGeometry") && avatarStageSource.includes("upperHairGeometry"), "the head must keep continuous skull and silver hair volume behind the photo face");
assert.ok(avatarStageSource.includes("photoBlinkLeft") && avatarStageSource.includes("mat.blinkLid"), "the photo-textured face must keep visible animated eyelids");
assert.ok(avatarStageSource.includes("const noseBridge = 0.036") && avatarStageSource.includes("const noseTip = 0.044"), "the face surface must contain a real 3D nose bridge and tip projection");
assert.ok(appSource.includes('id="championAvatarCanvas"'), "3D avatar canvas must be wired into the workout");
assert.ok(appSource.includes("championCoachMode: 'avatar'"), "3D avatar must be the default workout coach mode");
assert.ok(appSource.includes("персональная 3D-модель v2 с лицевой фототекстурой из IMG_9844.MOV"), "the workout should identify the individualized reference prototype");
assert.ok(avatarStageSource.includes('gurny-photo-reference-v2'), "the personalized Gurny avatar profile must be versioned");
assert.ok(avatarStageSource.includes("mat.beardLight") && avatarStageSource.includes("mat.jacket") && avatarStageSource.includes("mat.blue"), "the prototype should contain distinct age, tracksuit and facial materials");
assert.ok(avatarStageSource.includes("rig.eyeLeft") && avatarStageSource.includes("blinkPhase"), "the prototype should expose basic facial animation");
assert.ok(appSource.includes("Персональная модель v2 по IMG_9844.MOV"), "the workout must identify the photo-textured Gurny model v2");
assert.ok(appSource.includes("идентификация инструктора в этом длинном файле ещё проверяется"), "the long archive routine must not be misattributed before full review");

assert.ok(appSource.includes("toggleChampionCoachMode"), "user must be able to switch to original video");
assert.ok(appSource.includes("if (video) video.muted = true;"), "switching back to the 3D avatar must mute the original video");
assert.ok(appSource.includes("if (S.championCoachSound) Music.stop(0.1); else Music.resume();"), "background music must remain off while original coach audio is active");
assert.ok(appSource.includes("!(S && S.championRoutine && S.championCoachSound)"), "music toggle must not override original coach audio priority");
assert.ok(appSource.includes("!last && !S.championCoachSound"), "inter-exercise fanfare must not overlap original coach audio");
assert.ok(styleSource.includes(".champion-avatar-pip-canvas"), "3D avatar PiP must have dedicated sizing");
assert.ok(appSource.includes('id="championCoachPip"'), "coach mini-player must start hidden");
assert.ok(appSource.includes("Видео упражнения") && appSource.includes("Видео упражнения из архива"), "archive movement clips must not be mislabeled as Gurny's original video");
assert.ok(appSource.includes("Включить звук видео"), "archive clip audio control must be labeled generically");
assert.ok(appSource.includes("setChampionCoachClip(routineMove)"), "current movement must select its source clip");
assert.ok(appSource.includes("S.championRoutine && S.championCoachSound"), "original coach audio must suppress Pico TTS");
assert.ok(appSource.includes("Music.stop(0.25)"), "background music must stop for the original coach voice");
assert.ok(appSource.includes("video.controls = true;"), "native controls must appear when mobile autoplay is blocked");
assert.ok(styleSource.includes("width:clamp(104px,25%,160px)"), "coach mini-player must use quarter-width sizing");
assert.ok(styleSource.includes("left:10px"), "coach mini-player must stay in the bottom-left corner");
for (const movement of gurny.exerciseLibrary.movements) {
  assert.ok(videoApiSource.includes("'" + movement.video + "'"), "source clip is not allow-listed: " + movement.video);
}

assert.ok(catalog.champions.find((item) => item.id === "vladimir-gurny")?.exerciseLibrary?.coachReferenceVideo === "IMG_9844.MOV", "Gurny's coaching reference video must be explicit in the catalog");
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

console.log("Champion detector smoke: PASS (9 mapped clips, 3 new movement counters)");
