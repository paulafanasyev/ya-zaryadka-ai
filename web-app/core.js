(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.YZCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var EXERCISES = {
    squat: { id: 'squat', kind: 'squat', name: 'Приседания', description: 'Ноги на ширине плеч, приседаем и встаём.', cue: 'Приседай, как будто садишься на стул.', norms: [6, 8, 12], unit: 'раз', maxSec: 90 },
    jack: { id: 'jack', kind: 'jack', name: 'Прыжки «Звёздочка»', description: 'Прыжок: ноги в стороны, руки вверх. Прыжок обратно.', cue: 'Ноги в стороны, руки над головой!', norms: [8, 12, 16], unit: 'раз', maxSec: 90 },
    arms: { id: 'arms', kind: 'arms', name: 'Руки к солнцу', description: 'Поднимаем прямые руки вверх и опускаем.', cue: 'Тянись руками к солнышку.', norms: [6, 8, 10], unit: 'раз', maxSec: 90 },
    pushup: { id: 'pushup', kind: 'pushup', name: 'Отжимания от стены', description: 'Ладони на стене на ширине плеч. Сгибаем локти, приближаем корпус к стене и плавно отталкиваемся.', cue: 'Держи тело ровно, сгибай и выпрямляй руки без рывков.', norms: [4, 6, 8], unit: 'раз', maxSec: 90 },
    bend: { id: 'bend', kind: 'bend', name: 'Наклоны в стороны', description: 'Руки на пояс, наклон вправо и влево.', cue: 'Наклоняйся в сторону, бёдра на месте.', norms: [6, 8, 10], unit: 'раз', maxSec: 90 },
    knees: { id: 'knees', kind: 'knees', name: 'Высокие колени', description: 'Шагаем на месте, поднимая колени высоко.', cue: 'Поднимай колени до пояса.', norms: [12, 20, 30], unit: 'раз', maxSec: 90 },
    toes: { id: 'toes', kind: 'toes', name: 'Достань до носочков', description: 'Наклон вниз к носкам и обратно.', cue: 'Тянись руками к носочкам, колени прямые.', norms: [5, 6, 8], unit: 'раз', maxSec: 90 },
    punch: { id: 'punch', kind: 'punch', name: 'Удары в стороны', description: 'По очереди выбрасываем руки в стороны на уровне плеч.', cue: 'Выпрямляй руку в сторону, как боксёр.', norms: [10, 16, 20], unit: 'раз', maxSec: 90 },
    heron: { id: 'heron', kind: 'heron', name: 'Цапля', description: 'Стоим на одной ноге и держим равновесие.', cue: 'Подними одну ногу и стой как цапля.', norms: [8, 12, 20], unit: 'сек', maxSec: 60 },
    plane: { id: 'plane', kind: 'plane', name: 'Самолёт', description: 'Руки в стороны на уровне плеч, держим позу.', cue: 'Раскрой руки-крылья и держи их ровно.', norms: [5, 8, 12], unit: 'сек', maxSec: 60 },
    neck: { id: 'neck', kind: 'neck', name: 'Наклоны головы', description: 'Медленно наклоняем голову к плечу и возвращаем в центр.', cue: 'Наклоняй голову к плечу мягко, плечи держи ровно.', norms: [4, 6, 8], unit: 'раз', maxSec: 60 },
    twist: { id: 'twist', kind: 'twist', name: 'Повороты корпуса', description: 'Поворачиваем плечи вправо и влево, таз остаётся на месте.', cue: 'Поворачивай плечи в стороны без рывка, таз оставляй на месте.', norms: [6, 8, 10], unit: 'раз', maxSec: 90 },
    trunk: { id: 'trunk', kind: 'trunk', name: 'Наклоны корпуса', description: 'Наклоны корпуса и возвращение в устойчивое положение.', cue: 'Наклоняйся плавно, возвращайся прямо и не делай резких движений.', norms: [4, 6, 8], unit: 'раз', maxSec: 90 }
  };
  function ageBand(age) { return age <= 6 ? 0 : age <= 10 ? 1 : 2; }
  function targetFor(ex, age) { return Math.max(3, ex.norms[ageBand(age)]); }
  function exerciseForAge(id, age) {
    var ex = EXERCISES[id];
    if (!ex || id !== 'pushup') return ex;
    var copy = Object.assign({}, ex);
    if (age <= 7) {
      copy.name = 'Отжимания от стены';
      copy.description = 'Ладони на устойчивой стене на ширине плеч. Сгибаем локти, приближаем корпус к стене и плавно отталкиваемся.';
      copy.cue = 'Держи тело ровно, не прогибай поясницу.';
      copy.norms = [4, 6, 8];
    } else if (age <= 11) {
      copy.name = 'Отжимания с колен';
      copy.description = 'Ладони под плечами, колени на мягкой нескользкой поверхности. Опускай грудь к полу, сохраняя прямую линию от головы до колен.';
      copy.cue = 'Не прогибай поясницу, опускайся подконтрольно.';
      copy.norms = [4, 6, 8];
    } else {
      copy.name = 'Классические отжимания';
      copy.description = 'Ладони чуть шире плеч, тело прямое от головы до пяток. Опускай грудь к полу и возвращайся вверх без провисания таза.';
      copy.cue = 'Сохраняй прямую линию корпуса и контролируй каждое повторение.';
      copy.norms = [3, 5, 8];
    }
    return copy;
  }
  var PROGRAMS = [
    { id: 'morning', name: 'Утренняя зарядка', description: '6 упражнений для бодрого утра', exercises: ['arms', 'pushup', 'squat', 'jack', 'bend', 'heron'] },
    { id: 'easy', name: 'Весёлый старт', description: '6 лёгких упражнений для детей 4–7 лет', exercises: ['twist', 'trunk', 'arms', 'pushup', 'knees', 'plane'] },
    { id: 'power', name: 'Сила и ловкость', description: 'Для тех, кто хочет посильнее', exercises: ['squat', 'pushup', 'punch', 'toes', 'knees', 'heron'] },
    { id: 'all', name: 'Все базовые упражнения', description: '12 основных упражнений по очереди', exercises: ['arms', 'twist', 'trunk', 'squat', 'pushup', 'jack', 'bend', 'knees', 'toes', 'punch', 'plane', 'heron'] }
  ];
  var FRAME_HINTS = { no_person: 'Встань перед камерой, я тебя пока не вижу.', too_close: 'Отойди чуть назад, чтобы я видел тебя целиком, от головы до ног.', too_far: 'Подойди немного ближе к телефону.', multiple: 'Я вижу несколько человек. Пусть в кадре останется один спортсмен.', dark: 'Здесь темновато. Включи свет, пожалуйста.' };
  var STATUS_LABEL = { init: 'Готовлюсь', ok: 'Вижу тебя', no_person: 'Не вижу тебя', too_close: 'Слишком близко', too_far: 'Слишком далеко', multiple: 'Несколько людей', dark: 'Темно' };
  var FORM_HINTS = { tilt: 'Держи корпус ровно, не заваливайся в сторону.', legs_asym: 'Сгибай обе ноги одинаково.', shallow: 'Присядь чуть глубже, у тебя получится!', arms_asym: 'Поднимай обе руки одновременно.', elbows: 'Выпрями руки в локтях.', hips: 'Бёдра держи на месте, наклоняйся только корпусом.', knees_higher: 'Поднимай колени повыше!', knees_bent: 'Старайся не сгибать колени.', punch_height: 'Выбрасывай руку на уровне плеча.', wobble: 'Держи равновесие, смотри в одну точку.', hold_lost: 'Попробуй ещё раз и удержи позу.', arms_level: 'Держи руки ровно, как крылья самолёта.', jack_legs: 'Прыгай шире, ноги в стороны!' };
  var REP_PHRASES = [
    'Хороший ритм!', 'Ты справляешься!', 'Каждое повторение — шаг вперёд!',
    'Отличная настойчивость!', 'Движение за движением!', 'Ты держишь темп!',
    'Здорово, продолжаем!', 'С каждым разом увереннее!', 'Ты не сдаёшься!',
    'Отличная работа над техникой!', 'Вижу старание!', 'Так рождается привычка!',
    'Ты стал внимательнее к движению!', 'Сильный шаг!', 'Продолжай в своём темпе!',
    'Ты учишься контролировать движение!', 'Уже заметный прогресс!', 'Верно выбранный темп!',
    'Ты работаешь аккуратно!', 'Ещё один шаг к цели!', 'Классная выдержка!',
    'Ты становишься увереннее!', 'Хорошая концентрация!', 'Старание приносит результат!',
    'Ты держишь равновесие!', 'Техника становится точнее!', 'Ты умеешь продолжать!',
    'Отлично, без спешки!', 'Твоё упорство важно!', 'Ты выполнил ещё один шаг!'
  ];
  var DONE_PHRASES = [
    'Упражнение завершено. Ты выполнил план!',
    'Готово! Ты уделил время своему здоровью.',
    'Тренировка окончена. Отметь свой результат и отдохни.',
    'Ты довёл занятие до конца. Это хорошая привычка.',
    'План выполнен. Завтра можно продолжить.'
  ];
  var ALMOST_PHRASES = [
    'Осталось немного. Продолжай в удобном темпе.',
    'Ты уже близко к цели. Не торопись и соблюдай технику.',
    'Ещё несколько движений — и план будет выполнен.',
    'Сделай паузу, если нужно, и продолжай.',
    'Остался последний отрезок. Ты справляешься.'
  ];
  function motivation(kind, n) {
    n = Math.max(0, Math.floor(Number(n) || 0));
    if (kind === 'done') return DONE_PHRASES[n % DONE_PHRASES.length];
    if (kind === 'almost') return ALMOST_PHRASES[n % ALMOST_PHRASES.length];
    if (n > 0 && n % 20 === 0) return 'Уже ' + n + ' повторений! Ты сохраняешь хороший ритм.';
    if (n > 0 && n % 10 === 0) return 'Отличный этап: ' + n + ' повторений. Продолжай аккуратно.';
    return REP_PHRASES[n % REP_PHRASES.length] + (n ? ' Уже ' + n + '!' : '');
  }

  function mean(a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : 0; }
  function sdv(a) { if (a.length < 2) return 0; var m = mean(a); return Math.sqrt(mean(a.map(function (v) { return (v - m) * (v - m); }))); }
  function c100(v) { return Math.max(0, Math.min(100, Math.round(v))); }
  function computeScore(groups) {
    var reps = groups.reduce(function (acc, g) { return acc.concat(g); }, []);
    if (!reps.length) return { accuracy: 0, precision: 0, consistency: 0, total: 0, reps: 0 };
    var accuracy = c100(mean(reps.map(function (r) { return r.form; })));
    var precision = c100(mean(reps.map(function (r) { return r.amp; })));
    var parts = groups.filter(function (g) { return g.length >= 3; }).map(function (g) {
      var d = g.slice(1).map(function (r) { return r.dur; }), m = mean(d), cv = m > 0 ? sdv(d) / m : 0;
      return 100 - cv * 100 - sdv(g.map(function (r) { return r.amp; })) * 0.6 - sdv(g.map(function (r) { return r.form; })) * 0.6;
    });
    var consistency = parts.length ? c100(mean(parts)) : c100(Math.min(accuracy, precision) * 0.6);
    return { accuracy: accuracy, precision: precision, consistency: consistency, total: c100((accuracy + precision + consistency) / 3), reps: reps.length };
  }
  function heartsForScore(s) { if (s.reps === 0) return 0; return Math.max(1, Math.min(10, Math.round(s.total / 10))); }

  var STORAGE_KEY = 'ya-zaryadka-ai/state/v1', WEEK = 7 * 24 * 3600 * 1000, DAY = 24 * 3600 * 1000;
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function dayKey(t) { var d = new Date(t == null ? Date.now() : t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  var DEFAULT_TASKS = [
    { id: 'deed-help', title: 'Помог родителям по дому', category: 'deed', hearts: 5 },
    { id: 'deed-toys', title: 'Убрал свои игрушки и вещи', category: 'deed', hearts: 3 },
    { id: 'deed-plants', title: 'Полил цветы', category: 'deed', hearts: 2 },
    { id: 'deed-friend', title: 'Помог другу или младшему', category: 'deed', hearts: 5 },
    { id: 'habit-teeth', title: 'Почистил зубы утром и вечером', category: 'habit', hearts: 2 },
    { id: 'habit-bed', title: 'Заправил кровать', category: 'habit', hearts: 2 },
    { id: 'habit-water', title: 'Выпил стакан воды после зарядки', category: 'habit', hearts: 1 },
    { id: 'habit-sleep', title: 'Лёг спать вовремя', category: 'habit', hearts: 3 },
    { id: 'study-read', title: 'Читал книгу 20 минут', category: 'study', hearts: 4 },
    { id: 'study-math', title: 'Решил 10 примеров', category: 'study', hearts: 4 },
    { id: 'study-finance', title: 'Прошёл урок финансовой грамотности', category: 'study', hearts: 4 },
    { id: 'study-poem', title: 'Выучил стихотворение', category: 'study', hearts: 5 },
    { id: 'art-draw', title: 'Нарисовал рисунок или раскраску', category: 'creativity', hearts: 4 },
    { id: 'art-school', title: 'Выполнил урок школы рисования', category: 'creativity', hearts: 5 },
    { id: 'art-craft', title: 'Сделал поделку', category: 'creativity', hearts: 5 },
    { id: 'art-music', title: 'Занимался музыкой или танцами', category: 'creativity', hearts: 4 }
  ];
  var DEFAULT_GOALS = [{ id: 'goal-ice', title: 'Мороженое', price: 30 }, { id: 'goal-book', title: 'Новая книга', price: 80 }, { id: 'goal-cinema', title: 'Поход в кино', price: 150 }, { id: 'goal-game', title: 'Настольная игра', price: 250 }];
  var DEFAULT_SETTINGS = { piggyPercent: 10, interestPercent: 1, exchangeRate: 1, hintIntervalSec: 8, showSkeleton: true, voice: true, music: true, skin: 'green' };
  function initialData() { return { version: 1, profile: null, hearts: 0, lightning: 0, piggy: 0, pendingInterest: 0, lastInterestAt: 0, ops: [], tasks: DEFAULT_TASKS.slice(), taskLogs: [], goals: DEFAULT_GOALS.slice(), selectedGoalId: null, requests: [], sessions: [], settings: Object.assign({}, DEFAULT_SETTINGS) }; }

  var MAX = 10000000, CATS = ['deed', 'habit', 'study', 'creativity'], STATUSES = ['pending', 'approved', 'rejected'];
  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function num(v, d, mn, mx) { return typeof v === 'number' && isFinite(v) ? Math.min(mx, Math.max(mn, v)) : d; }
  function str(v, mx) { return typeof v === 'string' ? v.slice(0, mx) : ''; }
  function int(v, d, mn, mx) { return Math.round(num(v, d, mn, mx)); }
  function sanitize(raw) {
    var s = isObj(raw) ? raw : {}, set = isObj(s.settings) ? s.settings : {}, now = Date.now();
    var settings = { piggyPercent: int(set.piggyPercent, 10, 0, 50), interestPercent: int(set.interestPercent, 1, 0, 10), exchangeRate: int(set.exchangeRate, 1, 1, 10), hintIntervalSec: int(set.hintIntervalSec, 8, 4, 20), showSkeleton: typeof set.showSkeleton === 'boolean' ? set.showSkeleton : true, voice: typeof set.voice === 'boolean' ? set.voice : true, music: typeof set.music === 'boolean' ? set.music : true, skin: set.skin === 'blue' ? 'blue' : 'green' };
    var p = isObj(s.profile) ? s.profile : null;
    var profile = p && typeof p.name === 'string' && p.name.trim() ? { name: p.name.trim().slice(0, 24), age: int(p.age, 8, 4, 17), consent: p.consent === true } : null;
    var tasks = Array.isArray(s.tasks) ? s.tasks.filter(function (t) { return isObj(t) && typeof t.id === 'string' && typeof t.title === 'string' && CATS.indexOf(t.category) >= 0; }).map(function (t) { return { id: t.id, title: str(t.title, 60), category: t.category, hearts: int(t.hearts, 1, 1, 20) }; }) : DEFAULT_TASKS.slice();
    var goals = Array.isArray(s.goals) ? s.goals.filter(function (g) { return isObj(g) && typeof g.id === 'string' && typeof g.title === 'string'; }).map(function (g) { return { id: g.id, title: str(g.title, 40), price: int(g.price, 1, 1, 99999) }; }) : DEFAULT_GOALS.slice();
    var taskLogs = Array.isArray(s.taskLogs) ? s.taskLogs.filter(function (l) { return isObj(l) && typeof l.id === 'string' && typeof l.taskId === 'string' && STATUSES.indexOf(l.status) >= 0; }).slice(0, 500).map(function (l) { return { id: l.id, taskId: l.taskId, title: str(l.title, 60), hearts: int(l.hearts, 0, 0, 100), at: num(l.at, 0, 0, now), day: str(l.day, 12), status: l.status }; }) : [];
    var requests = Array.isArray(s.requests) ? s.requests.filter(function (r) { return isObj(r) && typeof r.id === 'string' && (r.kind === 'withdraw' || r.kind === 'reward') && STATUSES.indexOf(r.status) >= 0; }).slice(0, 300).map(function (r) { return { id: r.id, kind: r.kind, amount: int(r.amount, 0, 0, MAX), goalId: typeof r.goalId === 'string' ? r.goalId : undefined, title: str(r.title, 60), at: num(r.at, 0, 0, now), status: r.status }; }) : [];
    var sessions = Array.isArray(s.sessions) ? s.sessions.filter(function (x) { return isObj(x) && typeof x.id === 'string'; }).slice(0, 100).map(function (x) { return { id: x.id, at: num(x.at, 0, 0, now), program: str(x.program, 60), reps: int(x.reps, 0, 0, 10000), accuracy: int(x.accuracy, 0, 0, 100), precision: int(x.precision, 0, 0, 100), consistency: int(x.consistency, 0, 0, 100), hearts: int(x.hearts, 0, 0, 100) }; }) : [];
    var ops = Array.isArray(s.ops) ? s.ops.filter(function (o) { return isObj(o) && typeof o.id === 'string'; }).slice(0, 300).map(function (o) { return { id: o.id, at: num(o.at, 0, 0, now), title: str(o.title, 80), hearts: int(o.hearts, 0, -MAX, MAX), lightning: int(o.lightning, 0, -MAX, MAX), piggy: int(o.piggy, 0, -MAX, MAX) }; }) : [];
    var sel = typeof s.selectedGoalId === 'string' && goals.some(function (g) { return g.id === s.selectedGoalId; }) ? s.selectedGoalId : null;
    return { version: 1, profile: profile, hearts: int(s.hearts, 0, 0, MAX), lightning: int(s.lightning, 0, 0, MAX), piggy: int(s.piggy, 0, 0, MAX), pendingInterest: int(s.pendingInterest, 0, 0, MAX), lastInterestAt: num(s.lastInterestAt, 0, 0, now), ops: ops, tasks: tasks, taskLogs: taskLogs, goals: goals, selectedGoalId: sel, requests: requests, sessions: sessions, settings: settings };
  }
  function ext(a, b) { return Object.assign({}, a, b); }
  function addOp(s, title, hearts, lightning, piggy) { return ext(s, { ops: [{ id: uid(), at: Date.now(), title: title, hearts: hearts, lightning: lightning, piggy: piggy }].concat(s.ops).slice(0, 300) }); }
  function piggyShare(s, amount) { return Math.round(amount * s.settings.piggyPercent / 100); }
  function earn(s, amount, title) { if (amount <= 0) return s; var tp = piggyShare(s, amount), av = amount - tp; return addOp(ext(s, { hearts: s.hearts + av, piggy: s.piggy + tp }), title, av, 0, tp); }
  function applyInterest(s, now) {
    now = now == null ? Date.now() : now;
    if (!s.lastInterestAt) return ext(s, { lastInterestAt: now });
    var weeks = Math.floor((now - s.lastInterestAt) / WEEK);
    if (weeks <= 0) return s;
    var acc = weeks * Math.round(s.piggy * s.settings.interestPercent / 100);
    var n = ext(s, { lastInterestAt: s.lastInterestAt + weeks * WEEK });
    if (acc > 0) { n = ext(n, { lightning: n.lightning + acc, pendingInterest: n.pendingInterest + acc }); n = addOp(n, 'Проценты Копилки', 0, acc, 0); }
    return n;
  }
  function exchangeLightning(s, count) { var c = Math.min(count, s.lightning); if (c <= 0) return s; var h = c * s.settings.exchangeRate; return addOp(ext(s, { lightning: s.lightning - c, hearts: s.hearts + h, pendingInterest: Math.max(0, s.pendingInterest - c) }), 'Обмен Молний на Сердца', h, -c, 0); }
  function lightningToPiggy(s, count) { var c = Math.min(count, s.lightning); if (c <= 0) return s; var h = c * s.settings.exchangeRate; return addOp(ext(s, { lightning: s.lightning - c, piggy: s.piggy + h, pendingInterest: Math.max(0, s.pendingInterest - c) }), 'Молнии добавлены в Копилку', 0, -c, h); }
  function requestWithdraw(s, amount) { if (!(amount > 0) || amount > s.piggy) return null; if (s.requests.some(function (r) { return r.kind === 'withdraw' && r.status === 'pending'; })) return null; return ext(s, { requests: [{ id: uid(), kind: 'withdraw', amount: amount, title: 'Вывод из Копилки', at: Date.now(), status: 'pending' }].concat(s.requests) }); }
  function reservedHearts(s) { return s.requests.reduce(function (a, r) { return a + (r.kind === 'reward' && r.status === 'pending' ? r.amount : 0); }, 0); }
  function requestReward(s, goal) { if (s.hearts - reservedHearts(s) < goal.price) return null; if (s.requests.some(function (r) { return r.kind === 'reward' && r.goalId === goal.id && r.status === 'pending'; })) return null; return ext(s, { requests: [{ id: uid(), kind: 'reward', amount: goal.price, goalId: goal.id, title: goal.title, at: Date.now(), status: 'pending' }].concat(s.requests) }); }
  function decideRequest(s, id, approve) {
    var r = s.requests.find(function (x) { return x.id === id; });
    if (!r || r.status !== 'pending') return { s: s };
    function setSt(st, status) { return ext(st, { requests: st.requests.map(function (x) { return x.id === id ? ext(x, { status: status }) : x; }) }); }
    if (!approve) return { s: setSt(s, 'rejected') };
    var n;
    if (r.kind === 'withdraw') { if (r.amount > s.piggy) return { s: setSt(s, 'rejected'), error: 'В Копилке недостаточно Сердец, запрос отклонён.' }; n = addOp(ext(s, { piggy: s.piggy - r.amount, hearts: s.hearts + r.amount }), 'Вывод из Копилки', r.amount, 0, -r.amount); return { s: setSt(n, 'approved') }; }
    if (r.amount > s.hearts) return { s: setSt(s, 'rejected'), error: 'На балансе недостаточно Сердец, запрос отклонён.' };
    n = addOp(ext(s, { hearts: s.hearts - r.amount, selectedGoalId: s.selectedGoalId === r.goalId ? null : s.selectedGoalId }), 'Вознаграждение: ' + r.title, -r.amount, 0, 0);
    return { s: setSt(n, 'approved') };
  }
  function todayLog(s, taskId) { var d = dayKey(); return s.taskLogs.find(function (l) { return l.taskId === taskId && l.day === d && l.status !== 'rejected'; }) || null; }
  function submitTask(s, task) { if (todayLog(s, task.id)) return null; return ext(s, { taskLogs: [{ id: uid(), taskId: task.id, title: task.title, hearts: task.hearts, at: Date.now(), day: dayKey(), status: 'pending' }].concat(s.taskLogs).slice(0, 500) }); }
  function decideTask(s, logId, approve) {
    var log = s.taskLogs.find(function (l) { return l.id === logId; });
    if (!log || log.status !== 'pending') return s;
    var n = ext(s, { taskLogs: s.taskLogs.map(function (l) { return l.id === logId ? ext(l, { status: approve ? 'approved' : 'rejected' }) : l; }) });
    return approve ? earn(n, log.hearts, log.title) : n;
  }
  function habitStreak(s, taskId) {
    var days = {}; s.taskLogs.forEach(function (l) { if (l.taskId === taskId && l.status === 'approved') days[l.day] = 1; });
    var k = 0, t = Date.now(); if (!days[dayKey(t)]) t -= DAY;
    while (days[dayKey(t)]) { k++; t -= DAY; }
    return k;
  }
  function workoutStreak(s) {
    var days = {}; s.sessions.forEach(function (x) { if (x.reps > 0) days[dayKey(x.at)] = 1; });
    var k = 0, t = Date.now(); if (!days[dayKey(t)]) t -= DAY;
    while (days[dayKey(t)]) { k++; t -= DAY; }
    return k;
  }
  return { reservedHearts: reservedHearts, EXERCISES: EXERCISES, PROGRAMS: PROGRAMS, ageBand: ageBand, targetFor: targetFor, exerciseForAge: exerciseForAge, FRAME_HINTS: FRAME_HINTS, STATUS_LABEL: STATUS_LABEL, FORM_HINTS: FORM_HINTS, motivation: motivation, computeScore: computeScore, heartsForScore: heartsForScore, STORAGE_KEY: STORAGE_KEY, WEEK: WEEK, uid: uid, dayKey: dayKey, DEFAULT_SETTINGS: DEFAULT_SETTINGS, initialData: initialData, sanitize: sanitize, piggyShare: piggyShare, earn: earn, applyInterest: applyInterest, exchangeLightning: exchangeLightning, lightningToPiggy: lightningToPiggy, requestWithdraw: requestWithdraw, requestReward: requestReward, decideRequest: decideRequest, todayLog: todayLog, submitTask: submitTask, decideTask: decideTask, habitStreak: habitStreak, workoutStreak: workoutStreak };
});
