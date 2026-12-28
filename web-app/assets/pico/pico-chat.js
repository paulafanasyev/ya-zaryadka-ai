// «Спроси Пико»: зарядка, учёба по шагам, рисование и полезные дела. Готовых ответов на домашку Пико не даёт.
// Отвечает сервер Я-Зарядки (POST /api/pico/chat), вводить адрес не нужно.
// Вопросы ребёнка уходят на сервер и во внешнюю ИИ-модель, поэтому чат включается только после разрешения
// взрослого: один раз ввести PIN родителя. Разрешение привязано к текущему PIN (после смены PIN или
// «Удалить все данные» его нужно дать заново) и отзывается кнопкой ⚙ в окне чата.
// Взрослый в родительском режиме может указать свой сервер Светланы или отключить чат (очистить адрес).
// Окно чата живёт внутри окна приложения (#shell): на компьютере это «телефон» по центру, на телефоне — весь экран.
(function () {
  'use strict';
  if (typeof document === 'undefined') return;
  var KEY = 'yz_pico_chat_v1';
  // Пока я-зарядка.рф не подключён к хостингу, сервер Пико живёт на Vercel. Когда домен заработает, поменять здесь.
  var SITE = 'https://ya-zaryadka-ai.vercel.app';
  var SITE_ORIGIN = SITE;
  // На сайте — тот же адрес, в приложении (Android/iOS) — сервер SITE_ORIGIN.
  var DEFAULT_URL = (function () {
    try { var h = location.hostname; if (location.protocol === 'https:' && (h === 'xn----8sbapnu4bzhe.xn--p1ai' || h === 'www.xn----8sbapnu4bzhe.xn--p1ai' || /^ya-zaryadka[a-z0-9-]*\.vercel\.app$/.test(h))) return location.origin; } catch (e) { /* нет location */ }
    return SITE_ORIGIN;
  })();
  // Адрес не задан — используем сервер по умолчанию; пустая строка — взрослый отключил чат.
  function serverUrl() { return typeof cfg.url === 'string' ? cfg.url.trim() : DEFAULT_URL; }
  var cfg = load();
  var history = [];
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) { /* нет места */ } }
  function el(tag, attrs, text) { var n = document.createElement(tag); for (var k in attrs || {}) n.setAttribute(k, attrs[k]); if (text != null) n.textContent = text; return n; }

  // ---------- разрешение родителя (тот же PIN и та же блокировка, что в app.js) ----------
  var PIN_KEY = 'yz_parent_pin_v2', LOCK_KEY = 'yz_parent_lock_v1', OK_KEY = 'yz_pico_chat_consent_v1';
  var ITER = 150000, FREE = 5, BASE_LOCK = 30000, MAX_LOCK = 900000;
  function readJ(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function pinRec() { var r = readJ(PIN_KEY); return r && r.salt && r.hash ? r : null; }
  function consented() { var c = readJ(OK_KEY), r = pinRec(); return !!(c && r && c.salt === r.salt); }
  function hex(b) { return Array.prototype.map.call(b, function (x) { return x.toString(16).padStart(2, '0'); }).join(''); }
  function unhex(h) { var a = new Uint8Array(h.length / 2); for (var i = 0; i < a.length; i++) a[i] = parseInt(h.substr(i * 2, 2), 16); return a; }
  function checkPin(pin) {
    var now = Date.now(), lock = readJ(LOCK_KEY) || { fails: 0, until: 0 }, rec = pinRec();
    if (!rec) return Promise.resolve({ ok: false, nopin: true });
    if (lock.until > now) return Promise.resolve({ ok: false, lockedMs: lock.until - now, left: 0 });
    if (typeof crypto === 'undefined' || !crypto.subtle || typeof TextEncoder === 'undefined') return Promise.resolve({ ok: false, nocrypto: true });
    return crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits'])
      .then(function (key) { return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unhex(rec.salt), iterations: rec.iter || ITER }, key, 256); })
      .then(function (bits) {
        if (hex(new Uint8Array(bits)) === rec.hash) { localStorage.removeItem(LOCK_KEY); return { ok: true, salt: rec.salt }; }
        var fails = (lock.fails || 0) + 1;
        var until = fails >= FREE ? now + Math.min(MAX_LOCK, BASE_LOCK * Math.pow(2, fails - FREE)) : 0;
        try { localStorage.setItem(LOCK_KEY, JSON.stringify({ fails: fails, until: until })); } catch (e) { /* нет места */ }
        return { ok: false, lockedMs: until ? until - now : 0, left: Math.max(0, FREE - fails) };
      });
  }

  var css = el('style', {}, '' +
    '#pk-btn{position:fixed;right:14px;bottom:88px;z-index:50;width:60px;height:60px;border-radius:50%;border:0;background:#3a9c39;color:#fff;font:700 13px Montserrat,system-ui,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.25)}' +
    '#pk-panel{position:fixed;inset:auto 10px 10px 10px;max-height:78vh;z-index:80;display:none;flex-direction:column;background:#fff;border-radius:22px;box-shadow:0 10px 40px rgba(0,0,0,.3);overflow:hidden;font:15px Jost,system-ui,sans-serif;color:#1d2b1d}' +
    '#shell>#pk-panel{position:absolute;inset:auto 8px calc(8px + env(safe-area-inset-bottom,0px)) 8px;max-height:calc(100% - 24px)}' +
    '#pk-panel.on{display:flex}#pk-head{display:flex;align-items:center;gap:8px;padding:12px 14px;background:#3a9c39;color:#fff;font-weight:700}#pk-head button{margin-left:auto;background:none;border:0;color:#fff;font-size:22px}' +
    '#pk-chips{display:flex;gap:6px;padding:8px 10px;flex-wrap:wrap}#pk-chips button{border:0;border-radius:14px;padding:7px 11px;background:#e8f5e4;font:inherit}' +
    '#pk-log{flex:1;overflow:auto;padding:8px 12px;display:flex;flex-direction:column;gap:8px;min-height:160px}' +
    '.pk-m{max-width:85%;padding:9px 12px;border-radius:16px;white-space:pre-wrap;line-height:1.35}.pk-me{align-self:flex-end;background:#3a9c39;color:#fff}.pk-pico{align-self:flex-start;background:#f1f4ef}' +
    '.pk-gate{white-space:normal}.pk-gate p{margin:6px 0}.pk-gate-row{display:flex;gap:6px;margin-top:6px}.pk-gate-row input{width:96px;border:1px solid #cfd8ca;border-radius:12px;padding:8px;font:inherit}' +
    '.pk-gate-row button,.pk-revoke{border:0;border-radius:12px;padding:8px 12px;background:#3a9c39;color:#fff;font:inherit}.pk-revoke{display:block;margin-top:8px}.pk-gate-msg{color:#b3261e;min-height:1.2em}' +
    '#pk-form{display:flex;gap:6px;padding:10px;border-top:1px solid #e3e8df}#pk-form input{flex:1;border:1px solid #cfd8ca;border-radius:14px;padding:10px;font:inherit}#pk-form button{border:0;border-radius:14px;padding:0 14px;background:#3a9c39;color:#fff;font:inherit}' +
    '#pk-set{padding:12px;display:none;flex-direction:column;gap:8px}#pk-set.on{display:flex}#pk-set input{border:1px solid #cfd8ca;border-radius:12px;padding:9px;font:inherit}#pk-set button{border:0;border-radius:12px;padding:10px;background:#3a9c39;color:#fff;font:inherit}');
  document.head.appendChild(css);

  var btn = el('button', { id: 'pk-btn', type: 'button', 'aria-label': 'Спросить Пико' }, 'Пико');
  var panel = el('div', { id: 'pk-panel', role: 'dialog', 'aria-label': 'Спроси Пико' });
  var head = el('div', { id: 'pk-head' }); head.appendChild(el('span', {}, 'Спроси Пико')); var gear = el('button', { type: 'button', 'aria-label': 'Для родителей' }, '⚙'); var close = el('button', { type: 'button', 'aria-label': 'Закрыть' }, '×'); head.appendChild(gear); head.appendChild(close);
  var chips = el('div', { id: 'pk-chips' });
  [['💪 Зарядка', 'Как правильно делать приседания?'], ['📚 Домашка', 'Помоги мне с домашним заданием'], ['🎓 Урок', 'Расскажи мне что-нибудь интересное и проверь, понял ли я'], ['🎨 Рисуем', 'Давай нарисуем что-нибудь по шагам']].forEach(function (c) { var b = el('button', { type: 'button' }, c[0]); b.onclick = function () { send(c[1]); }; chips.appendChild(b); });
  var log = el('div', { id: 'pk-log', 'aria-live': 'polite' });
  var form = el('form', { id: 'pk-form' }); var input = el('input', { type: 'text', maxlength: '500', placeholder: 'Напиши Пико…', 'aria-label': 'Сообщение' }); form.appendChild(input); form.appendChild(el('button', { type: 'submit' }, '➤'));
  var set = el('div', { id: 'pk-set' });
  [head, chips, log, form, set].forEach(function (n) { panel.appendChild(n); });
  var host = document.getElementById('shell') || document.body; document.body.appendChild(btn); host.appendChild(panel);

  function say(text, who) { var m = el('div', { class: 'pk-m ' + (who === 'me' ? 'pk-me' : 'pk-pico') }, text); log.appendChild(m); log.scrollTop = log.scrollHeight; return m; }
  function speak(text) { try { var v = window.PikoBundledTTS; if (cfg.voice === false || !v) return; v.stop && v.stop(); v.speak(text).catch(function () { /* без голоса */ }); } catch (e) { /* без голоса */ } }
  function remember(role, content) { history.push({ role: role, content: String(content).slice(0, 600) }); if (history.length > 8) history = history.slice(-8); }

  // Карточка «Для взрослого»: что уходит на сервер и поле для PIN. Вопрос ребёнка ждёт и уйдёт после разрешения.
  var gate = null, pending = null;
  function askConsent(text) {
    if (text) pending = text;
    if (gate && gate.parentNode) { log.scrollTop = log.scrollHeight; return; }
    gate = el('div', { class: 'pk-m pk-pico pk-gate' });
    gate.appendChild(el('b', {}, 'Для взрослого'));
    gate.appendChild(el('p', {}, cfg.provider === 'offline' ? 'Локальная модель обрабатывает вопросы на этом устройстве. Текст не отправляется в интернет. Чтобы разрешить детский ИИ-чат, введите PIN родителя.' : 'Чтобы Пико отвечал, вопросы ребёнка отправляются на сервер Я-Зарядки и выбранному внешнему ИИ-агенту. Имя, возраст и видео с камеры туда не уходят, но ребёнок может сам написать что-то личное. Чтобы разрешить чат, введите PIN родителя.'));
    var row = el('div', { class: 'pk-gate-row' });
    var pin = el('input', { type: 'password', inputmode: 'numeric', maxlength: '4', autocomplete: 'off', placeholder: 'PIN', 'aria-label': 'PIN родителя' });
    var ok = el('button', { type: 'button' }, 'Разрешить');
    var msg = el('p', { class: 'pk-gate-msg', 'aria-live': 'polite' });
    row.appendChild(pin); row.appendChild(ok); gate.appendChild(row); gate.appendChild(msg);
    ok.onclick = function () {
      var v = String(pin.value || '').trim(); pin.value = '';
      if (!/^\d{4}$/.test(v)) { msg.textContent = 'Нужен PIN из 4 цифр.'; return; }
      ok.disabled = true; msg.textContent = 'Проверяю…';
      checkPin(v).then(function (r) {
        ok.disabled = false;
        if (r.ok) {
          try { localStorage.setItem(OK_KEY, JSON.stringify({ salt: r.salt, at: Date.now() })); } catch (e) { /* нет места */ }
          gate.remove(); gate = null; say('Спасибо! Теперь можно спрашивать.');
          var t = pending; pending = null; if (t) send(t);
          return;
        }
        msg.textContent = r.nopin ? 'PIN родителя ещё не задан. Задайте его: Меню → Родительский режим.'
          : r.nocrypto ? 'Браузер не умеет проверять PIN. Откройте приложение через https.'
          : r.lockedMs ? 'Слишком много попыток. Подождите ' + Math.ceil(r.lockedMs / 1000) + ' сек.'
          : 'Неверный PIN. Осталось попыток: ' + r.left + '.';
      }).catch(function () { ok.disabled = false; msg.textContent = 'Не получилось проверить PIN. Попробуйте ещё раз.'; });
    };
    log.appendChild(gate); log.scrollTop = log.scrollHeight;
  }

  var busy = false;
  function send(text) {
    text = String(text || '').trim(); if (!text || busy) return;
    cfg = load();
    var provider = cfg.provider || 'default';
    var url = serverUrl();
    if (provider !== 'offline' && !url) { say('Чат со мной выключен взрослым. Зато рисовать и решать примеры можно и без интернета!'); return; }
    if (!consented()) { input.value = ''; askConsent(text); return; }
    busy = true; say(text, 'me'); input.value = ''; var wait = say('Пико думает…');
    if (provider === 'offline') {
      if (!window.YZAiSettings || !window.YZAiSettings.isOfflineReady()) {
        wait.textContent = 'Офлайн-модель ещё не загружена. Взрослый может скачать её в Меню → Родительский режим → Настройки → ИИ-агенты Пико.';
        busy = false; return;
      }
      window.YZAiSettings.generate(history, text).then(function (answer) {
        wait.textContent = answer; remember('user', text); remember('assistant', answer); speak(answer);
      }).catch(function () { wait.textContent = 'Локальная модель не запустилась. Проверьте память устройства или повторно загрузите модель.'; })
        .then(function () { busy = false; });
      return;
    }
    var headers = { 'Content-Type': 'application/json' };
    if (cfg.token) headers.Authorization = 'Bearer ' + cfg.token;
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 30000) : null;
    var past = history.slice();
    fetch(url.replace(/\/+$/, '') + '/api/pico/chat', { method: 'POST', headers: headers, body: JSON.stringify({ text: text, history: past, conversationId: cfg.conv || undefined, provider: provider === 'gigachat' ? 'gigachat' : 'default' }), signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { s: r.status, j: j || {} }; }); })
      .then(function (x) {
        if (x.s === 403 && cfg.conv) { cfg.conv = null; save(); }
        var ok = x.s === 200 && x.j && typeof x.j.answer === 'string';
        var t = ok ? x.j.answer : x.s === 429 ? 'Я немного устал, давай через минутку!' : x.s === 401 ? 'Меня надо заново подключить. Позови взрослого.' : x.s === 503 ? 'Этот ИИ-агент ещё не подключён на сервере. Выбери основной ИИ или офлайн-модель в настройках.' : 'Что-то пошло не так. Попробуем ещё раз? (код ' + x.s + ')';
        if (ok) { cfg.conv = x.j.conversationId; save(); remember('user', text); remember('assistant', t); }
        wait.textContent = t; speak(t);
      })
      .catch(function (e) { wait.textContent = e && e.name === 'AbortError' ? 'Пико долго думает. Попробуй спросить ещё раз.' : 'Нет связи с Пико. Проверь интернет.'; })
      .then(function () { if (timer) clearTimeout(timer); busy = false; });
  }
  form.onsubmit = function (e) { e.preventDefault(); send(input.value); };
  btn.onclick = function () {
    cfg = load(); panel.classList.add('on');
    var provider = cfg.provider || 'default';
    if (!log.childNodes.length) say(provider === 'offline' ? 'Привет! Я Пико. Сейчас отвечаю локальной моделью на этом устройстве.' : serverUrl() ? 'Привет! Я Пико. С чем помочь: зарядка, домашка, урок или порисуем?' : 'Привет! Я Пико. Чат со мной сейчас выключен взрослым, но рисовать и решать примеры можно без интернета!');
    if ((provider === 'offline' || serverUrl()) && !consented()) askConsent();
    input.focus();
  };
  close.onclick = function () { panel.classList.remove('on'); set.classList.remove('on'); };
  gear.onclick = function () {
    say('Для взрослых: выберите агента в Меню → Родительский режим → Настройки → ИИ-агенты Пико. Облачные агенты отправляют текст вопроса на сервер и выбранному провайдеру. Локальная модель отвечает на устройстве без отправки текста в облако. Разрешение детского чата можно отозвать здесь.');
    if (consented()) {
      var m = say('Чат разрешён родителем.');
      var b = el('button', { type: 'button', class: 'pk-revoke' }, 'Отозвать разрешение');
      b.onclick = function () { localStorage.removeItem(OK_KEY); m.textContent = 'Разрешение отозвано. Чтобы снова включить чат, понадобится PIN родителя.'; };
      m.appendChild(b);
    }
  };
  // Во время зарядки (камера на экране) кнопку прячем, чтобы не мешала.
  setInterval(function () { var v = document.querySelector('video'); btn.style.display = v && v.offsetParent !== null ? 'none' : ''; }, 1000);
})();
