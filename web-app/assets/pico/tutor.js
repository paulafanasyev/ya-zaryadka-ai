// Пико-репетитор по математике и уроки рисования: чистая логика без интерфейса (её проверяют тесты).
// Принцип: Пико не выдаёт готовый ответ. Он разбивает пример на маленькие шаги, ребёнок считает каждый шаг сам,
// а при ошибке получает подсказку, а не решение.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.YZTutor = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var PLACE = ['единиц', 'десятков', 'сотен', 'тысяч', 'десятков тысяч'];
  var PLACE1 = ['единицы', 'десятки', 'сотни', 'тысячи', 'десятки тысяч'];
  var PLACE3 = ['единицам', 'десяткам', 'сотням', 'тысячам', 'десяткам тысяч'];
  function rnd(a, b, r) { return a + Math.floor((r || Math.random)() * (b - a + 1)); }
  function digits(n) { return String(n).split('').reverse().map(Number); }
  function calc(a, op, b) { return op === '+' ? a + b : op === '-' ? a - b : op === '×' ? a * b : Math.floor(a / b); } // деление: частное (остаток отдельно)
  /** Пример по возрасту (как в школьной программе): 4–5 лет — до 5, 6 — до 10, 7 — до 20 с переходом через десяток,
   *  8 — до 100, 9–10 — таблица умножения, деление нацело и до 1000, 11+ — столбиком. */
  function generate(age, r) {
    var a, b, op, t = rnd(0, 9, r);
    if (age <= 5) { op = t < 7 ? '+' : '-'; a = rnd(1, 4, r); b = op === '+' ? rnd(1, 5 - a, r) : rnd(1, a, r); }
    else if (age <= 6) { op = t < 6 ? '+' : '-'; a = rnd(2, 9, r); b = op === '+' ? rnd(1, 10 - a, r) : rnd(1, a, r); }
    else if (age <= 7) { op = t < 5 ? '+' : '-'; if (op === '+') { a = rnd(3, 9, r); b = rnd(Math.max(1, 11 - a), 9, r); } else { a = rnd(11, 18, r); b = rnd(a - 9, 9, r); } }
    else if (age <= 8) { op = t < 5 ? '+' : '-'; a = rnd(11, 89, r); b = op === '+' ? rnd(5, 99 - a, r) : rnd(3, a - 1, r); }
    else if (age <= 10) {
      if (t < 4) { op = '×'; a = rnd(2, 9, r); b = rnd(2, 9, r); }
      else if (t < 6) { op = ':'; b = rnd(2, 9, r); a = b * rnd(2, 9, r); }
      else { op = t < 8 ? '+' : '-'; a = rnd(120, 880, r); b = op === '+' ? rnd(30, 999 - a, r) : rnd(25, a - 10, r); }
    } else {
      if (t < 3) { op = '×'; a = rnd(12, 99, r); b = rnd(3, 9, r); }
      else if (t < 5) { op = ':'; b = rnd(3, 9, r); a = b * rnd(12, 99, r); }
      else { op = t < 8 ? '+' : '-'; a = rnd(1200, 8800, r); b = op === '+' ? rnd(300, 9999 - a, r) : rnd(250, a - 100, r); }
    }
    return { a: a, op: op, b: b, ans: calc(a, op, b), rem: 0 };
  }
  /** Разбор примера из домашки: «34+58», «7 * 8 =», «56:7», «100 − 37». */
  function parse(text) {
    var m = String(text || '').replace(/\s+/g, '').replace(/[−–—]/g, '-').replace(/[x*х·]/gi, '×').replace(/[÷/]/g, ':').match(/^(\d{1,5})([+\-×:])(\d{1,5})(?:=(\d{0,6}))?$/);
    if (!m) return null;
    var a = +m[1], op = m[2], b = +m[3], given = m[4] !== undefined && m[4] !== '' ? +m[4] : null;
    if (op === '-' && b > a) return { error: 'Из меньшего числа большее вычитать пока рано. Проверь, правильно ли записан пример.' };
    if (op === ':' && b === 0) return { error: 'На ноль делить нельзя. Проверь пример.' };
    if (op === '×' && (a > 9999 || b > 99)) return { error: 'Такой большой пример лучше решить вместе с учителем или родителем. Я помогу с числами поменьше.' };
    if (op === ':' && (b > 99 || a / b > 9999)) return { error: 'Такое деление пока сложновато. Попробуй пример поменьше.' };
    return { a: a, op: op, b: b, ans: calc(a, op, b), rem: op === ':' ? a % b : 0, given: given };
  }
  /** Подсказки по нарастающей. Ни одна не называет ответ. */
  function hints(p) {
    var a = p.a, b = p.b;
    if (p.op === '+') {
      if (a < 10 && b < 10) return ['Посчитай на пальчиках: загни ' + a + ', а потом ещё ' + b + '.', 'Начни с ' + Math.max(a, b) + ' и досчитай ещё ' + Math.min(a, b) + ' шагов вперёд.'];
      var ua = a % 10, ub = b % 10;
      return ['Сложи отдельно десятки и отдельно единицы.', 'Единицы: ' + ua + ' + ' + ub + '. ' + (ua + ub >= 10 ? 'Получится больше 10 — один десяток переходит к десяткам.' : 'Потом прибавь десятки.'), 'Десятки: ' + Math.floor(a / 10) * 10 + ' + ' + Math.floor(b / 10) * 10 + '. Теперь сложи с единицами.'];
    }
    if (p.op === '-') {
      if (a <= 10) return ['Возьми ' + a + ' пальчиков и загни ' + b + '. Сколько осталось?', 'Отсчитай от ' + a + ' назад ' + b + ' шагов.'];
      return ['Вычти сначала единицы, потом десятки.', (a % 10) < (b % 10) ? 'Единиц не хватает: займи один десяток. Тогда у тебя ' + (a % 10 + 10) + ' единиц.' : 'Единицы: ' + (a % 10) + ' − ' + (b % 10) + '.', 'Проверка: ответ + ' + b + ' должно получиться ' + a + '.'];
    }
    if (p.op === '×') {
      if (a <= 10 && b <= 10) return [a + ' × ' + b + ' — это ' + b + ' раз по ' + a + '.', 'Если помнишь ' + a + ' × ' + (b - 1) + ', прибавь ещё ' + a + '.', 'Сложи ' + a + ' столько раз: ' + Array(Math.min(b, 10)).fill(a).join(' + ') + '.'];
      return ['Разбей большое число на десятки и единицы и умножь каждую часть.', 'Сначала ' + Math.floor(a / 10) * 10 + ' × ' + b + ', потом ' + (a % 10) + ' × ' + b + ', а потом сложи.'];
    }
    return ['Деление — это вопрос: какое число нужно умножить на ' + b + ', чтобы получилось ' + a + '?', 'Вспомни таблицу умножения на ' + b + ': ' + b + ', ' + b * 2 + ', ' + b * 3 + '… дойди до ' + a + '.', 'Проверь умножением: ответ × ' + b + (p.rem ? ' + остаток' : '') + ' = ' + a + '.'];
  }
  function tens(n) { return digits(n).length; }
  /** Решение по шагам: ребёнок отвечает на каждый маленький шаг сам. [{ ask, ans, hint, after }]. */
  function steps(p) {
    var a = p.a, b = p.b, out = [];
    if (p.op === '+') {
      if (a < 10 && b < 10) return [{ ask: 'Сколько будет ' + a + ' + ' + b + '?', ans: a + b, hint: hints(p)[1] }];
      var da = digits(a), db = digits(b), n = Math.max(da.length, db.length), carry = 0;
      for (var i = 0; i < n; i++) {
        var x = da[i] || 0, y = db[i] || 0, s = x + y + carry;
        out.push({ ask: 'Сложи ' + PLACE1[i] + ': ' + x + ' + ' + y + (carry ? ' + 1 (который запомнили)' : '') + ' = ?', ans: s, hint: 'Посчитай на пальчиках или начни с большего числа.',
          after: s >= 10 ? 'Пишем ' + (s % 10) + ', а 1 переносим к ' + PLACE3[i + 1] + (i === n - 1 ? ' — это новая цифра слева.' : '.') : 'Записываем ' + s + '.' });
        carry = s >= 10 ? 1 : 0;
      }
      if (carry) out.push({ ask: 'Перенеси 1 в новый разряд слева. Какую цифру запишем?', ans: 1, hint: 'Сколько мы переносили из прошлого разряда?' });
      out.push({ ask: 'Собери ответ из всех разрядов. Сколько получилось ' + a + ' + ' + b + '?', ans: a + b, hint: 'Запиши цифры разрядов по порядку: слева старшие.' });
      return out;
    }
    if (p.op === '-') {
      if (a <= 10) return [{ ask: 'Сколько будет ' + a + ' − ' + b + '?', ans: a - b, hint: hints(p)[0] }];
      var xa = digits(a), xb = digits(b), borrow = 0;
      for (var j = 0; j < xa.length; j++) {
        var top = xa[j] - borrow, bot = xb[j] || 0;
        if (j >= xb.length && borrow === 0) break;
        if (j === xa.length - 1 && top === 0 && bot === 0) break; // старший разряд обнулился: писать 0 впереди не нужно
        if (top < 0) { out.push({ ask: 'В разряде ' + PLACE[j] + ' был 0, а мы у него заняли. Занимаем дальше: тут становится 9. 9 − ' + bot + ' = ?', ans: 9 - bot, hint: bot ? 'Отсчитай от 9 назад ' + bot + '.' : 'Минус 0 — число не меняется.' }); borrow = 1; }
        else if (top < bot) { out.push({ ask: 'В разряде ' + PLACE[j] + ' ' + top + ' меньше ' + bot + '. Займём десяток: ' + (top + 10) + ' − ' + bot + ' = ?', ans: top + 10 - bot, hint: top === 0 ? 'Из 10 вычти ' + bot + '. Сколько единиц осталось?' : 'Сначала из ' + (top + 10) + ' вычти ' + top + ' — получится 10, потом из 10 вычти ещё ' + (bot - top) + '.', after: 'Записали. Мы заняли 1 у ' + PLACE[j + 1] + ' — там станет на 1 меньше.' }); borrow = 1; }
        else { out.push({ ask: 'Вычти ' + PLACE1[j] + ': ' + top + ' − ' + bot + ' = ?', ans: top - bot, hint: bot ? 'Отсчитай от ' + top + ' назад ' + bot + '.' : 'Минус 0 — число не меняется.' }); borrow = 0; }
      }
      out.push({ ask: 'Собери ответ. Сколько будет ' + a + ' − ' + b + '?', ans: a - b, hint: 'Проверь сложением: ответ + ' + b + ' = ' + a + '.' });
      return out;
    }
    if (p.op === '×') {
      if (a <= 10 && b <= 10) return [{ ask: 'Сколько будет ' + a + ' × ' + b + '?', ans: a * b, hint: hints(p)[1] }];
      var big = Math.max(a, b), small = Math.min(a, b);
      if (small >= 10) { // двузначное на двузначное: разбиваем второй множитель
        var t = Math.floor(b / 10) * 10, u = b % 10, parts = [];
        out.push({ ask: 'Разобьём ' + b + ' на ' + t + ' и ' + u + '. Сначала ' + a + ' × ' + t + ' = ?', ans: a * t, hint: 'Умножь ' + a + ' на ' + t / 10 + ' и допиши ноль.' }); parts.push(a * t);
        if (u) { out.push({ ask: 'Теперь ' + a + ' × ' + u + ' = ?', ans: a * u, hint: 'Умножь по разрядам: десятки, потом единицы.' }); parts.push(a * u); }
        out.push({ ask: 'Сложи части: ' + parts.join(' + ') + ' = ?', ans: a * b, hint: 'Складывай столбиком: единицы, потом десятки.' });
        return out;
      }
      var dd = digits(big), pieces = [];
      for (var k = dd.length - 1; k >= 0; k--) { if (!dd[k]) continue; var part = dd[k] * Math.pow(10, k); pieces.push(part * small);
        out.push({ ask: 'Сколько будет ' + part + ' × ' + small + '?', ans: part * small, hint: k ? 'Умножь ' + dd[k] + ' × ' + small + ' и допиши ' + (k === 1 ? 'ноль' : k + ' нуля') + '.' : 'Это из таблицы умножения.' }); }
      if (pieces.length > 1) out.push({ ask: 'Сложи части: ' + pieces.join(' + ') + ' = ?', ans: a * b, hint: 'Складывай по разрядам.' });
      return out;
    }
    // деление
    if (a <= 100 && b <= 10 && a % b === 0) return [{ ask: 'Какое число умножить на ' + b + ', чтобы получилось ' + a + '?', ans: a / b, hint: hints(p)[1] }];
    var s2 = String(a), pos = 0, part2 = 0, q = '';
    while (pos < s2.length) {
      part2 = part2 * 10 + +s2[pos++];
      if (part2 < b && q === '') continue;
      var qd = Math.floor(part2 / b);
      out.push({ ask: 'Сколько раз ' + b + ' помещается в ' + part2 + '?', ans: qd, hint: 'Вспомни таблицу на ' + b + ': ищи самое большое произведение, которое не больше ' + part2 + '.' });
      if (qd) out.push({ ask: 'Сколько будет ' + qd + ' × ' + b + '?', ans: qd * b, hint: 'Это из таблицы умножения.' });
      out.push({ ask: part2 + ' − ' + qd * b + ' = ? (это остаток, он должен быть меньше ' + b + ')', ans: part2 - qd * b, hint: 'Вычти, как обычно.', after: pos < s2.length ? 'Сносим следующую цифру: ' + s2[pos] + '.' : '' });
      part2 -= qd * b; q += qd;
    }
    out.push({ ask: 'Какой получился ответ (частное) ' + a + ' : ' + b + '?' + (a % b ? ' Остаток назовёшь потом.' : ''), ans: Math.floor(a / b), hint: 'Собери цифры частного по порядку: ' + q.split('').map(function () { return '□'; }).join('') + '.' });
    if (a % b) out.push({ ask: 'А какой остаток?', ans: a % b, hint: 'Это последнее число, которое осталось после вычитания. Проверь: частное × делитель + остаток = делимое.' });
    return out;
  }
  /** Проверка ответа ребёнка: где ошибка (разряд), без правильного числа. */
  function check(p, given) {
    given = Math.round(+given);
    if (!isFinite(given)) return { ok: false, msg: 'Напиши ответ цифрами.' };
    if (given === p.ans) return { ok: true, msg: p.rem ? 'Частное верно! Не забудь остаток.' : 'Верно! Ты молодец!' };
    var ga = digits(given), ca = digits(p.ans);
    if (ga.length !== ca.length) return { ok: false, msg: given > p.ans ? 'Получилось многовато. В ответе должно быть ' + ca.length + ' ' + (ca.length === 1 ? 'цифра' : ca.length < 5 ? 'цифры' : 'цифр') + '.' : 'Получилось маловато. Проверь перенос в старший разряд.' };
    for (var i = 0; i < ca.length; i++) if (ga[i] !== ca[i]) return { ok: false, msg: 'Почти! Проверь разряд ' + PLACE[i] + '.' };
    return { ok: false, msg: 'Проверь ещё раз.' };
  }
  function show(p) { return p.a + ' ' + (p.op === '-' ? '−' : p.op) + ' ' + p.b; }
  // ---------- уроки рисования: шаги с контуром, который ребёнок обводит пальцем ----------
  // фигуры в долях холста 0..1: c — круг [x, y, r], f — закрашенная точка [x, y, r], e — эллипс [x, y, rx, ry], l — ломаная [[x, y]…], a — дуга [x, y, r, от, до] (в градусах)
  var LESSONS = [
    { id: 'sun', t: 'Солнышко', e: '☀️', steps: [
      { say: 'Нарисуй большой круг посередине. Это солнышко.', c: '#ffb300', g: [{ c: [0.5, 0.45, 0.2] }] },
      { say: 'Добавь лучики: короткие палочки вокруг круга.', c: '#ffb300', g: [{ l: [[0.5, 0.18], [0.5, 0.08]] }, { l: [[0.5, 0.72], [0.5, 0.82]] }, { l: [[0.23, 0.45], [0.13, 0.45]] }, { l: [[0.77, 0.45], [0.87, 0.45]] }, { l: [[0.31, 0.26], [0.24, 0.19]] }, { l: [[0.69, 0.26], [0.76, 0.19]] }, { l: [[0.31, 0.64], [0.24, 0.71]] }, { l: [[0.69, 0.64], [0.76, 0.71]] }] },
      { say: 'Нарисуй глазки — две точки.', c: '#3b2a1a', g: [{ f: [0.44, 0.41, 0.02] }, { f: [0.56, 0.41, 0.02] }] },
      { say: 'И улыбку дугой вниз. Солнышко улыбается!', c: '#3b2a1a', g: [{ a: [0.5, 0.46, 0.09, 20, 160] }] }] },
    { id: 'cat', t: 'Котик', e: '🐱', steps: [
      { say: 'Нарисуй круг — это голова котика.', c: '#ff8f00', g: [{ c: [0.5, 0.35, 0.16] }] },
      { say: 'Сверху два треугольника — ушки.', c: '#ff8f00', g: [{ l: [[0.37, 0.25], [0.39, 0.1], [0.47, 0.2], [0.37, 0.25]] }, { l: [[0.53, 0.2], [0.61, 0.1], [0.63, 0.25], [0.53, 0.2]] }] },
      { say: 'Внизу большой овал — туловище.', c: '#ff8f00', g: [{ e: [0.5, 0.7, 0.18, 0.2] }] },
      { say: 'Хвостик — длинная изогнутая линия сбоку.', c: '#ff8f00', g: [{ l: [[0.66, 0.78], [0.78, 0.74], [0.84, 0.62], [0.8, 0.52]] }] },
      { say: 'Глазки, носик и усы. Вот и котик!', c: '#3b2a1a', g: [{ f: [0.44, 0.33, 0.02] }, { f: [0.56, 0.33, 0.02] }, { f: [0.5, 0.39, 0.014] }, { l: [[0.47, 0.4], [0.34, 0.38]] }, { l: [[0.47, 0.42], [0.34, 0.44]] }, { l: [[0.53, 0.4], [0.66, 0.38]] }, { l: [[0.53, 0.42], [0.66, 0.44]] }] }] },
    { id: 'house', t: 'Домик', e: '🏠', steps: [
      { say: 'Нарисуй большой прямоугольник — это стены домика.', c: '#8d6e63', g: [{ l: [[0.25, 0.45], [0.75, 0.45], [0.75, 0.85], [0.25, 0.85], [0.25, 0.45]] }] },
      { say: 'Сверху треугольник — крыша.', c: '#e53935', g: [{ l: [[0.2, 0.45], [0.5, 0.18], [0.8, 0.45], [0.2, 0.45]] }] },
      { say: 'Дверь — высокий прямоугольник внизу.', c: '#5d4037', g: [{ l: [[0.42, 0.85], [0.42, 0.62], [0.54, 0.62], [0.54, 0.85], [0.42, 0.85]] }] },
      { say: 'Окошко — маленький квадрат с крестиком.', c: '#1e88e5', g: [{ l: [[0.6, 0.53], [0.7, 0.53], [0.7, 0.63], [0.6, 0.63], [0.6, 0.53]] }, { l: [[0.65, 0.53], [0.65, 0.63]] }, { l: [[0.6, 0.58], [0.7, 0.58]] }] },
      { say: 'Труба на крыше и дымок колечками.', c: '#757575', g: [{ l: [[0.64, 0.33], [0.64, 0.22], [0.7, 0.22], [0.7, 0.38]] }, { c: [0.68, 0.15, 0.025] }, { c: [0.72, 0.09, 0.03] }] }] },
    { id: 'fish', t: 'Рыбка', e: '🐟', steps: [
      { say: 'Нарисуй вытянутый овал — это туловище рыбки.', c: '#29b6f6', g: [{ e: [0.47, 0.5, 0.22, 0.13] }] },
      { say: 'Хвостик — треугольник сзади.', c: '#29b6f6', g: [{ l: [[0.69, 0.5], [0.85, 0.38], [0.85, 0.62], [0.69, 0.5]] }] },
      { say: 'Глазик — кружок, а внутри точка.', c: '#3b2a1a', g: [{ c: [0.34, 0.47, 0.03] }, { f: [0.34, 0.47, 0.012] }] },
      { say: 'Чешуйки — дуги на туловище, и пузырьки сверху.', c: '#0277bd', g: [{ a: [0.47, 0.5, 0.05, -60, 60] }, { a: [0.55, 0.5, 0.05, -60, 60] }, { c: [0.25, 0.3, 0.02] }, { c: [0.22, 0.22, 0.025] }] }] },
    { id: 'flower', t: 'Цветок', e: '🌷', steps: [
      { say: 'Маленький круг — серединка цветка.', c: '#ffca28', g: [{ c: [0.5, 0.3, 0.06] }] },
      { say: 'Вокруг — круглые лепестки.', c: '#ec407a', g: [{ c: [0.5, 0.18, 0.06] }, { c: [0.62, 0.3, 0.06] }, { c: [0.5, 0.42, 0.06] }, { c: [0.38, 0.3, 0.06] }] },
      { say: 'Стебель — длинная линия вниз.', c: '#43a047', g: [{ l: [[0.5, 0.48], [0.5, 0.88]] }] },
      { say: 'Два листочка — овалы по бокам стебля.', c: '#43a047', g: [{ e: [0.41, 0.68, 0.08, 0.035] }, { e: [0.59, 0.76, 0.08, 0.035] }] }] },
    { id: 'tree', t: 'Ёлочка', e: '🎄', steps: [
      { say: 'Верхний треугольник — макушка ёлочки.', c: '#2e7d32', g: [{ l: [[0.5, 0.1], [0.36, 0.32], [0.64, 0.32], [0.5, 0.1]] }] },
      { say: 'Ниже треугольник побольше.', c: '#2e7d32', g: [{ l: [[0.5, 0.24], [0.3, 0.52], [0.7, 0.52], [0.5, 0.24]] }] },
      { say: 'И самый большой внизу.', c: '#2e7d32', g: [{ l: [[0.5, 0.42], [0.24, 0.75], [0.76, 0.75], [0.5, 0.42]] }] },
      { say: 'Ствол — маленький прямоугольник.', c: '#6d4c41', g: [{ l: [[0.46, 0.75], [0.46, 0.86], [0.54, 0.86], [0.54, 0.75], [0.46, 0.75]] }] },
      { say: 'Укрась шариками и звездой на макушке!', c: '#e53935', g: [{ f: [0.44, 0.45, 0.02] }, { f: [0.58, 0.6, 0.02] }, { f: [0.4, 0.66, 0.02] }, { l: [[0.5, 0.03], [0.52, 0.08], [0.47, 0.06], [0.53, 0.06], [0.48, 0.08], [0.5, 0.03]] }] }] },
    { id: 'piko', t: 'Робот Пико', e: '🤖', steps: [
      { say: 'Голова — прямоугольник.', c: '#3a9c39', g: [{ l: [[0.32, 0.18], [0.68, 0.18], [0.68, 0.42], [0.32, 0.42], [0.32, 0.18]] }] },
      { say: 'Антенна — палочка с шариком.', c: '#3a9c39', g: [{ l: [[0.5, 0.18], [0.5, 0.09]] }, { f: [0.5, 0.07, 0.02] }] },
      { say: 'Два больших глаза-кружка и улыбка.', c: '#212121', g: [{ c: [0.42, 0.28, 0.035] }, { c: [0.58, 0.28, 0.035] }, { a: [0.5, 0.33, 0.05, 20, 160] }] },
      { say: 'Туловище — большой прямоугольник.', c: '#3a9c39', g: [{ l: [[0.3, 0.46], [0.7, 0.46], [0.7, 0.78], [0.3, 0.78], [0.3, 0.46]] }] },
      { say: 'Ручки и ножки — палочки. Привет, Пико!', c: '#3a9c39', g: [{ l: [[0.3, 0.52], [0.18, 0.64]] }, { l: [[0.7, 0.52], [0.82, 0.64]] }, { l: [[0.4, 0.78], [0.4, 0.9]] }, { l: [[0.6, 0.78], [0.6, 0.9]] }] }] },
    { id: 'car', t: 'Машинка', e: '🚗', steps: [
      { say: 'Длинный прямоугольник — кузов машинки.', c: '#e53935', g: [{ l: [[0.15, 0.5], [0.85, 0.5], [0.85, 0.66], [0.15, 0.66], [0.15, 0.5]] }] },
      { say: 'Сверху кабина — трапеция.', c: '#e53935', g: [{ l: [[0.3, 0.5], [0.38, 0.36], [0.62, 0.36], [0.7, 0.5], [0.3, 0.5]] }] },
      { say: 'Два колеса — круги внизу.', c: '#212121', g: [{ c: [0.3, 0.68, 0.07] }, { c: [0.7, 0.68, 0.07] }] },
      { say: 'Окошки и фара. Би-бип!', c: '#1e88e5', g: [{ l: [[0.4, 0.38], [0.49, 0.38], [0.49, 0.48], [0.35, 0.48], [0.4, 0.38]] }, { l: [[0.51, 0.38], [0.6, 0.38], [0.65, 0.48], [0.51, 0.48], [0.51, 0.38]] }, { f: [0.83, 0.55, 0.018] }] }] }
  ];
  // Сопоставляет штрихи ребёнка с формой образца в текущем шаге.
  // Это проверка обводки геометрии, а не оценка художественного качества.
  function addSamplesOnSegment(out, a, b, step) {
    var dx = b[0] - a[0], dy = b[1] - a[1], dist = Math.sqrt(dx * dx + dy * dy);
    var n = Math.max(1, Math.ceil(dist / (step || 0.012)));
    for (var i = 0; i <= n; i++) {
      var t = i / n;
      out.push([a[0] + dx * t, a[1] + dy * t]);
    }
  }
  function guideSamples(shape, out) {
    if (shape.f) { out.push([shape.f[0], shape.f[1]]); return; }
    if (shape.l && shape.l.length) {
      if (shape.l.length === 1) out.push(shape.l[0].slice());
      for (var i = 1; i < shape.l.length; i++) addSamplesOnSegment(out, shape.l[i - 1], shape.l[i], 0.012);
      return;
    }
    var cx, cy, rx, ry, start = 0, span = 360, steps;
    if (shape.c) { cx = shape.c[0]; cy = shape.c[1]; rx = ry = shape.c[2]; }
    else if (shape.e) { cx = shape.e[0]; cy = shape.e[1]; rx = shape.e[2]; ry = shape.e[3]; }
    else if (shape.a) {
      cx = shape.a[0]; cy = shape.a[1]; rx = ry = shape.a[2];
      start = shape.a[3]; span = shape.a[4] - shape.a[3];
      while (span < 0) span += 360;
      if (span === 0) span = 360;
    } else return;
    steps = Math.max(8, Math.ceil(Math.abs(span) / 5));
    for (var j = 0; j <= steps; j++) {
      var angle = (start + span * j / steps) * Math.PI / 180;
      out.push([cx + rx * Math.cos(angle), cy + ry * Math.sin(angle)]);
    }
  }
  function strokeSamples(strokes) {
    var out = [];
    (strokes || []).forEach(function (stroke) {
      if (!stroke || stroke.er || !Array.isArray(stroke.p) || !stroke.p.length) return;
      if (stroke.p.length === 1) { out.push(stroke.p[0]); return; }
      for (var i = 1; i < stroke.p.length; i++) addSamplesOnSegment(out, stroke.p[i - 1], stroke.p[i], 0.012);
    });
    return out;
  }
  function nearestWithin(point, points, maxDistSq) {
    for (var i = 0; i < points.length; i++) {
      var dx = point[0] - points[i][0], dy = point[1] - points[i][1];
      if (dx * dx + dy * dy <= maxDistSq) return true;
    }
    return false;
  }
  function evaluateDrawingStep(step, strokes) {
    var expected = [], drawn = strokeSamples(strokes), toleranceSq = 0.045 * 0.045;
    if (step && Array.isArray(step.g)) step.g.forEach(function (shape) { guideSamples(shape, expected); });
    if (!expected.length || !drawn.length) return { pass: false, coverage: 0, precision: 0, expectedPoints: expected.length, drawnPoints: drawn.length };
    var covered = expected.filter(function (p) { return nearestWithin(p, drawn, toleranceSq); }).length;
    var fitted = drawn.filter(function (p) { return nearestWithin(p, expected, toleranceSq); }).length;
    var coverage = covered / expected.length, precision = fitted / drawn.length;
    return {
      pass: coverage >= 0.62 && precision >= 0.32 && drawn.length >= (expected.length <= 3 ? 1 : 5),
      coverage: Math.round(coverage * 100),
      precision: Math.round(precision * 100),
      expectedPoints: expected.length,
      drawnPoints: drawn.length
    };
  }
  return { generate: generate, parse: parse, hints: hints, steps: steps, check: check, show: show, LESSONS: LESSONS, calc: calc, evaluateDrawingStep: evaluateDrawingStep };
});
