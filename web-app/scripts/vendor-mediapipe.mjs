#!/usr/bin/env node
// Встраивает распознавание позы (MediaPipe Pose Landmarker) в приложение: web-app/vendor/mediapipe.
// app.js сначала ищет модель здесь и только если её нет, идёт на jsDelivr и Google, которые из РФ бывают недоступны.
// Запускается сам после npm install (postinstall). В CI ошибка валит сборку, чтобы APK не уехал без модели;
// локально это только предупреждение. YZ_VENDOR_OPTIONAL=1 делает ошибку предупреждением и в CI.
import { mkdir, copyFile, readdir, readFile, stat, rename, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "vendor", "mediapipe");
const PKG = join(ROOT, "node_modules", "@mediapipe", "tasks-vision");
const MODEL = "pose_landmarker_lite.task";
const MODEL_URL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/" + MODEL;
const MIN_MODEL = 1_000_000;
const strict = !!process.env.CI && !process.env.YZ_VENDOR_OPTIONAL;

function bail(msg) {
  if (strict) { console.error("✗ MediaPipe: " + msg); process.exit(1); }
  console.warn("! MediaPipe: " + msg + ". Приложение возьмёт модель позы из интернета.");
  process.exit(0);
}

async function get(url) {
  let last;
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(120_000) });
      if (!r.ok) throw new Error("HTTP " + r.status);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) {
      last = e;
      await new Promise((ok) => setTimeout(ok, 2000 * (i + 1)));
    }
  }
  throw last;
}

if (!existsSync(join(PKG, "vision_bundle.mjs"))) bail("нет пакета @mediapipe/tasks-vision в node_modules");
const { version } = JSON.parse(await readFile(join(PKG, "package.json"), "utf8"));

await mkdir(join(OUT, "wasm"), { recursive: true });
for (const f of ["vision_bundle.mjs", "LICENSE"]) if (existsSync(join(PKG, f))) await copyFile(join(PKG, f), join(OUT, f));

// The npm package declares Apache-2.0 but does not ship a top-level LICENSE file.
// Keep the official license next to the bundled runtime for redistribution compliance.
const licenseFile = join(OUT, "LICENSE");
if (!existsSync(licenseFile)) {
  try {
    const license = await get("https://www.apache.org/licenses/LICENSE-2.0.txt");
    if (license.length < 10_000) bail("Apache-2.0 LICENSE download looks incomplete");
    await writeFile(licenseFile, license);
  } catch (e) {
    bail("could not obtain Apache-2.0 LICENSE (" + (e && e.message ? e.message : e) + ")");
  }
}
const wasm = (await readdir(join(PKG, "wasm"))).filter((n) => /\.(js|wasm)$/.test(n));
if (!wasm.some((n) => n.endsWith(".wasm"))) bail("в пакете нет wasm-файлов");
for (const n of wasm) await copyFile(join(PKG, "wasm", n), join(OUT, "wasm", n));

const model = join(OUT, MODEL);
if (!existsSync(model) || (await stat(model)).size < MIN_MODEL) {
  let buf;
  try { buf = await get(MODEL_URL); } catch (e) { bail("не скачалась модель " + MODEL_URL + " (" + (e && e.message) + ")"); }
  if (buf.length < MIN_MODEL) bail("модель подозрительно маленькая: " + buf.length + " байт");
  await writeFile(model + ".part", buf);
  await rename(model + ".part", model);
}

const size = (await stat(model)).size;
await writeFile(join(OUT, "SOURCE.txt"), [
  "MediaPipe Tasks Vision " + version + " (Apache-2.0): npm @mediapipe/tasks-vision",
  "Pose model: " + MODEL_URL + " (" + size + " bytes)",
  "Embedded by web-app/scripts/vendor-mediapipe.mjs",
  ""
].join("\n"));
console.log("MediaPipe Pose встроен: vendor/mediapipe (tasks-vision " + version + ", модель " + Math.round(size / 1024) + " КБ, файлов wasm: " + wasm.length + ")");
