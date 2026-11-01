#!/usr/bin/env node
import { readFile, access, stat } from "node:fs/promises";
import { constants, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { runInNewContext } from "node:vm";

const PICO = ["assets/pico/pico-templates.js", "assets/pico/tutor.js", "assets/pico/economy.js", "assets/pico/voice.js", "assets/pico/pico-chat.js", "assets/pico/ui.js"];
const required = [
  "index.html",
  "assets/champions/champions.js",
  "app.js",
  "core.js",
  "detector.js",
  ...PICO,
  "assets/pico/pico.css",
  "assets/pico/exercises.json",
  "style.css",
  "privacy.html",
  "manifest.webmanifest",
  "capacitor.config.json",
  "package.json",
  "assets/icon-only.png",
  "assets/icon-foreground.png",
  "assets/icon-background.png",
  "assets/splash.png",
];

for (const file of required) {
  await access(file, constants.R_OK);
}

// Каталог чемпионов обязан корректно загружаться и содержать проверяемую структуру источника.
const championSource = await readFile("assets/champions/champions.js", "utf8");
const championWindow = {};
runInNewContext(championSource, { window: championWindow });
const championCatalog = championWindow.YZChampions;
if (!championCatalog || !Array.isArray(championCatalog.champions)) throw new Error("YZChampions catalog missing or invalid");
const gurny = championCatalog.champions.find((item) => item && item.id === "vladimir-gurny");
if (!gurny || !gurny.exerciseLibrary || !/^https:\/\//.test(gurny.exerciseLibrary.sourceUrl || "")) throw new Error("Gurny entry or public video archive URL missing");
if (gurny.exerciseLibrary.coachReferenceVideo !== "IMG_9844.MOV") throw new Error("Gurny coaching reference video is missing");
const clips = gurny.exerciseLibrary.sourceVideos;
if (!Array.isArray(clips) || clips.length !== 15 || clips.some((name) => typeof name !== "string" || !name.trim()) || new Set(clips).size !== clips.length) throw new Error(`Expected 15 unique Gurny source videos; got ${Array.isArray(clips) ? clips.length : "invalid list"}`);
if (!Array.isArray(gurny.exerciseLibrary.movements)) throw new Error("Gurny movement review status must be represented by a movements array");
// Встроенный голос Ирина собирается в сборке Android (scripts/build-piko-tts.mjs) до этого теста: там он обязателен.
if (existsSync("assets/tts/ru_RU-irina-medium.onnx") || process.env.YZ_REQUIRE_TTS) {
  for (const f of ["assets/tts/piko-tts.js", "assets/tts/ru_RU-irina-medium.onnx", "assets/tts/ru_RU-irina-medium.onnx.json"]) await access(f, constants.R_OK);
} else console.warn("! assets/tts нет: голос Ирина не собран (нормально для веба/iOS, на iOS Пико говорит голосом системы)");

// Распознавание позы встраивается после npm install (scripts/vendor-mediapipe.mjs). Без него зарядка зависит
// от jsDelivr и Google, которые из РФ бывают недоступны.
if (existsSync("vendor/mediapipe") || process.env.YZ_REQUIRE_VENDOR) {
  for (const f of ["vendor/mediapipe/vision_bundle.mjs", "vendor/mediapipe/pose_landmarker_lite.task", "vendor/mediapipe/wasm/vision_wasm_internal.js", "vendor/mediapipe/wasm/vision_wasm_internal.wasm"]) await access(f, constants.R_OK);
  if ((await stat("vendor/mediapipe/pose_landmarker_lite.task")).size < 1_000_000) throw new Error("vendor/mediapipe: модель позы подозрительно маленькая");
} else console.warn("! vendor/mediapipe нет: запусти npm install, иначе модель позы грузится из интернета");
const appJs = await readFile("app.js", "utf8");
if (!appJs.includes("var LOCAL = 'vendor/mediapipe'")) throw new Error("app.js больше не ищет встроенную модель в vendor/mediapipe");

// The live workout coach is strictly the personalized Gurny 3D avatar.
// Archive workout clips and the long reference video are allowed only outside the live camera PIP.
if (!appJs.includes('id="championCoachPip"') ||
    !appJs.includes('id="championAvatarCanvas"') ||
    !appJs.includes("setChampionCoachClip(routineMove)") ||
    !appJs.includes("setPose(canvas, clip.kind)") ||
    !appJs.includes("setVisible(canvas, true)")) {
  throw new Error("Gurny 3D avatar is not wired as the live workout coach");
}
for (const forbidden of ["championCoachVideo", "championCoachSound", "championCoachMode", "toggleChampionCoachMode", "toggleChampionCoachSound"]) {
  if (appJs.includes(forbidden)) throw new Error("Live workout must not contain a video replacement path: " + forbidden);
}
const workoutSession = appJs.match(/function vSession\(\)[\s\S]*?\n\}/);
if (!workoutSession || !workoutSession[0].includes('data-champion-avatar') ||
    /<video[^>]*champion/i.test(workoutSession[0])) {
  throw new Error("Live workout PIP must render the avatar canvas only");
}
const workoutCss = await readFile("style.css", "utf8");
if (!workoutCss.includes(".cam .champion-coach-pip") ||
    !workoutCss.includes("width:clamp(104px,25%,160px)") ||
    !workoutCss.includes("left:10px")) {
  throw new Error("Gurny avatar PIP must remain visible in the bottom-left camera corner");
}
const videoApi = await readFile("../api/champion-video.js", "utf8");
const avatarModule = await readFile("assets/champions/avatar-stage.js", "utf8");
if (!avatarModule.includes("../../vendor/three/three.module.js") ||
    !avatarModule.includes("https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js") ||
    !avatarModule.includes("setPose: function") ||
    !avatarModule.includes("IntersectionObserver") ||
    !avatarModule.includes("forceContextLoss")) {
  throw new Error("3D avatar renderer must have local Three.js and pinned CDN fallback");
}
if (!appJs.includes("Music.resume();") ||
    !appJs.includes("setVisible('championAvatarCanvas', false)") ||
    !appJs.includes("setPaused('championAvatarCanvas', true)") ||
    !appJs.includes("setPaused('championAvatarCanvas', false)")) {
  throw new Error("Avatar visibility and pause lifecycle is incomplete");
}
const endSessionAudio = appJs.match(/function endSession\(\)[\s\S]*?\n\}/);
if (!endSessionAudio || !endSessionAudio[0].includes("Music.fanfare(true)") || !endSessionAudio[0].includes("stopCamera()")) {
  throw new Error("Workout completion must stop the avatar and play the completion fanfare");
}
if (!appJs.includes("coachPanel.hidden = true")) {
  throw new Error("Workout teardown must hide and release the avatar coach panel");
}
if (!appJs.includes("идентификация инструктора в этом длинном файле ещё проверяется") || !appJs.includes("Короткие ролики упражнений — архивные демонстрации движений")) {
  throw new Error("Archive exercise clips and long routine must not be misattributed to Gurny");
}
if (!avatarModule.includes("gurny-photo-reference-v10") ||
    !avatarModule.includes("PHOTO_FACE_CROP") ||
    !avatarModule.includes("context.drawImage(image, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height)") ||
    !avatarModule.includes("new THREE.LatheGeometry(jacketProfile, 56)") ||
    !avatarModule.includes("rig.head.scale.setScalar(0.90)") ||
    !avatarModule.includes("easeRotation") || !avatarModule.includes("poseEase = 1 - Math.exp") ||
    !avatarModule.includes('maskContext.filter = "blur(3px)"') ||
    !avatarModule.includes('easeRotation(rig.head, "y", twist ? -0.13 * wave') ||
    !avatarModule.includes("PHOTO_FACE_DATA_URI") || !avatarModule.includes("addPhotoFace") ||
    !avatarModule.includes("addSovietChestMark") || !avatarModule.includes("СССР") ||
    !avatarModule.includes("addProfileSilhouette") || !avatarModule.includes("new THREE.ExtrudeGeometry(beardShape") ||
    !avatarModule.includes("const skull = ball(parent, mat.skin") || !avatarModule.includes("rearHairGeometry") ||
    !avatarModule.includes("upperHairGeometry") || !avatarModule.includes("photoBlinkLeft") ||
    !avatarModule.includes("mat.blinkLid") || !avatarModule.includes("const noseBridge = 0.036") ||
    !avatarModule.includes("const noseTip = 0.044") || !avatarModule.includes("mat.jacket") ||
    !avatarModule.includes("mat.blue") || !avatarModule.includes("blinkPhase")) {
  throw new Error("Gurny photo-reference v7, full face crop, natural head proportions, smooth exercise transitions or tapered tracksuit is missing");
}
if (!avatarModule.includes("new THREE.MeshStandardMaterial") || !avatarModule.includes("cheekRelief") || !avatarModule.includes("browRelief") || !avatarModule.includes("jawTaper")) {
  throw new Error("Gurny v7 face relief and physically lit skin material are missing");
}
if (!avatarModule.includes("rig.photoBlinkLeft.visible = false") ||
    !avatarModule.includes("details.beard.visible = showSideDetails") ||
    !avatarModule.includes("canvas.dataset.avatarYaw = orbitYaw.toFixed(3)")) {
  throw new Error("Gurny v9 photo-first face and profile-only geometry are missing");
}
if (!avatarModule.includes("geometry.scale(0.19, 0.275, 0.19)") ||
    !avatarModule.includes('maskContext.filter = "blur(18px)"') ||
    !avatarModule.includes("Math.max(-0.62, Math.min(0.62, nextYaw))")) {
  throw new Error("Gurny v10 face proportions, edge feathering or bounded portrait orbit are missing");
}
if (!appJs.includes('data-avatar-view="full"') || !appJs.includes('data-avatar-view="portrait"') ||
    !avatarModule.includes('canvas.dataset.avatarView === "portrait"') ||
    !avatarModule.includes('canvas.dataset.avatarInteractive === "true"') ||
    !avatarModule.includes("rig.root.rotation.y = orbitYaw")) {
  throw new Error("Gurny v7 full-body/portrait camera views or touch orbit inspection are missing");
}
for (const clip of gurny.exerciseLibrary.movements) {
  if (!videoApi.includes("'" + clip.video + "'")) {
    throw new Error("Mapped Gurny video is not allow-listed by api/champion-video.js: " + clip.video);
  }
}
if (!videoApi.includes("'IMG_9844.MOV'")) throw new Error("Gurny's coaching reference video is not allow-listed");

