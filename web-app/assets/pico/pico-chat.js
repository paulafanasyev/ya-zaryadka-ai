// «Спроси Пико»: зарядка, учёба по шагам, рисование и полезные дела. Готовых ответов на домашку Пико не даёт.
// Работает сразу: по умолчанию отвечает сервер Я-Зарядки (POST /api/pico/chat), вводить ничего не нужно.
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
    try { var h = location.hostname; if (location.protocol === 'https:' && (h === 'xn----8sbapnu4bzhe.xn--p1ai' || h === 'www.xn----8sbapnu4bzhe.xn--p1ai' || /^ya-zaryadka-ai[a-z0-9-]*\.vercel\.app$/.test(h))) return location.origin; } catch (e) { /* нет location */ }
    return SITE_ORIGIN;
  })();
  // Адрес не задан — используем сервер по умолчанию; пустая строка — взрослый отключил чат.
  function serverUrl() { return typeof cfg.url === 'string' ? cfg.url.trim() : DEFAULT_URL; }
  var cfg = load();
  var history = [];
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) { /* нет места */ } }
  function el(tag, attrs, text) { var n = document.createElement(tag); for (var k in attrs || {}) n.setAttribute(k, attrs[k]); if (text != null) n.textContent = text; return n; }

  var css = el('style', {}, '' +
    '#pk-btn{position:fixed;right:14px;bottom:88px;z-index:50;width:60px;height:60px;border-radius:50%;border:0;background:#3a9c39;color:#fff;font:700 13px Montserrat,system-ui,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.25)}' +
    '#pk-panel{position:fixed;inset:auto 10px 10px 10px;max-height:78vh;z-index:80;display:none;flex-direction:column;background:#fff;border-radius:22px;box-shadow:0 10px 40px rgba(0,0,0,.3);overflow:hidden;font:15px Jost,system-ui,sans-serif;color:#1d2b1d}' +
    '#shell>#pk-panel{position:absolute;inset:auto 8px calc(8px + env(safe-area-inset-bottom,0px)) 8px;max-height:calc(100% - 24px)}' +
    '#pk-panel.on{display:flex}#pk-head{display:flex;align-items:center;gap:8px;padding:12px 14px;background:#3a9c39;color:#fff;font-weight:700}#pk-head button{margin-left:auto;background:none;border:0;color:#fff;font-size:22px}' +
    '#pk-chips{display:flex;gap:6px;padding:8px 10px;flex-wrap:wrap}#pk-chips button{border:0;border-radius:14px;padding:7px 11px;background:#e8f5e4;font:inherit}' +
    '#pk-log{flex:1;overflow:auto;padding:8px 12px;display:flex;flex-direction:column;gap:8px;min-height:160px}' +
    '.pk-m{max-width:85%;padding:9px 12px;border-radius:16px;white-space:pre-wrap;line-height:1.35}.pk-me{align-self:flex-end;background:#3a9c39;color:#fff}.pk-pico{align-self:flex-start;background:#f1f4ef}' +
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
  var busy = false;
  function send(text) {
    text = String(text || '').trim(); if (!text || busy) return;
    cfg = load();
    var url = serverUrl();
    if (!url) { say('Чат со мной выключен взрослым. Зато рисовать и решать примеры можно и без интернета!'); return; }
    busy = true; say(text, 'me'); input.value = ''; var wait = say('Пико думает…');
    var headers = { 'Content-Type': 'application/json' };
    if (cfg.token) headers.Authorization = 'Bearer ' + cfg.token;
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 30000) : null;
    var past = history.slice();
    fetch(url.replace(/\/+$/, '') + '/api/pico/chat', { method: 'POST', headers: headers, body: JSON.stringify({ text: text, history: past, conversationId: cfg.conv || undefined }), signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { s: r.status, j: j || {} }; }); })
      .then(function (x) {
        if (x.s === 403 && cfg.conv) { cfg.conv = null; save(); }
        var ok = x.s === 200 && x.j && typeof x.j.answer === 'string';
        var t = ok ? x.j.answer : x.s === 429 ? 'Я немного устал, давай через минутку!' : x.s === 401 ? 'Меня надо заново подключить. Позови взрослого.' : x.s === 503 ? 'Я пока отдыхаю. Давай порисуем или решим пример без интернета! (код 503)' : 'Что-то пошло не так. Попробуем ещё раз? (код ' + x.s + ')';
        if (ok) { cfg.conv = x.j.conversationId; save(); remember('user', text); remember('assistant', t); }
        wait.textContent = t; speak(t);
      })
      .catch(function (e) { wait.textContent = e && e.name === 'AbortError' ? 'Пико долго думает. Попробуй спросить ещё раз.' : 'Нет связи с Пико. Проверь интернет.'; })
      .then(function () { if (timer) clearTimeout(timer); busy = false; });
  }
  form.onsubmit = function (e) { e.preventDefault(); send(input.value); };
  btn.onclick = function () { cfg = load(); panel.classList.add('on'); if (!log.childNodes.length) say(serverUrl() ? 'Привет! Я Пико. С чем помочь: зарядка, домашка, урок или порисуем?' : 'Привет! Я Пико. Чат со мной сейчас выключен взрослым, но рисовать и решать примеры можно без интернета!'); input.focus(); };
  close.onclick = function () { panel.classList.remove('on'); set.classList.remove('on'); };
  gear.onclick = function () { say('Для взрослых: я уже подключён к серверу Я-Зарядки и отвечаю только про зарядку, учёбу, рисование и полезные дела. Отключить меня или указать свой сервер можно в разделе Меню → Родительский режим → «Магазин целей: цены в рублях и курс» → «Спроси Пико».'); };
  // Во время зарядки (камера на экране) кнопку прячем, чтобы не мешала.
  setInterval(function () { var v = document.querySelector('video'); btn.style.display = v && v.offsetParent !== null ? 'none' : ''; }, 1000);
})();
