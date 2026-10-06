// Проверка эталонных упражнений Пико: эталон из записи → пакет → каталог, живой детектор считает повторы и ловит ошибки.
//   node scripts/pico-smoke.mjs
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const C = require("../core.js"), YZ = require("../detector.js"), T = require("../assets/pico/pico-templates.js");
const fail = (m) => { console.error("✗ " + m); process.exit(1); };
// синтетические приседания (ноги и плечи двигаются синусом), руки сгибаются при arms = 1
function squat({ reps = 4, depth = 1, ms = 1200, arms = 0 }) {
  const out = [], total = reps * ms;
  for (let t = 0; t <= total + 400; t += 1000 / 30) {
    const ph = t < total ? (1 - Math.cos((2 * Math.PI * t) / ms)) / 2 : 0, k = ph * depth, P = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 1 }));
    const set = (i, x, y) => { P[i] = { x, y, visibility: 1 }; };
    set(11, 0.45, 0.3 + 0.12 * k); set(12, 0.55, 0.3 + 0.12 * k); set(23, 0.46, 0.55 + 0.15 * k); set(24, 0.54, 0.55 + 0.15 * k);
    set(25, 0.46 + 0.12 * k, 0.72); set(26, 0.54 + 0.12 * k, 0.72); set(27, 0.46, 0.9); set(28, 0.54, 0.9);
    set(13, 0.42, 0.42); set(14, 0.58, 0.42); set(15, 0.42 + 0.12 * arms * ph, 0.52 - 0.05 * arms * ph); set(16, 0.58 - 0.12 * arms * ph, 0.52 - 0.05 * arms * ph);
    out.push({ t: Math.round(t), P });
  }
  return out;
}
const tpl = T.buildTemplate({ id: "prised_ruki", name: "Присед с руками", frames: squat({ reps: 4 }), norms: [5, 8, 10], cue: "Колени над стопами." });
if (T.install({ format: "pico-exercises", version: 1, exercises: [tpl] }, C, YZ) !== 1) fail("пакет не подключился");
const ex = C.EXERCISES.tpl_prised_ruki; if (!ex || ex.kind !== "tpl:prised_ruki" || C.targetFor(ex, 8) !== 8) fail("упражнение не попало в каталог");
if (!C.PROGRAMS.some((p) => p.id === "pico-new" && p.exercises.includes("tpl_prised_ruki"))) fail("нет программы «Новые упражнения»");
if (!YZ.createDetector("squat").supported) fail("сломались встроенные упражнения");
const run = (frames) => { const d = YZ.createDetector(ex.kind), reps = [], forms = []; for (const f of frames) for (const e of d.update(f.P, f.t)) (e.type === "rep" ? reps : forms).push(e.type === "rep" ? e : e.id); return { reps, forms, score: C.computeScore([reps]) }; };
const good = run(squat({ reps: 6 })), bad = run(squat({ reps: 5, depth: 0.5 })), arms = run(squat({ reps: 5, arms: 1 }));
if (good.reps.length !== 6 || good.score.total < 85) fail(`чистая попытка: ${good.reps.length} повторов, ${good.score.total}/100`);
if (bad.score.total > good.score.total - 30 || !bad.forms.includes("tpl_shallow")) fail(`мелкие повторы не распознаны: ${bad.score.total}/100 ${bad.forms}`);
const elbow = arms.forms.find((f) => /elbow/.test(f)); if (!elbow || !C.FORM_HINTS[elbow]) fail(`ошибка рук не найдена: ${arms.forms}`);
console.log(`✓ эталон: чистая ${good.reps.length} повт. ${good.score.total}/100, мелкая ${bad.score.total}/100 («${C.FORM_HINTS.tpl_shallow}»), руки: «${C.FORM_HINTS[elbow]}»`);
