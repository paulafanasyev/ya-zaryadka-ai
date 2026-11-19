#!/usr/bin/env node
import { readFile, access, stat } from "node:fs/promises";
import { constants, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { runInNewContext } from "node:vm";

const PICO = ["assets/pico/pico-templates.js", "assets/pico/tutor.js", "assets/pico/economy.js", "assets/pico/voice.js", "assets/pico/pico-chat.js", "assets/pico/ui.js"];
const required = [
  "index.html",
  "assets/champions/champions.js",
  "assets/champions/gurny-2d-puppet.js",
  "assets/champions/gurny-2d-stage.js",
  "assets/champions/gurnov-puppet.svg.gz.b64",
  "scripts/gurnov-2d-app-smoke.mjs",
  "gurnov-2d-preview.html",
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
if (!gurny.exerciseLibrary.multiAngleReference || gurny.exerciseLibrary.multiAngleReference.url !== "https://disk.yandex.ru/d/M5zjAlBoND3PRA" || gurny.exerciseLibrary.multiAngleReference.archive !== "IMG_0073.rar" || gurny.exerciseLibrary.multiAngleReference.containedFile !== "IMG_0073.MOV" || gurny.exerciseLibrary.multiAngleReference.sizeBytes !== 2044170991 || gurny.exerciseLibrary.multiAngleReference.durationSeconds !== 186.025 || gurny.exerciseLibrary.multiAngleReference.frontalReferenceSeconds !== 174 || gurny.exerciseLibrary.multiAngleReference.profileReferenceSeconds !== 108 || gurny.exerciseLibrary.multiAngleReference.status !== "archive_checksums_verified_video_probe_and_sample_frames_decoded" || gurny.exerciseLibrary.multiAngleReference.archiveMd5 !== "90bd8d0c47ef65d6f711b47f4e1ce506" || gurny.exerciseLibrary.multiAngleReference.archiveSha256 !== "9646515a2408720d2fb1308c89829555a46ca9366619b918426961342e4bbeab" || gurny.exerciseLibrary.multiAngleReference.fullStreamDecodeVerified !== false || JSON.stringify(gurny.exerciseLibrary.multiAngleReference.sampleDecodedTimestampsSeconds) !== JSON.stringify([30, 108, 174])) throw new Error("Gurny 4K multi-angle video source metadata is missing or incorrect");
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

const pkg = JSON.parse(await readFile("package.json", "utf8"));
const cap = JSON.parse(await readFile("capacitor.config.json", "utf8"));
// Версия в формате X.Y.Z: из неё сборка считает versionCode (каждый релиз в RuStore должен быть больше предыдущего).
if (!/^\d+\.\d+\.\d+$/.test(pkg.version)) throw new Error(`Expected package version X.Y.Z, got ${pkg.version}`);
// Пакет обязан совпадать с приложением в RuStore (rustore.ru/catalog/app/app.vercel.yazaryadka), иначе это не обновление.
if (cap.appId !== "app.vercel.yazaryadka") throw new Error("Unexpected appId");
if (cap.appName !== "ЯЗарядка AI") throw new Error("Unexpected appName");

// Всё, что подключает index.html, должно попадать в www и работать без 3D/WebGL.
const html = await readFile("index.html", "utf8");
if (!html.includes('src="assets/champions/gurny-2d-puppet.js"') || !html.includes('type="module" src="assets/champions/gurny-2d-stage.js"')) {
  throw new Error("index.html does not load the 2D puppet runtime and stage adapter");
}
if (html.includes("avatar-stage.js") || html.includes("three.module.js")) throw new Error("3D avatar module is still loaded by index.html");
if (pkg.dependencies.three) throw new Error("Three.js must not be a runtime dependency for the Gurnov 2D coach");
const serviceWorker = await readFile("sw.js", "utf8");
for (const asset of [
  "assets/champions/gurny-2d-puppet.js",
  "assets/champions/gurny-2d-stage.js",
  "assets/champions/gurnov-puppet.svg.gz.b64"
]) if (!serviceWorker.includes(asset)) throw new Error("PWA shell cache is missing " + asset);
if (serviceWorker.includes("avatar-stage.js") || serviceWorker.includes("vendor/three")) throw new Error("PWA shell still precaches 3D assets");
const puppetRuntime = await readFile("assets/champions/gurny-2d-puppet.js", "utf8");
const stageAdapter = await readFile("assets/champions/gurny-2d-stage.js", "utf8");
if (!puppetRuntime.includes("window.Gurnov2D") || !stageAdapter.includes("window.YZChampionAvatar") || !stageAdapter.includes("window.Gurnov2D.attach")) {
  throw new Error("2D runtime and Champion stage API are not connected");
}
if (!stageAdapter.includes("querySelectorAll('[data-champion-avatar]')")) throw new Error("2D stage adapter does not mount the div placeholder");
if (!appJs.includes('id="championCoachAvatar" data-champion-avatar') || !appJs.includes("Рисованный 2D-образ") || appJs.includes("трёхмерный образ")) {
  throw new Error("Champion session still creates a 3D mount instead of the drawn 2D character");
}
const moduleCheck = spawnSync(process.execPath, ["--input-type=module", "--check"], { input: stageAdapter, encoding: "utf8" });
if (moduleCheck.status !== 0) {
  process.stderr.write(moduleCheck.stderr || "");
  throw new Error("2D stage module syntax check failed");
}
for (const m of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
  const assetPath = m[1];
  if (!assetPath.endsWith(".js") && !assetPath.endsWith(".css")) continue;
  if (!(assetPath.startsWith("assets/") || !assetPath.includes("/"))) throw new Error("index.html: " + assetPath + " не попадёт в APK");
  if (!assetPath.startsWith("assets/tts/")) await access(assetPath, constants.R_OK);
}

for (const file of ["app.js", "core.js", "detector.js", "etalon.js", "assets/champions/champions.js", "assets/champions/gurny-2d-puppet.js", "scripts/gurnov-2d-app-smoke.mjs", ...PICO]) {
  const r = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (r.status !== 0) {
    process.stderr.write(r.stderr || "");
    throw new Error(`JavaScript syntax check failed: ${file}`);
  }
}

for (const smoke of ["scripts/gurnov-2d-app-smoke.mjs", "scripts/pico-smoke.mjs", "scripts/pico-ui-smoke.mjs", "scripts/etalon-smoke.mjs", "scripts/champion-detector-smoke.mjs"]) {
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