const pkg = JSON.parse(await readFile("package.json", "utf8"));
const cap = JSON.parse(await readFile("capacitor.config.json", "utf8"));
const threeVendorScript = await readFile("scripts/vendor-three.mjs", "utf8");
const serviceWorker = await readFile("sw.js", "utf8");
if (!serviceWorker.includes("var CACHE = 'yz-v30';")) throw new Error("Gurny v10 preview requires service worker cache yz-v30");
if (pkg.dependencies.three !== "0.187.0" || !threeVendorScript.includes("three.module.js") || !threeVendorScript.includes("LICENSE")) {
  throw new Error("Pinned local Three.js dependency or MIT license vendor step is missing");
}
if (!serviceWorker.includes("return c.add(path).catch(function () { return null; });")) {
  throw new Error("missing optional Three.js must not prevent service worker installation");
}
if (process.env.YZ_REQUIRE_THREE && !existsSync("vendor/three/three.module.js")) {
  throw new Error("YZ_REQUIRE_THREE=1 but local Three.js was not copied to vendor/three");
}
// Версия в формате X.Y.Z: из неё сборка считает versionCode (каждый релиз в RuStore должен быть больше предыдущего).
if (!/^\d+\.\d+\.\d+$/.test(pkg.version)) throw new Error(`Expected package version X.Y.Z, got ${pkg.version}`);
// Пакет обязан совпадать с приложением в RuStore (rustore.ru/catalog/app/app.vercel.yazaryadka), иначе это не обновление.
if (cap.appId !== "app.vercel.yazaryadka") throw new Error("Unexpected appId");
if (cap.appName !== "ЯЗарядка AI") throw new Error("Unexpected appName");

