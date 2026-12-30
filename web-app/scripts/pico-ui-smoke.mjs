// Прогон экранов Пико на игрушечном DOM (без браузера): магазин, кабинет родителя, рисование, математика,
// очередь изменений и её применение при «перезапуске». Ловит ошибки выполнения и проверяет экономику.
//   node scripts/pico-ui-smoke.mjs
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fail = (m) => { console.error("✗ " + m); process.exit(1); };

class El {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.children = []; this.attrs = {}; this.style = {}; this.ev = {}; this.parentNode = null; this._text = ""; this.hidden = false; this.width = 300; this.height = 300; this.value = ""; }
  get className() { return this.attrs.class || ""; } set className(v) { this.attrs.class = v; }
  get classList() { const el = this; return { add: (c) => { if (!el.className.split(" ").includes(c)) el.className = (el.className + " " + c).trim(); }, remove: (c) => { el.className = el.className.split(" ").filter((x) => x !== c).join(" "); }, contains: (c) => el.className.split(" ").includes(c) }; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === "hidden") this.hidden = true; if (k === "value") this.value = String(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  appendChild(c) { if (c.parentNode) c.remove(); c.parentNode = this; this.children.push(c); return c; }
  removeChild(c) { if (!c || c.parentNode !== this) throw new Error('Node is not a child'); this.children = this.children.filter((x) => x !== c); c.parentNode = null; return c; }
  insertBefore(c, ref) { if (c.parentNode) c.remove(); c.parentNode = this; const i = ref ? this.children.indexOf(ref) : -1; if (i < 0) this.children.push(c); else this.children.splice(i, 0, c); return c; }
  remove() { if (this.parentNode) { const p = this.parentNode; p.children = p.children.filter((x) => x !== this); this.parentNode = null; } }
  get firstChild() { return this.children[0] || null; } get lastChild() { return this.children[this.children.length - 1] || null; } get nextSibling() { const p = this.parentNode; return p ? p.children[p.children.indexOf(this) + 1] || null : null; }
  get textContent() { return this._text + this.children.map((c) => c.textContent).join(""); } set textContent(v) { this.children = []; this._text = String(v); }
  addEventListener(t, f) { (this.ev[t] ||= []).push(f); }
  fire(t, e = {}) { (this.ev[t] || []).forEach((f) => f({ preventDefault() {}, key: "", clientX: 10, clientY: 10, pointerId: 1, ...e })); }
  click() { this.fire("click"); }
  focus() {} setPointerCapture() {}
  getBoundingClientRect() { return { left: 0, top: 0, width: 300, height: 300 }; }
  getContext() { return new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } }); }
  toDataURL() { return "data:image/jpeg;base64,AAAA"; }
  matches(sel) { if (sel.startsWith("#")) return this.attrs.id === sel.slice(1); if (sel.startsWith(".")) return sel.slice(1).split(".").every((c) => this.className.split(" ").includes(c)); const m = sel.match(/^([a-z0-9]+)?(\.[\w-]+)?$/i); if (m) return (!m[1] || this.tagName === m[1].toUpperCase()) && (!m[2] || this.className.split(" ").includes(m[2].slice(1))); return false; }
  all(pred, out = []) { for (const c of this.children) { if (pred(c)) out.push(c); c.all(pred, out); } return out; }
  querySelectorAll(sel) { const parts = sel.trim().split(/\s+/); if (parts.length === 2) return this.all((c) => c.matches(parts[0])).flatMap((p) => p.querySelectorAll(parts[1])); const m = sel.match(/^#([\w-]+)\.on$/); if (m) return this.all((c) => c.attrs.id === m[1] && c.classList.contains("on")); return this.all((c) => c.matches(sel)); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
}
const store = new Map();
const localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
const body = new El("body"), head = new El("head"), shell = new El("div"); shell.setAttribute("id", "shell"); body.appendChild(shell);
const main = new El("main"); main.setAttribute("id", "main"); shell.appendChild(main); const tabs = new El("nav"); tabs.setAttribute("id", "tabs"); shell.appendChild(tabs);
const document = { body, head, createElement: (t) => new El(t), createTextNode: (t) => { const e = new El("#text"); e._text = String(t); return e; }, getElementById: (id) => body.querySelector("#" + id), querySelector: (s) => body.querySelector(s), querySelectorAll: (s) => body.querySelectorAll(s) };
let reloads = 0, spoken = [];
const ctx = { console, document, localStorage, setTimeout: (f) => { f(); return 0; }, clearTimeout() {}, setInterval: () => 0, requestAnimationFrame: (f) => f(), Promise, JSON, Math, Date, Object, Array, String, Number, RegExp, Error, isFinite, encodeURIComponent,
  location: { reload: () => { reloads++; } }, MutationObserver: class { observe() {} }, devicePixelRatio: 1, addEventListener() {},
  PikoBundledTTS: { voiceId: "ru_RU-irina-medium", speak: (t) => { spoken.push(t); return Promise.resolve(); }, stop: () => Promise.resolve(), ready: () => Promise.resolve() },
  fetch: async (url) => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(path.join(ROOT, "assets/coloring/catalog.json"), "utf8")) }) };
