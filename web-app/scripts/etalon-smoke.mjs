// Проверка «Эталона из видео» без браузера: кадры MediaPipe (как из видео 16:9 и 9:16) → toFrame → эталон →
// пакет exercises.json → приложение считает повторы по эталону и замечает мелкие повторы.
//   node scripts/etalon-smoke.mjs
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const T = require("../assets/pico/pico-templates.js");
const fail = (m) => { console.error("✗ " + m); process.exit(1); };

const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, "etalon.js"), "utf8"), ctx, { filename: "etalon.js" });
const E = ctx.window.YZEtalon; if (!E) fail("etalon.js не отдал YZEtalon");

if (E.slug("Присед с хлопком!") !== "prised_s_hlopkom") fail("slug: " + E.slug("Присед с хлопком!"));
if (E.slug("  Jumping Jack 2 ") !== "jumping_jack_2") fail("slug латиница");
if (JSON.stringify(E.norms("5", "", 99)) !== "[5,1,60]") fail("norms: границы");
if (JSON.stringify(E.norms(5, 7, 10)) !== "[5,7,10]") fail("norms обычные");

// Кадры как из MediaPipe: координаты 0..1 по ширине и высоте кадра. aspect — ширина/высота видео.
function squatVideo({ reps = 4, depth = 1, ms = 1400, aspect = 16 / 9, fps = 15 }) {
  const out = [], total = reps * ms;
  for (let t = 0; t <= total + 500; t += 1000 / fps) {
    const ph = t < total ? (1 - Math.cos((2 * Math.PI * t) / ms)) / 2 : 0, k = ph * depth;
    const P = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.99 }));
    // человек ~0.1 ширины кадра в 16:9; в «реальных» единицах x * aspect
    const X = (x) => 0.5 + (x - 0.5) / aspect, set = (i, x, y) => { P[i] = { x: X(x), y, visibility: 0.99 }; };
    set(0, 0.5, 0.2 + 0.12 * k);
    set(11, 0.45, 0.3 + 0.12 * k); set(12, 0.55, 0.3 + 0.12 * k); set(23, 0.46, 0.55 + 0.15 * k); set(24, 0.54, 0.55 + 0.15 * k);
    set(25, 0.46 + 0.12 * k, 0.72); set(26, 0.54 + 0.12 * k, 0.72); set(27, 0.46, 0.9); set(28, 0.54, 0.9);
    set(13, 0.42, 0.42); set(14, 0.58, 0.42); set(15, 0.42, 0.52); set(16, 0.58, 0.52);
    out.push(E.toFrame(P, t, aspect));
  }
  return out;
}

for (const aspect of [16 / 9, 9 / 16]) {
  const frames = squatVideo({ reps: 4, aspect });
  const tpl = T.buildTemplate({ frames, id: E.slug("Присед тест"), name: "Присед тест", cue: "Колени над стопами.", kind: "reps", norms: E.norms(5, 8, 10) });
  if (!/^knee_|^hip_/.test(tpl.primary)) fail(`главный сустав не колено/бедро: ${tpl.primary}`);
  const self = T.evaluate(tpl, frames).reps.length;
  if (self < 3 || self > 4) fail(`на самом эталоне ${self} повт. вместо 4`);
  const good = T.evaluate(tpl, squatVideo({ reps: 6, aspect, ms: 1200 }));
  const bad = T.evaluate(tpl, squatVideo({ reps: 5, aspect, depth: 0.5 }));
  if (good.reps.length !== 6) fail(`чистые повторы: ${good.reps.length} из 6 (aspect ${aspect.toFixed(2)})`);
  if (!bad.errors.includes("tpl_shallow")) fail(`мелкие повторы не замечены (aspect ${aspect.toFixed(2)}): ${bad.errors}`);
  const lines = E.describe(tpl, T.evaluate(tpl, frames));
  if (!lines.some((l) => /Главный сустав/.test(l))) fail("describe без главного сустава");
}

// Удержание
const holdFrames = squatVideo({ reps: 1, depth: 0, ms: 6000 });
const hold = T.buildTemplate({ frames: holdFrames, id: "tsaplya_test", name: "Цапля тест", kind: "hold" });
if (!hold.pose || T.evaluate(hold, holdFrames).reps.length < 4) fail("удержание не считается");

// Пакет
let pack = E.mergePack({ format: "pico-exercises", version: 0, exercises: [] }, { id: "a", name: "A" });
pack = E.mergePack(pack, { id: "b", name: "B" });
pack = E.mergePack(pack, { id: "a", name: "A2" });
if (pack.version !== 3 || pack.exercises.length !== 2 || pack.exercises.find((e) => e.id === "a").name !== "A2") fail("mergePack: " + JSON.stringify(pack));
if (E.mergePack(null, { id: "x" }).format !== "pico-exercises") fail("mergePack без базы");

console.log("✓ эталон из видео: 16:9 и 9:16 — эталон строится, 6/6 чистых повторов, мелкие ловятся; удержание и пакет exercises.json работают");