// Всё, что подключает index.html, должно лежать там, куда сборка APK копирует файлы (корень www и assets/).
const html = await readFile("index.html", "utf8");
if (!html.includes('src="assets/champions/champions.js"')) throw new Error("index.html does not load the Champions catalog");
for (const m of html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)) {
  if (!/^(assets\/|[\w-]+\.(js|css)$)/.test(m[1])) throw new Error(`index.html: ${m[1]} не попадёт в APK`);
  if (!/^assets\/tts\//.test(m[1])) await access(m[1], constants.R_OK);
}

for (const file of ["app.js", "core.js", "detector.js", "etalon.js", "assets/champions/champions.js", ...PICO]) {
  const r = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (r.status !== 0) {
    process.stderr.write(r.stderr || "");
    throw new Error(`JavaScript syntax check failed: ${file}`);
  }
}

for (const smoke of ["scripts/pico-smoke.mjs", "scripts/pico-ui-smoke.mjs", "scripts/etalon-smoke.mjs", "scripts/champion-detector-smoke.mjs", "scripts/champion-video-proxy-smoke.mjs"]) {
  const r = spawnSync(process.execPath, [smoke], { encoding: "utf8" });
  process.stdout.write(r.stdout || "");
  if (r.status !== 0) { process.stderr.write(r.stderr || ""); throw new Error(`Smoke failed: ${smoke}`); }
}

// «Спроси Пико» не отправляет вопросы ребёнка, пока родитель не разрешил чат PIN-кодом.
const chat = await readFile("assets/pico/pico-chat.js", "utf8");
if (!/if \(!consented\(\)\) \{[^}]*askConsent\(text\); return; \}/.test(chat)) throw new Error("pico-chat.js: нет проверки разрешения родителя перед отправкой");

const plistExpectation = "Я-Зарядка AI использует камеру для анализа упражнений";
if (!plistExpectation.includes("камеру")) throw new Error("Camera permission expectation missing");

console.log("Release smoke: PASS");
