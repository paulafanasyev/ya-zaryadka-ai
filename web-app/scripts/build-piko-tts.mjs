#!/usr/bin/env node
import { mkdir, writeFile, copyFile, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { build } from "esbuild";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ASSET = join(ROOT, "assets", "tts");
const WASM = join(ASSET, "wasm");
const MODEL = "ru_RU-irina-medium";
const HF = "https://huggingface.co/rhasspy/piper-voices/resolve/main/ru/ru_RU/irina/medium/";
const PIPER = "https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/";
const MODEL_URL = HF + MODEL + ".onnx";
const CONFIG_URL = HF + MODEL + ".onnx.json";

function sh(cmd, args, cwd = ROOT) {
  execFileSync(cmd, args, { cwd, stdio: "inherit" });
}

async function download(url, out) {
  if (existsSync(out)) return;
  sh("curl", ["-L", "--fail", "--retry", "3", "--retry-delay", "2", "-o", out, url]);
}

await mkdir(WASM, { recursive: true });
await download(MODEL_URL, join(ASSET, MODEL + ".onnx"));
await download(CONFIG_URL, join(ASSET, MODEL + ".onnx.json"));
await download(PIPER + "piper_phonemize.wasm", join(ASSET, "piper_phonemize.wasm"));
await download(PIPER + "piper_phonemize.data", join(ASSET, "piper_phonemize.data"));

const ortDist = join(ROOT, "node_modules", "onnxruntime-web", "dist");
const ortFiles = await readdir(ortDist);
for (const name of ortFiles) {
  if (name.endsWith(".wasm")) await copyFile(join(ortDist, name), join(WASM, name));
}

const wrapper = [
  'import { TtsSession, CachedFileReader } from "@jtsage/piper-tts-web";',
  '',
  'const VOICE_ID = "' + MODEL + '";',
  'const assetRoot = new URL("./assets/tts/", document.baseURI);',
  'const fileUrl = (name) => new URL(name, assetRoot).href;',
  '',
  'const reader = new CachedFileReader({',
  '  useLocalCache: true,',
  '  customLoader: async (url) => {',
  '    const name = String(url).split("/").pop();',
  '    if (name === VOICE_ID + ".onnx" || name === VOICE_ID + ".onnx.json") {',
  '      const res = await fetch(fileUrl(name), { cache: "force-cache" });',
  '      if (!res.ok) throw new Error("Bundled Piko voice asset unavailable: " + name + " (" + res.status + ")");',
  '      return res.blob();',
  '    }',
  '    return null;',
  '  }',
  '});',
  '',
  'let sessionPromise = null;',
  'let audio = null;',
  'let audioUrl = null;',
  '',
  'async function getSession() {',
  '  if (!sessionPromise) {',
  '    sessionPromise = TtsSession.create({',
  '      voiceId: VOICE_ID,',
  '      fileReader: reader,',
  '      allowLocalModels: true,',
  '      fallbackStrategy: "local",',
  '      wasmPaths: {',
  '        onnxWasm: fileUrl("wasm/"),',
  '        piperData: fileUrl("piper_phonemize.data"),',
  '        piperWasm: fileUrl("piper_phonemize.wasm")',
  '      },',
  '      logger: (msg) => console.debug("[PikoTTS]", msg)',
  '    });',
  '  }',
  '  return sessionPromise;',
  '}',
  '',
  'async function stop() {',
  '  if (audio) { try { audio.pause(); } catch {} try { audio.currentTime = 0; } catch {} }',
  '  if (audioUrl) { URL.revokeObjectURL(audioUrl); audioUrl = null; }',
  '  audio = null;',
  '}',
  '',
  'async function speak(text) {',
  '  if (!text) return;',
  '  const wav = await (await getSession()).predict(text);',
  '  await stop();',
  '  audioUrl = URL.createObjectURL(wav);',
  '  audio = new Audio(audioUrl);',
  '  audio.preload = "auto";',
  '  await new Promise((resolve, reject) => {',
  '    audio.addEventListener("ended", resolve, { once: true });',
  '    audio.addEventListener("error", () => reject(new Error("Bundled Piko audio playback failed")), { once: true });',
  '    audio.play().catch(reject);',
  '  });',
  '  await stop();',
  '}',
  '',
  'window.PikoBundledTTS = { voiceId: VOICE_ID, ready: getSession, stop, speak, isBundled: true };',
].join("\\n");

await build({
  stdin: { contents: wrapper, resolveDir: ROOT, sourcefile: "piko-tts-entry.js", loader: "js" },
  bundle: true, format: "iife", platform: "browser", target: "es2020",
  outfile: join(ASSET, "piko-tts.js"), legalComments: "none", sourcemap: false, minify: true
});

await writeFile(join(ASSET, "IRINA-MODEL-NOTICE.txt"), [
  "Piko bundled offline voice: ru_RU-irina-medium (PiperTTS).",
  "Source: https://huggingface.co/rhasspy/piper-voices/tree/main/ru/ru_RU/irina/medium",
  "Model file: ru_RU-irina-medium.onnx",
  "The piper-voices repository is MIT licensed; model-card dataset licensing should be reviewed separately for redistribution.",
  ""
].join("\n"));

console.log("Piko offline TTS: PASS");
console.log("Bundled:", MODEL);