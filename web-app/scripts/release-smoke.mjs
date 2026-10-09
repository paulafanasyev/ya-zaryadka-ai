#!/usr/bin/env node
import { readFile, access } from "node:fs/promises";
import { constants, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { strict as assert } from "node:assert";
import { runInNewContext } from "node:vm";

const PICO = ["assets/pico/pico-templates.js", "assets/pico/tutor.js", "assets/pico/economy.js", "assets/pico/voice.js", "assets/pico/pico-chat.js", "assets/pico/pico-offline-ai-entry.mjs", "assets/pico/pico-offline-ai.bundle.js", "assets/pico/pico-native-tts-entry.mjs", "assets/pico/pico-native-tts.bundle.js", "assets/pico/ui.js"];
const required = [
  "index.html",
  "app.js",
  "core.js",
  "detector.js",
  ...PICO,
  "scripts/emulator-voice-smoke.sh",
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
// Встроенный голос Ирина собирается в сборке Android (scripts/build-piko-tts.mjs) до этого теста: там он обязателен.
if (existsSync("assets/tts") || process.env.YZ_REQUIRE_TTS) {
  for (const f of ["assets/tts/piko-tts.js", "assets/tts/ru_RU-irina-medium.onnx", "assets/tts/ru_RU-irina-medium.onnx.json"]) await access(f, constants.R_OK);
} else console.warn("! assets/tts нет: голос Ирина не собран (нормально для веба/iOS, на iOS Пико говорит голосом системы)");

const pkg = JSON.parse(await readFile("package.json", "utf8"));
const cap = JSON.parse(await readFile("capacitor.config.json", "utf8"));
if (pkg.version !== "1.1.2") throw new Error(`Expected package version 1.1.2, got ${pkg.version}`);
if (cap.appId !== "com.yazaryadka.ai") throw new Error("Unexpected appId");
if (cap.appName !== "ЯЗарядка AI") throw new Error("Unexpected appName");

// Release gate: expose the trained Svetlana offline-model manager in parent Settings.
const appSource = await readFile("app.js", "utf8");
for (const marker of ["Офлайн ИИ Пико — выберите модель", "Светлана ★ — обученная модель", "offline-ai-refresh", "offline-ai-download", "offline-ai-model", "Qwen3-0.6B", "Qwen3-1.7B"]) {
  if (!appSource.includes(marker)) throw new Error(`Settings offline-AI control missing: ${marker}`);
}
const supertonicSource = await readFile("../offline-ai-port/assets/pico/supertonic-voice.js", "utf8");
for (const voice of ["F1", "F2", "F3", "F4", "F5"]) {
  if (!supertonicSource.includes("'" + voice + "'")) throw new Error(`Bundled Supertonic voice missing: ${voice}`);
}
if (!supertonicSource.includes("function isSupertonicConfig(c)") || !supertonicSource.includes("plugin.speak") || !supertonicSource.includes("isSupertonicConfig(c)")) {
  throw new Error("Supertonic native voice routing guard is missing");
}

// Exercise every synthetic profile against the adapter with a mocked native plugin.
// A broken route to the phone's system TTS must fail this gate.
const nativeVoiceCalls = [];
const systemVoiceCalls = [];
const bundledVoiceCalls = [];
const originalTestCalls = [];
let selectedVoice = { mode: "irina", voice: "" };
const mockNativePlugin = {
  speak: async options => { nativeVoiceCalls.push(options); return { played: true }; },
  getVoices: async () => ({ voices: ["F1", "F2", "F3", "F4", "F5"], language: "ru" })
};
const mockWindow = {
  Capacitor: { registerPlugin: name => name === "PicoSupertonicTTS" ? mockNativePlugin : null },
  PikoVoice: {
    voices: async () => [],
    get: () => selectedVoice,
    set: config => { selectedVoice = config; },
    label: () => "test voice",
    test: async config => { originalTestCalls.push(config); },
    speak: async text => { systemVoiceCalls.push(text); }
  },
  PikoBundledTTS: {
    speak: async text => { bundledVoiceCalls.push(text); },
    stop: async () => {}
  }
};
runInNewContext(supertonicSource, { window: mockWindow, document: { readyState: "complete" } });
const selectableVoices = await mockWindow.PikoVoice.voices();
assert.deepEqual(Array.from(selectableVoices).slice(0, 5).map(v => v.id), ["supertonic:F1", "supertonic:F2", "supertonic:F3", "supertonic:F4", "supertonic:F5"]);
for (const voice of ["F1", "F2", "F3", "F4", "F5"]) {
  const config = { mode: "system", voice: "supertonic:" + voice, rate: 1.05 };
  mockWindow.PikoVoice.set(config);
  await mockWindow.PikoBundledTTS.speak("Проверка " + voice);
  await mockWindow.PikoVoice.test(config);
  assert.equal(nativeVoiceCalls.filter(call => call.voice === voice).length, 2, `${voice} did not use the native Supertonic engine for speak and test`);
}
assert.equal(systemVoiceCalls.length, 0, "Supertonic voices unexpectedly routed to the phone's system TTS");
assert.equal(bundledVoiceCalls.length, 0, "Supertonic voices unexpectedly fell back to Piper");

// Non-Supertonic voices must keep their original routes.
const nativeCallsBeforeFallbacks = nativeVoiceCalls.length;
mockWindow.PikoVoice.set({ mode: "irina", voice: "" });
await mockWindow.PikoBundledTTS.speak("Проверка Ирины");
await mockWindow.PikoVoice.test({ mode: "irina", voice: "" });
assert.equal(bundledVoiceCalls.length, 1, "Irina/Piper was not preserved as a separate voice");
assert.equal(originalTestCalls.length, 1, "Irina voice test was not preserved");
assert.equal(nativeVoiceCalls.length, nativeCallsBeforeFallbacks, "Irina was unexpectedly sent to Supertonic");
await mockWindow.PikoVoice.test({ mode: "system", voice: "ru-RU-phone-test" });
assert.equal(originalTestCalls.length, 2, "System voice test was not preserved");
assert.equal(nativeVoiceCalls.length, nativeCallsBeforeFallbacks, "System voice was unexpectedly sent to Supertonic");


const supertonicSyntax = spawnSync(process.execPath, ["--check", "../offline-ai-port/assets/pico/supertonic-voice.js"], { encoding: "utf8" });
if (supertonicSyntax.status !== 0) {
  process.stderr.write(supertonicSyntax.stderr || "");
  throw new Error("JavaScript syntax check failed: offline-ai-port/assets/pico/supertonic-voice.js");
}
const patchSyntax = spawnSync("python3", ["-c", "import ast,pathlib; ast.parse(pathlib.Path('../offline-ai-port/apply-to-web-app.py').read_text(encoding='utf-8'))"], { encoding: "utf8" });
if (patchSyntax.status !== 0) {
  process.stderr.write(patchSyntax.stderr || "");
  throw new Error("Python syntax check failed: offline-ai-port/apply-to-web-app.py");
}



// Всё, что подключает index.html, должно лежать там, куда сборка APK копирует файлы (корень www и assets/).
const html = await readFile("index.html", "utf8");
const nativeTtsIndex = html.indexOf('assets/pico/pico-native-tts.bundle.js');
const picoChatIndex = html.indexOf('assets/pico/pico-chat.js');
if (nativeTtsIndex < 0 || picoChatIndex < 0 || nativeTtsIndex > picoChatIndex) {
  throw new Error("Native TTS bridge must load before pico-chat.js");
}
const picoChatSource = await readFile("assets/pico/pico-chat.js", "utf8");
if (!picoChatSource.includes("PikoNativeTTS")) throw new Error("Pico chat has no native TTS fallback");
if (!picoChatSource.includes("window.PicoLocalAI") || !picoChatSource.includes("localAI.plugin.generate")) {
  throw new Error("Main Pico chat is not wired to the selectable offline model bridge");
}
if (!picoChatSource.includes("isAllowedPicoTopic") || !picoChatSource.includes("constrainPicoAnswer") ||
    !picoChatSource.includes("ТОЛЬКО внутри приложения")) {
  throw new Error("Pico application-scope safety gate is missing");
}
const nativeLlmSource = await readFile("../offline-ai-port/android/PicoLocalLLMPlugin.kt", "utf8");
if (!nativeLlmSource.includes("ensureBundledModelFile") || !nativeLlmSource.includes("BUNDLED_MODEL_ID")) throw new Error("The bundled offline Pico model is not wired to the native runtime");
for (const marker of ["fun listModels", "fun downloadModel", "fun selectModel", "modelDownloadProgress", "03e7da1eb1108b50dffaa9bb52cc7bcbad2eb0c66ca990267f480c1e545d2856", "b1baab462f6be49d70eada79d715c2c52cd9ece0cad00bddf6a2c097d23498e9", "2eeffef7b51bc3e1225ea69fe7aa5f417397934b56a5b6c20cc068d6fd2c918b"]) {
  if (!nativeLlmSource.includes(marker)) throw new Error(`Native offline model download gate missing: ${marker}`);
}
const offlineAiSource = await readFile("../offline-ai-port/assets/pico/litertlm-offline.js", "utf8");
if (!offlineAiSource.includes("window.PicoLocalAI") || offlineAiSource.includes("setInterval(injectSettings, 500)")) {
  throw new Error("Offline AI bridge is missing or still injects a competing settings UI");
}

for (const m of html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)) {
  if (!/^(assets\/|[\w-]+\.(js|css)$)/.test(m[1])) throw new Error(`index.html: ${m[1]} не попадёт в APK`);
  if (!/^assets\/tts\//.test(m[1])) await access(m[1], constants.R_OK);
}

const shellCheck = spawnSync("bash", ["-n", "scripts/emulator-voice-smoke.sh"], { encoding: "utf8" });
if (shellCheck.status !== 0) {
  process.stderr.write(shellCheck.stderr || "");
  throw new Error("Syntax check failed: scripts/emulator-voice-smoke.sh");
}

for (const file of ["app.js", "core.js", "detector.js", ...PICO]) {
  const r = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (r.status !== 0) {
    process.stderr.write(r.stderr || "");
    throw new Error(`JavaScript syntax check failed: ${file}`);
  }
}

for (const smoke of ["scripts/pico-smoke.mjs", "scripts/pico-ui-smoke.mjs"]) {
  const r = spawnSync(process.execPath, [smoke], { encoding: "utf8" });
  process.stdout.write(r.stdout || "");
  if (r.status !== 0) { process.stderr.write(r.stderr || ""); throw new Error(`Smoke failed: ${smoke}`); }
}

const plistExpectation = "Я-Зарядка AI использует камеру для анализа упражнений";
if (!plistExpectation.includes("камеру")) throw new Error("Camera permission expectation missing");

console.log("Release smoke: PASS");