ctx.window = ctx; ctx.self = ctx;
vm.createContext(ctx);
const load = (f) => vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx, { filename: f });
load("core.js");
const C = ctx.YZCore;
const s0 = C.initialData(); s0.profile = { name: "Маша", age: 8, consent: true }; s0.hearts = 120; s0.lightning = 3;
localStorage.setItem(C.STORAGE_KEY, JSON.stringify(s0));
for (const f of ["assets/pico/tutor.js", "assets/pico/economy.js", "assets/pico/voice.js", "assets/pico/learning-data.js", "assets/pico/finance-curriculum.js", "assets/pico/ui.js"]) load(f);
const UI = ctx.PicoUI, E = ctx.YZShop; if (!UI) fail("экраны Пико не поднялись");
const ov = () => shell.querySelector(".yzo");
const btn = (text) => { const b = ov().all((c) => (c.tagName === "BUTTON" || c.tagName === "A") && c.textContent.includes(text))[0]; if (!b) fail("нет кнопки «" + text + "» на экране «" + ov().querySelector("h2").textContent + "»"); return b; };
const fab = shell.querySelector(".yz-fab"); if (!fab) fail("нет кнопки Пико"); fab.click();
if (!ov() || !/Маша/.test(ov().textContent)) fail("меню Пико не открылось");
// магазин → цель
btn("Магазин целей").click(); if (!/Магазин целей/.test(ov().textContent)) fail("магазин не открылся");
if (!/≈ \d+ ♥ в день|примерно 20 ♥/.test(ov().textContent)) fail("нет оценки заработка");
btn("Хочу копить").click(); btn("Да, копим").click();
if (reloads !== 1) fail("после выбора цели приложение должно перезапуститься");
E.applyPending(localStorage, C.STORAGE_KEY);
let s1 = JSON.parse(localStorage.getItem(C.STORAGE_KEY)); const g1 = s1.goals.find((g) => g.id.startsWith("shop-"));
if (!g1 || s1.selectedGoalId !== g1.id) fail("цель из магазина не применилась");
if (C.sanitize(s1).goals.length !== s1.goals.length) fail("цель не проходит проверку app (sanitize)");
// рисование
UI.openDraw(); btn("Свой рисунок").click();
const cv = ov().querySelectorAll("canvas")[1]; cv.fire("pointerdown"); cv.fire("pointermove", { clientX: 50, clientY: 60 }); cv.fire("pointerup");
btn("Готово!").click();
if (!/не умею оценивать произвольные картинки/i.test(ov().textContent)) fail("свободный рисунок получил ложную автоматическую оценку");
if (/Какая красота|ты настоящий художник/i.test(ov().textContent)) fail("осталась автоматическая похвала для любого рисунка");
btn("Показать родителю для проверки").click(); E.applyPending(localStorage, C.STORAGE_KEY);
s1 = JSON.parse(localStorage.getItem(C.STORAGE_KEY)); if (!s1.taskLogs.some((l) => l.taskId === "art-draw" && l.status === "pending")) fail("рисунок не ушёл родителю на проверку");
if (s1.hearts !== 120) fail("сердца начислены до решения родителя");
if (!JSON.parse(localStorage.getItem("yz_gallery_v1")).length) fail("рисунок не сохранился в галерею");
// школа рисования: возрастной маршрут и ссылка на открытый учебник
UI.openArtSchool();
if (!/Формы вокруг нас/.test(ov().textContent)) fail("нет возрастного урока школы рисования");
btn("Формы вокруг нас").click();
if (!/Собери фигуру из простых объёмов|простые формы/.test(ov().textContent)) fail("не открылся урок рисования");
// Финансовая грамотность: возрастная траектория → голосовое объяснение → игровой выбор → задание в «Дела → Учёба».
UI.openFinance();
if (!/Мой первый финансовый план/.test(ov().textContent)) fail("нет возрастного курса для 8 лет");
btn("Открыть программу").click();
if (!/Откуда берутся доходы семьи/.test(ov().textContent)) fail("нет первого урока траектории 7–10 лет");
btn("Откуда берутся доходы семьи").click();
if (!/Объяснение Пико/.test(ov().textContent) || !/Начать игру/.test(ov().textContent)) fail("Пико не ведёт вводную часть урока");
btn("Начать игру").click();
btn("Покупка продуктов").click();
if (/Верно!/.test(ov().textContent)) fail("ошибочный ответ был принят как правильный");
btn("Оплата за выполненную работу").click();
if (!/Верно!/.test(ov().textContent)) fail("правильный ответ не принят в игровом задании");
btn("Перейти к практическому заданию").click();
if (!/Пико добавит это задание|Добавлю это задание|Дела/.test(ov().textContent)) fail("не показан переход к практическому заданию");
btn("Добавить задание в").click();
E.applyPending(localStorage, C.STORAGE_KEY);
s1 = JSON.parse(localStorage.getItem(C.STORAGE_KEY));
const financeTask = s1.tasks.find((task) => /^finance-finance-7-10-01$/.test(task.id));
if (!financeTask || financeTask.category !== "study" || !financeTask.description) fail("задание Пико не появилось в категории Учёба");
if (s1.taskLogs.some((log) => log.taskId === financeTask.id)) fail("задание отмечено выполненным до действий ребёнка");
if (s1.hearts !== 120) fail("игровые Сердца начислены до родительской проверки");
const financeProgress = JSON.parse(localStorage.getItem("yz_finance_progress_v2"));
if (!financeProgress.completed["finance-7-10-01"] || !financeProgress.assigned["finance-7-10-01"]) fail("прогресс урока не сохранился");
// галерея: на экран подгружаются карточки раскрасок с возрастной фильтрацией
UI.openColoringGallery();
await new Promise((resolve) => setImmediate(resolve));
if (!/100 рисунков/.test(ov().textContent)) fail("каталог из 100 раскрасок не загрузился");
if (ov().querySelectorAll("img").length < 1) fail("нет локальных превью раскрасок");
btn("Осьминожка").click();
if (!/Осьминожка/.test(ov().textContent)) fail("не открылся выбранный рисунок для раскрашивания");
// математика: домашка по шагам, неверный шаг → подсказка, верный → дальше
UI.openMath(); const inp = ov().all((c) => c.tagName === "INPUT")[0]; inp.value = "34+58=91"; btn("Решаем вместе").click();
const answer = (v) => { const i = ov().all((c) => c.tagName === "INPUT")[0]; i.value = String(v); btn("Проверить").click(); };
answer(11); if (!/Не совсем/.test(ov().textContent)) fail("нет подсказки при ошибке");
answer(12); answer(9); answer(92); if (!/Ты решил это сам/.test(ov().textContent)) fail("пошаговое решение не завершилось");
if (spoken.some((t) => /92/.test(t) && !/сам/.test(t))) fail("Пико проговорил готовый ответ");
// тренировка 10 примеров (правильные ответы)
UI.openMath(); btn("Тренировка").click();
for (let k = 0; k < 10; k++) { const ex = ov().querySelector(".yz-ex").textContent.replace(" = ?", "").replace("−", "-"); const [a, op, b] = ex.split(" "); const r = op === "+" ? +a + +b : op === "-" ? a - b : op === "×" ? a * b : a / b; answer(r); }
if (!/Тренировка окончена/.test(ov().textContent) || !/10 из 10/.test(ov().textContent)) fail("тренировка не досчиталась: " + ov().textContent.slice(0, 80));
btn("Показать родителю").click(); E.applyPending(localStorage, C.STORAGE_KEY);
s1 = JSON.parse(localStorage.getItem(C.STORAGE_KEY)); if (!s1.taskLogs.some((l) => l.taskId === "study-math")) fail("примеры не ушли родителю");
// родительский кабинет: появляется только в родительском режиме
main.textContent = ""; const tb = new El("div"); tb.className = "topbar"; const bb = new El("b"); bb.textContent = "Родительский режим"; tb.appendChild(bb); main.appendChild(tb);
const pad = new El("div"); const seg = new El("div"); seg.className = "seg"; pad.appendChild(seg); main.appendChild(pad);
UI.close(); vm.runInContext("", ctx); // ничего
const injectBtn = () => main.querySelector(".yz-parent");
// повторно вызываем вставку через наблюдатель: в игрушечном DOM — напрямую
vm.runInContext("(function(){var m=document.getElementById('main');})()", ctx);
load("assets/pico/ui.js"); // второй экземпляр выполнит inject() сразу
if (!injectBtn()) fail("в родительском режиме нет кнопки «Подарки, цели в рублях»");
injectBtn().click(); if (!/₽/.test(ov().textContent)) fail("в кабинете нет рублей");
btn("Каталог").click(); ov().all((c) => c.tagName === "BUTTON" && c.textContent === "Сделать целью")[5].click();
btn("Курс и бюджет").click(); const ins = ov().all((c) => c.tagName === "INPUT"); ins[0].value = "4"; ins[1].value = "2000"; btn("Подобрать курс").click(); btn("Сохранить").click();
if (E.loadCfg(localStorage).rate < 1) fail("курс не сохранился");
btn("Голос Пико").click();
btn("Цели ребёнка").click(); if (!/Купить: Ozon/.test(ov().textContent)) fail("нет ссылок на покупку подарка");
const before = reloads; ctx.PicoUI.close(); if (reloads !== before + 1) fail("закрытие кабинета с изменениями должно перезапустить приложение");
E.applyPending(localStorage, C.STORAGE_KEY);
// родительский кабинет: предупреждение, что приложение не берёт деньги; вкладка подключения чата
injectBtn().click(); if (!/не принимает оплату/.test(ov().textContent)) fail("нет предупреждения, что покупает родитель"); btn("Спроси Пико").click(); ctx.PicoUI.close();
// репетитор: на тысячах примеров каждый шаг — целое число, итог совпадает с ответом, подсказки не называют ответ
const T = ctx.YZTutor; let checked = 0;
for (const age of [4, 5, 6, 7, 8, 9, 10, 11, 12]) for (let i = 0; i < 300; i++) {
  const p = T.generate(age), steps = T.steps(p); checked++;
  if (!Number.isInteger(p.ans) || p.ans < 0) fail("плохой пример " + T.show(p));
  if (steps.some((x) => !Number.isInteger(x.ans) || x.ans < 0)) fail("плохой шаг в " + T.show(p));
  if (steps[steps.length - 1].ans !== p.ans) fail("шаги не приводят к ответу: " + T.show(p));
  if (p.ans > 10 && p.ans !== p.a && p.ans !== p.b && p.op !== ":" && T.hints(p).some((h) => new RegExp("(^|\\D)" + p.ans + "(\\D|$)").test(h))) fail("подсказка выдаёт ответ: " + T.show(p));
}
const r123 = T.parse("123:4=30"); if (r123.ans !== 30 || r123.rem !== 3 || !T.check(r123, 30).ok) fail("деление с остатком");
const s99 = T.steps(T.parse("99+1")); if (!/новая цифра слева/.test(s99[1].after)) fail("перенос в новый разряд");
// экономика
const st2 = JSON.parse(localStorage.getItem(C.STORAGE_KEY));
if (E.heartsFor(150, 5) !== 30 || E.rubFor(250, 5) !== 1250) fail("курс ♥ → ₽ сломан");
if (E.suggestRate(3000, 20) !== 5) fail("подбор курса под бюджет неверен");
if (!/^0|уже/.test(E.daysText(E.daysToGoal(30, 40, 20)))) fail("дни до цели");
console.log(`✓ репетитор: ${checked} примеров по возрастам 4–12 — шаги верные, ответы не подсказываются`);
console.log(`✓ экраны Пико: магазин → цель (${g1.title}), рисунок и 10 примеров ушли родителю, пошаговая домашка без готового ответа, кабинет в ₽ (курс ${E.loadCfg(localStorage).rate} ₽/♥, целей ${st2.goals.length}), голос: ${ctx.ruVoice.name}`);
