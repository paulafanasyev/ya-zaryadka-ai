// Эталонные упражнения Пико: новые упражнения без нового кода.
// Светлана делает эталон из записи (кривые углов суставов + допуски) и собирает пакет exercises.json,
// приложение подхватывает пакет при обновлении (файл assets/pico/exercises.json в сборке) или из кэша и считает/оценивает такие упражнения
// тем же путём, что и встроенные: события { type: 'rep', amp, form, dur } и { type: 'form', id }.
// Алгоритм совпадает с core/lib/pico/pose-template.mjs в Svetlana-2.0.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) { module.exports = factory(); } else { root.YZTemplates = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var JOINTS = { knee_l: [23, 25, 27], knee_r: [24, 26, 28], hip_l: [11, 23, 25], hip_r: [12, 24, 26], elbow_l: [11, 13, 15], elbow_r: [12, 14, 16], shoulder_l: [13, 11, 23], shoulder_r: [14, 12, 24] };
  var JOINT_RU = { knee_l: 'левым коленом', knee_r: 'правым коленом', hip_l: 'левым бедром', hip_r: 'правым бедром', elbow_l: 'левым локтем', elbow_r: 'правым локтем', shoulder_l: 'левым плечом', shoulder_r: 'правым плечом', trunk: 'корпусом' };
  var N = 24, CACHE_KEY = 'yz_pico_pack_v1';
  var pt = function (p) { return Array.isArray(p) ? { x: p[0], y: p[1], v: p[3] } : { x: p.x, y: p.y, v: p.visibility }; };
  function angle(a, b, c) {
    var v1x = a.x - b.x, v1y = a.y - b.y, v2x = c.x - b.x, v2y = c.y - b.y, d = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
    if (!d) return NaN; return Math.acos(Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / d))) * 180 / Math.PI;
  }
  /** Углы одного кадра. P — 33 точки: {x,y,visibility} (как в приложении) или [x,y,z,vis] (как в записи Светланы). */
  function frameAngles(P) {
    var out = {}, k, j, a, b, c;
    for (k in JOINTS) { j = JOINTS[k]; a = pt(P[j[0]]); b = pt(P[j[1]]); c = pt(P[j[2]]);
      out[k] = ((a.v == null ? 1 : a.v) < 0.4 || (b.v == null ? 1 : b.v) < 0.4 || (c.v == null ? 1 : c.v) < 0.4) ? NaN : angle(a, b, c); }
    var ls = pt(P[11]), rs = pt(P[12]), lh = pt(P[23]), rh = pt(P[24]);
    var sx = (ls.x + rs.x) / 2, sy = (ls.y + rs.y) / 2, hx = (lh.x + rh.x) / 2, hy = (lh.y + rh.y) / 2;
    out.trunk = Math.atan2(sx - hx, hy - sy) * 180 / Math.PI;
    return out;
  }
  function makeSeries() {
    var keys = Object.keys(JOINTS).concat(['trunk']), prev = {}, s = {}, t = [];
    keys.forEach(function (k) { s[k] = []; });
    return { s: s, t: t, push: function (P, tm) { var a = frameAngles(P); keys.forEach(function (k) { var v = a[k]; if (!isFinite(v)) v = prev[k] != null ? prev[k] : 0; v = prev[k] == null ? v : prev[k] * 0.5 + v * 0.5; prev[k] = v; s[k].push(v); }); t.push(tm); } };
  }
  function series(frames) { var S = makeSeries(); frames.forEach(function (f) { S.push(f.lm || f.P, f.t); }); return S; }
  function range(a) { return [Math.min.apply(null, a), Math.max.apply(null, a)]; }
  function resample(a, n) { n = n || N; if (a.length === 1) return Array(n).fill(a[0]); var o = []; for (var i = 0; i < n; i++) { var x = i * (a.length - 1) / (n - 1), j = Math.floor(x), f = x - j; o.push(a[j] * (1 - f) + (a[Math.min(j + 1, a.length - 1)]) * f); } return o; }
  function dtw(a, b) {
    var n = a.length, m = b.length, D = [], i, j;
    for (i = 0; i <= n; i++) { D.push(new Float64Array(m + 1).fill(Infinity)); } D[0][0] = 0;
    for (i = 1; i <= n; i++) for (j = Math.max(1, i - 6); j <= Math.min(m, i + 6); j++) D[i][j] = Math.abs(a[i - 1] - b[j - 1]) + Math.min(D[i - 1][j], D[i][j - 1], D[i - 1][j - 1]);
    return D[n][m] / Math.max(n, m);
  }
  /** Оценка одного повтора [a..b] по эталону: { amp, form, errors }. */
  function scoreRep(tpl, s, a, b) {
    var dev = 0, per = {}, k, i;
    for (i = 0; i < tpl.active.length; i++) { k = tpl.active[i]; var d = dtw(resample(s[k].slice(a, b + 1)), tpl.curve[k]); per[k] = d; dev += d / tpl.tol[k]; }
    dev /= tpl.active.length;
    var r = range(s[tpl.primary].slice(a, b + 1)), amp = Math.min(100, Math.round((r[1] - r[0]) / (tpl.span || (tpl.range[1] - tpl.range[0]) || 1) * 100));
    var form = Math.max(0, Math.min(100, Math.round(100 * Math.exp(-0.6 * Math.max(0, dev - 0.5)))));
    var errors = []; if (amp < 70) errors.push('shallow');
    var bad = Object.keys(per).filter(function (j) { return per[j] > tpl.tol[j] * 1.5; }).sort(function (x, y) { return per[y] / tpl.tol[y] - per[x] / tpl.tol[x]; })[0];
    if (bad) errors.push(bad + '_off');
    return { amp: amp, form: form, errors: errors };
  }
  function segment(prim, t, lo, hi, minMs) {
    var span = hi - lo || 1, sh = Math.abs(prim[0] - hi) < Math.abs(prim[0] - lo), reps = [], st = null, peak = 0;
    for (var i = 0; i < prim.length; i++) { var d = sh ? (hi - prim[i]) / span : (prim[i] - lo) / span;
      if (d < 0.2) { if (st !== null && peak > 0.3 && t[i] - t[st] >= minMs) reps.push([st, i]); st = i; peak = 0; } else if (st !== null) peak = Math.max(peak, d); }
    return reps;
  }
  /** Эталон из записи прямо в приложении (тот же формат, что делает Светлана): frames = [{ t, P }]. */
  function buildTemplate(o) {
    var frames = o.frames, kind = o.kind || 'reps', minRepMs = o.minRepMs || 400;
    if (!Array.isArray(frames) || frames.length < 15) throw new Error('нужно хотя бы 15 кадров позы');
    var S = series(frames), s = S.s, t = S.t, base = { v: 1, id: o.id, name: o.name, kind: kind, cue: o.cue || '', norms: o.norms || [6, 8, 12] };
    if (kind === 'hold') {
      var take = Math.floor(frames.length * 0.2), pose = {}, tol = {};
      Object.keys(s).forEach(function (k) { var a = s[k].slice(take, frames.length - take); pose[k] = a.reduce(function (x, y) { return x + y; }, 0) / a.length; tol[k] = 15; });
      base.pose = pose; base.tol = tol; return base;
    }
    var ranges = {}; Object.keys(s).forEach(function (k) { ranges[k] = range(s[k]); });
    var active = Object.keys(ranges).filter(function (k) { return k !== 'trunk' && ranges[k][1] - ranges[k][0] >= 25; });
    if (!active.length) throw new Error('в записи нет заметного движения суставов');
    var primary = active.reduce(function (a, b) { return ranges[b][1] - ranges[b][0] > ranges[a][1] - ranges[a][0] ? b : a; });
    var reps = segment(s[primary], t, ranges[primary][0], ranges[primary][1], minRepMs);
    if (reps.length < 2) throw new Error('в эталоне меньше 2 повторов — запишите 3–5 чистых повторов');
    var curve = {}, tolr = {};
    active.forEach(function (k) {
      var rs = reps.map(function (r) { return resample(s[k].slice(r[0], r[1] + 1)); });
      curve[k] = []; for (var i = 0; i < N; i++) curve[k].push(rs.reduce(function (x, r) { return x + r[i]; }, 0) / rs.length);
      var sq = 0; rs.forEach(function (r) { r.forEach(function (v, i) { sq += (v - curve[k][i]) * (v - curve[k][i]); }); });
      tolr[k] = Math.max(8, Math.round(Math.sqrt(sq / (rs.length * N)) * 2.5));
    });
    var spans = reps.map(function (r) { var x = range(s[primary].slice(r[0], r[1] + 1)); return x[1] - x[0]; });
    var durs = reps.map(function (r) { return t[r[1]] - t[r[0]]; });
    base.primary = primary; base.active = active; base.range = ranges[primary]; base.curve = curve; base.tol = tolr; base.minRepMs = minRepMs;
    base.span = Math.round(spans.reduce(function (x, y) { return x + y; }, 0) / spans.length); base.repMs = Math.round(durs.reduce(function (x, y) { return x + y; }, 0) / durs.length);
    return base;
  }
  /** Живой детектор для приложения: тот же интерфейс, что YZDetector.createDetector. */
  function createTemplateDetector(tpl) {
    var S = makeSeries(), n = 0, st = null, peak = 0, startHigh = null, issues = {}, out = [], hold = null;
    function issue(t, id) { if (issues[id] != null && t - issues[id] < 5000) return; issues[id] = t; out.push({ type: 'form', id: 'tpl_' + id }); }
    function reps(P, t) {
      S.push(P, t); var i = S.t.length - 1, lo = tpl.range[0], hi = tpl.range[1], span = hi - lo || 1, v = S.s[tpl.primary][i];
      if (startHigh === null) startHigh = Math.abs(v - hi) < Math.abs(v - lo);
      var d = startHigh ? (hi - v) / span : (v - lo) / span;
      if (d < 0.2) {
        if (st !== null && peak > 0.3 && t - S.t[st] >= (tpl.minRepMs || 400)) {
          var r = scoreRep(tpl, S.s, st, i); n++;
          out.push({ type: 'rep', n: n, amp: r.amp, form: r.form, dur: Math.round((t - S.t[st]) / 10) / 100 });
          r.errors.forEach(function (e) { issue(t, e); });
        }
        st = i; peak = 0;
      } else if (st !== null) peak = Math.max(peak, d);
      if (S.t.length > 1800 && st !== null && st > 600) { // держим в памяти не больше ~1 минуты кадров
        var cut = st; Object.keys(S.s).forEach(function (k) { S.s[k].splice(0, cut); }); S.t.splice(0, cut); st -= cut;
      }
    }
    function holdUpd(P, t) {
      var a = frameAngles(P), off = Object.keys(tpl.pose).filter(function (k) { return isFinite(a[k]) && Math.abs(a[k] - tpl.pose[k]) > tpl.tol[k]; });
      if (off.length) { if (hold) { if (hold.lostAt == null) hold.lostAt = t; else if (t - hold.lostAt > 400) { hold = null; issue(t, off[0] + '_off'); } } return; }
      if (!hold) { hold = { at: t, lostAt: null }; return; }
      hold.lostAt = null;
      if (t - hold.at >= 1000) { n++; out.push({ type: 'rep', n: n, amp: 100, form: Math.max(0, 100 - off.length * 20), dur: 1 }); hold.at = t; }
    }
    return { kind: 'tpl:' + tpl.id, supported: true, reset: function () { hold = null; }, update: function (P, t) { out = []; if (P && P.length >= 33) (tpl.kind === 'hold' ? holdUpd : reps)(P, t); return out; }, count: function () { return n; } };
  }
  /** Оценка целой записи (для проверки и тестов). */
  function evaluate(tpl, frames) {
    var det = createTemplateDetector(tpl), all = [], errs = [];
    frames.forEach(function (f) { det.update(f.lm || f.P, f.t).forEach(function (e) { if (e.type === 'rep') all.push({ amp: e.amp, form: e.form, dur: e.dur }); else errs.push(e.id); }); });
    return { reps: all, errors: errs };
  }
  function hintFor(code) {
    if (code === 'shallow') return 'Делай движение шире, как в эталоне!';
    var j = code.replace(/_off$/, ''); return 'Следи за ' + (JOINT_RU[j] || 'позой') + ', как в эталоне.';
  }
  var installed = {};
  /** Подключить пакет эталонов к приложению: каталог упражнений, программа «Новые упражнения», подсказки, детектор. */
  function install(pack, C, YZ) {
    if (!pack || pack.format !== 'pico-exercises' || !Array.isArray(pack.exercises) || !C || !YZ) return 0;
    if (!YZ.__tplWrapped) {
      var orig = YZ.createDetector;
      YZ.createDetector = function (kind) { if (typeof kind === 'string' && kind.indexOf('tpl:') === 0 && installed[kind.slice(4)]) return createTemplateDetector(installed[kind.slice(4)]); return orig(kind); };
      YZ.__tplWrapped = true;
    }
    var ids = [];
    pack.exercises.forEach(function (tpl) {
      if (!tpl || !tpl.id || !(tpl.kind === 'hold' ? tpl.pose : tpl.curve && tpl.active && tpl.active.length)) return;
      var id = 'tpl_' + String(tpl.id).replace(/[^\wа-яё]/gi, '_').slice(0, 40); installed[tpl.id] = tpl; ids.push(id);
      C.EXERCISES[id] = { id: id, kind: 'tpl:' + tpl.id, name: tpl.name, description: tpl.cue || 'Повторяй за эталоном.', cue: tpl.cue || 'Двигайся, как в эталоне!',
        norms: Array.isArray(tpl.norms) && tpl.norms.length === 3 ? tpl.norms : [6, 8, 12], unit: tpl.kind === 'hold' ? 'сек' : 'раз', maxSec: 90, template: true };
      tpl.active && tpl.active.forEach(function (j) { C.FORM_HINTS['tpl_' + j + '_off'] = hintFor(j + '_off'); });
      if (tpl.pose) Object.keys(tpl.pose).forEach(function (j) { C.FORM_HINTS['tpl_' + j + '_off'] = hintFor(j + '_off'); });
    });
    C.FORM_HINTS.tpl_shallow = hintFor('shallow');
    if (ids.length) {
      var prog = C.PROGRAMS.filter(function (p) { return p.id === 'pico-new'; })[0];
      if (!prog) { prog = { id: 'pico-new', name: 'Новые упражнения', description: 'Упражнения, которые добавил тренер', exercises: [] }; C.PROGRAMS.push(prog); }
      ids.forEach(function (id) { if (prog.exercises.indexOf(id) < 0) prog.exercises.push(id); });
    }
    return ids.length;
  }
  /** В приложении: сразу из кэша (последний полученный пакет), затем свежий assets/pico/exercises.json из сборки. */
  function boot(win) {
    var C = win.YZCore, YZ = win.YZDetector, ls = win.localStorage;
    try { install(JSON.parse(ls.getItem(CACHE_KEY) || 'null'), C, YZ); } catch (e) { /* битый кэш — игнорируем */ }
    if (typeof win.fetch !== 'function') return;
    win.fetch('assets/pico/exercises.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (pack) {
      if (pack && install(pack, C, YZ)) { try { ls.setItem(CACHE_KEY, JSON.stringify(pack)); } catch (e) { /* место кончилось */ } }
    }).catch(function () { /* пакета нет — работают встроенные упражнения */ });
  }
  if (typeof window !== 'undefined' && window.YZCore && window.YZDetector) boot(window);
  return { frameAngles: frameAngles, buildTemplate: buildTemplate, createTemplateDetector: createTemplateDetector, evaluate: evaluate, install: install, hintFor: hintFor, series: series };
});
