// Экономика «Я-Зарядки»: магазин реальных подарков, цены в Сердцах для ребёнка и в рублях для родителя.
// Грузится ДО app.js: применяет отложенные изменения (цель из магазина, рисунок или примеры на проверку),
// чтобы app.js прочитал уже обновлённое состояние. Чистые функции экспортируются для тестов (node).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.YZShop = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var SHOP_KEY = 'yz_shop_v1', PATCH_KEY = 'yz_patch_v1', NOTE_KEY = 'yz_note_v1';
  // Сколько Сердец ребёнок обычно зарабатывает (по умолчаниям приложения):
  // зарядка 6–8 ♥ (1–10 за качество), привычки до 8 ♥, дела 2–5 ♥, учёба и творчество 4–5 ♥ — обычно 15–25 ♥ в день.
  var TYPICAL_PER_DAY = 20;
  var DEFAULT_RATE = 1500; // ₫ (вьетнамская версия, 1 ♥ = 1500 ₫); ₽ за 1 Сердце: «Мороженое» 30 ♥ = 150 ₽, «Настольная игра» 250 ♥ = 1250 ₽ — как стандартные цели приложения
  var CATS = [['family', 'Вместе с семьёй'], ['sweet', 'Вкусное'], ['art', 'Творчество'], ['book', 'Книги и игры'], ['sport', 'Спорт'], ['toy', 'Игрушки'], ['fun', 'Впечатления'], ['dream', 'Большая мечта']];
  // Ориентировочные цены 2026 года, ₽ (родитель может поменять любую). Для бесплатных семейных наград rub = 0, цена задана в Сердцах (h).
  var CATALOG = [
    { id: 'movie-pick', t: 'Выбрать фильм для семейного вечера', e: '🍿', rub: 0, h: 40, c: 'family', kind: 'time' },
    { id: 'park', t: 'Поход в парк вместе с близким взрослым', e: '🌳', rub: 0, h: 60, c: 'family', kind: 'time' },
    { id: 'game-hour', t: 'Час игры вместе с родителем', e: '🎯', rub: 0, h: 50, c: 'family', kind: 'time' },
    { id: 'bake', t: 'Испечь вместе печенье', e: '🍪', rub: 90000, c: 'family', kind: 'treat' },
    { id: 'ice', t: 'Мороженое (1 порция)', e: '🍦', rub: 39000, c: 'sweet', kind: 'treat' },
    { id: 'choco', t: 'Шоколадка с сюрпризом', e: '🍫', rub: 60000, c: 'sweet', kind: 'item', q: 'шоколадное яйцо с игрушкой' },
    { id: 'pizza', t: 'Пицца для всей семьи', e: '🍕', rub: 450000, c: 'sweet', kind: 'treat' },
    { id: 'stickers', t: 'Набор наклеек', e: '⭐', rub: 75000, c: 'art', kind: 'item', q: 'набор наклеек детский' },
    { id: 'markers', t: 'Фломастеры, 24 цвета', e: '🖍️', rub: 135000, c: 'art', kind: 'item', q: 'фломастеры 24 цвета детские' },
    { id: 'slime', t: 'Набор для слайма', e: '🧪', rub: 210000, c: 'art', kind: 'item', q: 'набор для создания слайма' },
    { id: 'lcd', t: 'Планшет для рисования', e: '✏️', rub: 240000, c: 'art', kind: 'item', q: 'lcd планшет для рисования детский' },
    { id: 'paints', t: 'Большой набор для рисования', e: '🎨', rub: 450000, c: 'art', kind: 'item', q: 'набор для рисования в чемоданчике' },
    { id: 'book', t: 'Новая книга', e: '📚', rub: 135000, c: 'book', kind: 'item', q: 'детская книга' },
    { id: 'puzzle', t: 'Пазл 500 деталей', e: '🧩', rub: 180000, c: 'book', kind: 'item', q: 'пазл 500 деталей детский' },
    { id: 'board', t: 'Настольная игра', e: '🎲', rub: 300000, c: 'book', kind: 'item', q: 'настольная игра для детей' },
    { id: 'rope', t: 'Скакалка со счётчиком', e: '🪢', rub: 120000, c: 'sport', kind: 'item', q: 'скакалка со счетчиком детская' },
    { id: 'ball', t: 'Футбольный мяч', e: '⚽', rub: 360000, c: 'sport', kind: 'item', q: 'футбольный мяч детский' },
    { id: 'rollers', t: 'Ролики с защитой', e: '🛼', rub: 1350000, c: 'sport', kind: 'item', q: 'ролики детские раздвижные с защитой' },
    { id: 'figure', t: 'Фигурка любимого героя', e: '🦸', rub: 270000, c: 'toy', kind: 'item', q: 'фигурка героя детская' },
    { id: 'lego', t: 'Конструктор (небольшой)', e: '🧱', rub: 450000, c: 'toy', kind: 'item', q: 'конструктор для детей' },
    { id: 'doll', t: 'Кукла или мягкая игрушка', e: '🧸', rub: 450000, c: 'toy', kind: 'item', q: 'мягкая игрушка большая' },
    { id: 'rccar', t: 'Машинка на пульте', e: '🏎️', rub: 750000, c: 'toy', kind: 'item', q: 'машинка на радиоуправлении детская' },
    { id: 'cinema', t: 'Билет в кино (ребёнку)', e: '🎬', rub: 150000, c: 'fun', kind: 'treat' },
    { id: 'zoo', t: 'Билет в зоопарк (ребёнку)', e: '🦒', rub: 240000, c: 'fun', kind: 'treat' },
    { id: 'trampoline', t: 'Час в батутном парке', e: '🤸', rub: 300000, c: 'fun', kind: 'treat' },
    { id: 'aqua', t: 'Аквапарк (детский билет)', e: '🌊', rub: 600000, c: 'fun', kind: 'treat' },
    { id: 'scooter', t: 'Самокат', e: '🛴', rub: 1500000, c: 'dream', kind: 'item', q: 'самокат детский' },
    { id: 'watch', t: 'Детские смарт-часы', e: '⌚', rub: 1050000, c: 'dream', kind: 'item', q: 'детские смарт часы' },
    { id: 'bike', t: 'Велосипед', e: '🚲', rub: 3600000, c: 'dream', kind: 'item', q: 'велосипед детский' }
  ];
  function clampRate(r) { r = Math.round(+r); return isFinite(r) && r >= 1 ? Math.min(30000, r) : DEFAULT_RATE; }
  function heartsFor(rub, rate) { return Math.max(1, Math.min(99999, Math.ceil(Math.max(0, +rub || 0) / clampRate(rate)))); }
  function rubFor(hearts, rate) { return Math.round(Math.max(0, +hearts || 0) * clampRate(rate)); }
  function goalId(item) { return 'shop-' + item.id; }
  function findItem(cfg, id) { return CATALOG.concat((cfg && cfg.custom) || []).find(function (x) { return x.id === id; }) || null; }
  var MAX_RUB = 150000000;
  function itemRub(cfg, item) { var v = cfg && cfg.prices ? Number(cfg.prices[item.id]) : NaN; return isFinite(v) && v > 0 ? Math.min(MAX_RUB, Math.round(v)) : item.rub; }
  /** Цена подарка в Сердцах: по курсу из рублей; бесплатная семейная награда — сразу в Сердцах. */
  function itemHearts(cfg, item) { var rub = itemRub(cfg, item); return rub > 0 ? heartsFor(rub, cfg.rate) : Math.max(1, Math.min(99999, Math.round(item.h || 30))); }
  /** Средний заработок Сердец в день за последние 14 дней (с учётом Копилки). Мало данных — типичное значение. */
  function earnRate(state, now) {
    now = now == null ? Date.now() : now;
    var from = now - 14 * 864e5, sum = 0, first = now;
    (state && state.ops || []).forEach(function (o) { if (o.at >= from && o.hearts > 0 && !/Вывод из Копилки|Обмен Молний/.test(o.title)) { sum += o.hearts + Math.max(0, o.piggy || 0); first = Math.min(first, o.at); } });
    var days = Math.max(1, (now - first) / 864e5);
    if (sum < 20 || days < 3) return { perDay: TYPICAL_PER_DAY, measured: false };
    return { perDay: Math.max(1, Math.round(sum / Math.max(days, 7))), measured: true };
  }
  function daysToGoal(price, have, perDay) { var left = Math.max(0, price - (have || 0)); return left === 0 ? 0 : Math.ceil(left / Math.max(1, perDay)); }
  /** Сколько это стоит родителю в месяц при текущей активности ребёнка. */
  function monthlyBudget(perDay, rate) { return rubFor(perDay * 30, rate); }
  function suggestRate(budgetRub, perDay) { return clampRate(Math.max(1, Math.round((+budgetRub || 0) / Math.max(1, perDay * 30)))); }
  function plural(n, a, b, c) { n = Math.abs(n) % 100; var d = n % 10; return n > 10 && n < 20 ? c : d > 1 && d < 5 ? b : d === 1 ? a : c; }
  function daysText(d) { if (d <= 0) return 'уже хватает!'; if (d <= 1) return 'примерно за день'; if (d < 60) return '≈ ' + d + ' ' + plural(d, 'день', 'дня', 'дней'); var m = Math.round(d / 30); return '≈ ' + m + ' ' + plural(m, 'месяц', 'месяца', 'месяцев'); }
  function buyLinks(item) {
    if (item.kind !== 'item') return [];
    var vi = typeof window !== 'undefined' && window.YZVI, q = encodeURIComponent(vi ? vi.t(item.q || item.t) : (item.q || item.t));
    return [['Shopee', 'https://shopee.vn/search?keyword=' + q], ['Lazada', 'https://www.lazada.vn/catalog/?q=' + q], ['Tiki', 'https://tiki.vn/search?q=' + q]];
  }
  function loadCfg(ls) {
    var c = {}; try { c = JSON.parse(ls.getItem(SHOP_KEY) || '{}') || {}; } catch (e) { c = {}; }
    return { rate: clampRate(c.rate || DEFAULT_RATE), budget: Math.max(0, Math.round(+c.budget || 0)), prices: c.prices && typeof c.prices === 'object' ? c.prices : {}, custom: Array.isArray(c.custom) ? c.custom.filter(function (x) { return x && typeof x.id === 'string' && typeof x.t === 'string' && x.rub > 0 && x.rub <= MAX_RUB; }).slice(0, 30) : [], hidden: Array.isArray(c.hidden) ? c.hidden : [], byChild: Array.isArray(c.byChild) ? c.byChild : [] };
  }
  function saveCfg(ls, cfg) { try { ls.setItem(SHOP_KEY, JSON.stringify(cfg)); return true; } catch (e) { return false; } }
  /** Изменения для app-состояния. Применяются до старта app.js, потому что приложение держит состояние в памяти. */
  function queuePatch(ls, op) {
    var q = []; try { q = JSON.parse(ls.getItem(PATCH_KEY) || '[]') || []; } catch (e) { q = []; }
    if (!Array.isArray(q)) q = [];
    q.push(op);
    try { ls.setItem(PATCH_KEY, JSON.stringify(q.slice(-100))); return true; } catch (e) { return false; } // false — нет места: вызывающий не перезапускает приложение
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function dayKey(t) { var d = new Date(t == null ? Date.now() : t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  /** Применить одно изменение к состоянию приложения (чистая функция). Возвращает [новое состояние, текст для уведомления]. */
  function applyOp(s, op) {
    if (!s || !op) return [s, ''];
    var goals = Array.isArray(s.goals) ? s.goals.slice() : [];
    if (op.type === 'goal-add') {
      var g = { id: String(op.id).slice(0, 40), title: String(op.title).slice(0, 40), price: Math.max(1, Math.min(99999, Math.round(op.price))) };
      var i = goals.findIndex(function (x) { return x.id === g.id; });
      if (op.rub > 0) g.rub = Math.round(op.rub); // цена в рублях на момент выбора: потом курс её не пересчитывает
      if (i >= 0 && !op.update) g = Object.assign({}, goals[i], { title: goals[i].title || g.title }); // цель уже есть: цену не меняем задним числом
      if (i >= 0) goals[i] = g; else goals.push(g);
      var n = Object.assign({}, s, { goals: goals });
      if (op.select) n.selectedGoalId = g.id;
      return [n, op.select ? 'Новая цель: ' + g.title + '! Копим Сердца.' : 'Цель «' + g.title + '» добавлена.'];
    }
    if (op.type === 'goal-remove') {
      var pending = (s.requests || []).some(function (r) { return r.kind === 'reward' && r.goalId === op.id && r.status === 'pending'; });
      if (pending) return [s, 'Эту цель нельзя убрать: ребёнок уже попросил её, ответьте на запрос.'];
      return [Object.assign({}, s, { goals: goals.filter(function (x) { return x.id !== op.id; }), selectedGoalId: s.selectedGoalId === op.id ? null : s.selectedGoalId }), 'Цель убрана.'];
    }
    if (op.type === 'task-submit') {
      var task = (s.tasks || []).find(function (t) { return t.id === op.taskId; });
      if (!task) return [s, ''];
      var d = dayKey(op.at);
      if ((s.taskLogs || []).some(function (l) { return l.taskId === task.id && l.day === d && l.status !== 'rejected'; })) return [s, 'Сегодня это дело уже отправлено родителю.'];
      var log = { id: uid(), taskId: task.id, title: task.title + (op.note ? ' (' + String(op.note).slice(0, 30) + ')' : ''), hearts: task.hearts, at: op.at || Date.now(), day: d, status: 'pending' };
      return [Object.assign({}, s, { taskLogs: [log].concat(s.taskLogs || []).slice(0, 500) }), 'Отправлено родителю на проверку: «' + task.title + '» (+' + task.hearts + ' ♥).'];
    }
    return [s, ''];
  }
  /** Вызывается до app.js: применяет очередь изменений к сохранённому состоянию. */
  function applyPending(ls, storageKey) {
    var q; try { q = JSON.parse(ls.getItem(PATCH_KEY) || '[]'); } catch (e) { q = []; }
    if (!Array.isArray(q) || !q.length) return [];
    var raw = ls.getItem(storageKey); if (!raw) { ls.removeItem(PATCH_KEY); return []; }
    var s; try { s = JSON.parse(raw); } catch (e) { ls.removeItem(PATCH_KEY); return []; }
    var notes = [];
    q.forEach(function (op) { var r = applyOp(s, op); s = r[0]; if (r[1]) notes.push(r[1]); });
    ls.setItem(storageKey, JSON.stringify(s)); ls.removeItem(PATCH_KEY);
    if (notes.length) ls.setItem(NOTE_KEY, JSON.stringify(notes.slice(-3)));
    return notes;
  }
  if (typeof window !== 'undefined' && window.localStorage && window.YZCore) {
    try { applyPending(window.localStorage, window.YZCore.STORAGE_KEY); } catch (e) { /* не мешаем старту приложения */ }
  }
  return { SHOP_KEY: SHOP_KEY, PATCH_KEY: PATCH_KEY, NOTE_KEY: NOTE_KEY, CATS: CATS, CATALOG: CATALOG, DEFAULT_RATE: DEFAULT_RATE, TYPICAL_PER_DAY: TYPICAL_PER_DAY,
    clampRate: clampRate, heartsFor: heartsFor, rubFor: rubFor, goalId: goalId, findItem: findItem, itemRub: itemRub, earnRate: earnRate, daysToGoal: daysToGoal, daysText: daysText,
    monthlyBudget: monthlyBudget, suggestRate: suggestRate, itemHearts: itemHearts, MAX_RUB: MAX_RUB, buyLinks: buyLinks, loadCfg: loadCfg, saveCfg: saveCfg, queuePatch: queuePatch, applyOp: applyOp, applyPending: applyPending, plural: plural, dayKey: dayKey };
});
