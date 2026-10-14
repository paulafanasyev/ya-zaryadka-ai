// «Эталон из видео»: инструмент для взрослого. Видео с 3–5 чистыми повторами упражнения → эталон Пико
// (кривые углов суставов + допуски, pico-templates.js) → assets/pico/exercises.json.
// Всё считается в браузере: видео никуда не загружается. Модель позы та же, что в приложении (vendor/mediapipe,
// при её отсутствии — jsDelivr/Google). Координаты x умножаются на соотношение сторон кадра, как в app.js,
// поэтому углы в эталоне совпадают с тем, что видит приложение во время зарядки.
(function () {
  'use strict';
  var FPS = 15;
  var CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
  var CDN_MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
  var LOCAL = 'vendor/mediapipe';
  var DRAFT_KEY = 'yz_etalon_draft_v1';
  var JOINT_RU = { knee_l: 'левое колено', knee_r: 'правое колено', hip_l: 'левое бедро', hip_r: 'правое бедро', elbow_l: 'левый локоть', elbow_r: 'правый локоть', shoulder_l: 'левое плечо', shoulder_r: 'правое плечо', trunk: 'корпус' };
  var LINKS = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
  var TR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya' };

  // ---------- чистые функции (проверяются в scripts/etalon-smoke.mjs) ----------
  function slug(s) {
    return String(s || '').toLowerCase().split('').map(function (c) { return TR[c] != null ? TR[c] : c; }).join('')
      .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);
  }
  /** Кадр MediaPipe → кадр эталона: x растянут на соотношение сторон, как в app.js. */
  function toFrame(landmarks, tMs, aspect) {
    return { t: Math.round(tMs), P: landmarks.map(function (p) { return { x: p.x * aspect, y: p.y, visibility: p.visibility }; }) };
  }
  /** Добавить/заменить эталон в пакете exercises.json. */
  function mergePack(pack, tpl) {
    var base = pack && pack.format === 'pico-exercises' && Array.isArray(pack.exercises) ? pack : { format: 'pico-exercises', version: 0, exercises: [] };
    var list = base.exercises.filter(function (e) { return e && e.id !== tpl.id; }).concat([tpl]);
    return { format: 'pico-exercises', version: (base.version || 0) + 1, exercises: list };
  }
  function norms(a, b, c) {
    var n = [a, b, c].map(function (v) { return Math.max(1, Math.min(60, Math.round(+v || 0))); });
    return n.every(function (v) { return v > 0; }) ? n : [6, 8, 12];
  }
  function describe(tpl, ev) {
    var lines = [];
    if (tpl.kind === 'hold') {
      lines.push('Тип: удержание позы. Пико засчитывает 1 секунду, пока поза совпадает с эталоном (допуск ±15° по каждому суставу).');
    } else {
      lines.push('Тип: повторы. Главный сустав: ' + (JOINT_RU[tpl.primary] || tpl.primary) + ', размах ' + Math.round(tpl.range[1] - tpl.range[0]) + '°.');
      lines.push('Пико следит за: ' + tpl.active.map(function (j) { return JOINT_RU[j] || j; }).join(', ') + '.');
      lines.push('Один повтор в эталоне длится в среднем ' + (tpl.repMs / 1000).toFixed(1) + ' с.');
    }
    if (ev) {
      var n = ev.reps.length, form = n ? Math.round(ev.reps.reduce(function (s, r) { return s + r.form; }, 0) / n) : 0;
      lines.push('Проверка на этом же видео: ' + n + ' ' + (tpl.kind === 'hold' ? 'сек. удержания' : 'повт.') + ', техника ' + form + '%.' + (ev.errors.length ? ' Замечаний: ' + ev.errors.length + '.' : ''));
    }
    return lines;
  }
  var api = { slug: slug, toFrame: toFrame, mergePack: mergePack, norms: norms, describe: describe };
  if (typeof window !== 'undefined') window.YZEtalon = api;
  if (typeof document === 'undefined' || !document.getElementById('etalon')) return;

  // ---------- страница ----------
  var T = window.YZTemplates;
  var $ = function (id) { return document.getElementById(id); };
  var lm = null, frames = null, tpl = null, TS = 0, busy = false, aspect = 1;
  var draft = (function () { try { return JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); } catch (e) { return null; } })();

  function status(msg, bad) { var s = $('status'); s.textContent = msg; s.className = bad ? 'bad' : ''; }
  function saveDraft() { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch (e) { /* нет места */ } }

  async function engine() {
    if (lm) return lm;
    var tries = [];
    try { var h = await fetch(LOCAL + '/pose_landmarker_lite.task', { method: 'HEAD' }); if (h.ok) { var b = new URL(LOCAL, location.href).href; tries.push([b, b + '/pose_landmarker_lite.task']); } } catch (e) { /* нет встроенной модели */ }
    tries.push([CDN, CDN_MODEL]);
    var last;
    for (var i = 0; i < tries.length; i++) {
      var base = tries[i][0], model = tries[i][1];
      try {
        var mp = await import(base + '/vision_bundle.mjs');
        var files = await mp.FilesetResolver.forVisionTasks(base + '/wasm');
        var opts = function (d) { return { baseOptions: { modelAssetPath: model, delegate: d }, runningMode: 'VIDEO', numPoses: 2, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 }; };
        try { lm = await mp.PoseLandmarker.createFromOptions(files, opts('GPU')); } catch (e) { lm = await mp.PoseLandmarker.createFromOptions(files, opts('CPU')); }
        return lm;
      } catch (e) { last = e; }
    }
    throw last || new Error('модель позы не загрузилась');
  }
  function seek(v, t) {
    return new Promise(function (ok) {
      var timer = setTimeout(done, 3000);
      function done() { clearTimeout(timer); v.removeEventListener('seeked', done); ok(); }
      v.addEventListener('seeked', done); v.currentTime = t;
    });
  }
  function draw(P) {
    var cv = $('canvas'), v = $('video'), x = cv.getContext('2d');
    cv.width = v.videoWidth; cv.height = v.videoHeight;
    x.drawImage(v, 0, 0, cv.width, cv.height);
    if (!P) return;
    x.strokeStyle = '#7cfc6a'; x.lineWidth = Math.max(3, cv.width / 160);
    LINKS.forEach(function (l) { var a = P[l[0]], b = P[l[1]]; x.beginPath(); x.moveTo(a.x * cv.width, a.y * cv.height); x.lineTo(b.x * cv.width, b.y * cv.height); x.stroke(); });
  }
  async function analyze() {
    var v = $('video');
    if (!v.src || !v.duration) { status('Сначала выбери видео.', true); return null; }
    var from = Math.max(0, +$('from').value || 0), to = Math.min(v.duration, +$('to').value || v.duration);
    if (to - from < 1) { status('Отрезок видео слишком короткий.', true); return null; }
    status('Загружаю модель позы…');
    await engine();
    aspect = v.videoWidth / Math.max(1, v.videoHeight);
    var out = [], miss = 0, multi = 0, n = Math.floor((to - from) * FPS);
    for (var k = 0; k <= n; k++) {
      var t = from + k / FPS;
      await seek(v, t);
      TS += Math.round(1000 / FPS);
      var res = lm.detectForVideo(v, TS), poses = (res && res.landmarks) || [];
      if (poses.length > 1) multi++;
      draw(poses[0]);
      if (poses.length) out.push(toFrame(poses[0], (t - from) * 1000, aspect)); else miss++;
      if (k % 5 === 0) status('Разбираю видео: ' + Math.round(k / n * 100) + '%');
    }
    var note = [];
    if (miss > n * 0.2) note.push('в ' + Math.round(miss / n * 100) + '% кадров человек не найден');
    if (multi > n * 0.1) note.push('в кадре несколько человек, взят первый');
    status('Видео разобрано: ' + out.length + ' кадров с позой' + (note.length ? ' (' + note.join('; ') + ')' : '') + '.', note.length > 0);
    return out;
  }
  function render() {
    var list = $('pack'); list.textContent = '';
    var ex = (draft && draft.exercises) || [];
    $('packCount').textContent = ex.length;
    ex.forEach(function (e) {
      var li = document.createElement('li');
      li.textContent = e.name + ' (' + e.id + ', ' + (e.kind === 'hold' ? 'удержание' : 'повторы') + ') ';
      var del = document.createElement('button'); del.type = 'button'; del.className = 'link'; del.textContent = 'убрать';
      del.onclick = function () { draft.exercises = draft.exercises.filter(function (x) { return x.id !== e.id; }); saveDraft(); render(); };
      li.appendChild(del); list.appendChild(li);
    });
    $('download').disabled = !ex.length;
  }
  function download(name, obj) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 1)], { type: 'application/json' }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }
  async function run(fn) {
    if (busy) return; busy = true; document.body.classList.add('busy');
    try { await fn(); } catch (e) { status('Ошибка: ' + (e && e.message || e), true); }
    finally { busy = false; document.body.classList.remove('busy'); }
  }

  $('file').onchange = function () {
    var f = this.files && this.files[0]; if (!f) return;
    var v = $('video'); v.src = URL.createObjectURL(f);
    v.onloadedmetadata = function () { $('to').value = Math.floor(v.duration * 10) / 10; $('from').value = 0; status('Видео загружено: ' + v.duration.toFixed(1) + ' с, ' + v.videoWidth + '×' + v.videoHeight + '. Можно обрезать начало и конец.'); };
    if (!$('name').value) $('name').value = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
  };
  $('build').onclick = function () {
    run(async function () {
      var name = $('name').value.trim(); if (!name) { status('Напиши название упражнения.', true); return; }
      var id = slug($('id').value || name); if (!id) { status('Не получился id: напиши его латиницей.', true); return; }
      frames = await analyze(); if (!frames) return;
      tpl = T.buildTemplate({ frames: frames, id: id, name: name, cue: $('cue').value.trim(), kind: $('kind').value, norms: norms($('n1').value, $('n2').value, $('n3').value), minRepMs: Math.max(200, +$('minRep').value || 400) });
      var ev = T.evaluate(tpl, frames);
      $('result').textContent = describe(tpl, ev).join('\n');
      $('add').disabled = false; $('check').disabled = false;
      status('Эталон готов. Проверь цифры и добавь в пакет.');
    });
  };
  $('check').onclick = function () {
    run(async function () {
      if (!tpl) return;
      var f = await analyze(); if (!f) return;
      var ev = T.evaluate(tpl, f);
      $('result').textContent = describe(tpl, null).join('\n') + '\nПроверка на этом видео: ' + ev.reps.length + ' ' + (tpl.kind === 'hold' ? 'сек. удержания' : 'повт.') + (ev.reps.length ? ', техника ' + Math.round(ev.reps.reduce(function (s, r) { return s + r.form; }, 0) / ev.reps.length) + '%' : '') + (ev.errors.length ? ', подсказки: ' + ev.errors.map(function (e) { return (window.YZTemplates.hintFor(e.replace(/^tpl_/, ''))); }).filter(function (x, i, a) { return a.indexOf(x) === i; }).join(' ') : '') + '.';
      status('Проверка готова. Для проверки загрузи другое видео (например, с ошибками) и нажми ещё раз.');
    });
  };
  $('add').onclick = function () { if (!tpl) return; draft = mergePack(draft, tpl); saveDraft(); render(); status('«' + tpl.name + '» в пакете. Можно сделать следующее упражнение.'); };
  $('download').onclick = function () {
    run(async function () {
      var base = null;
      try { var r = await fetch('assets/pico/exercises.json', { cache: 'no-cache' }); if (r.ok) base = await r.json(); } catch (e) { /* без текущего пакета */ }
      var pack = base;
      ((draft && draft.exercises) || []).forEach(function (e) { pack = mergePack(pack, e); });
      download('exercises.json', pack);
      status('Скачан exercises.json: ' + pack.exercises.length + ' упражн. Пришли его в чат или положи в web-app/assets/pico/exercises.json.');
    });
  };
  $('clear').onclick = function () { draft = null; try { localStorage.removeItem(DRAFT_KEY); } catch (e) { /* ок */ } render(); };
  render();
})();
