// «Спроси Пико»: репетитор, уроки и рисование по шагам. Отвечает Светлана в режиме Пико
// (сервер Svetlana-2.0, POST /api/pico/chat, детский токен). Готовых ответов на домашку Пико не даёт.
// Подключает родитель: адрес сервера и токен за «родительской» проверкой. Без настройки кнопка просто подсказывает позвать взрослого.
(function () {
  'use strict';
  if (typeof document === 'undefined') return;
  var KEY = 'yz_pico_chat_v1';
  var cfg = load();
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) { /* нет места */ } }
  function el(tag, attrs, text) { var n = document.createElement(tag); for (var k in attrs || {}) n.setAttribute(k, attrs[k]); if (text != null) n.textContent = text; return n; }

  var css = el('style', {}, '' +
    '#pk-btn{position:fixed;right:14px;bottom:88px;z-index:50;width:60px;height:60px;border-radius:50%;border:0;background:#3a9c39;color:#fff;font:700 13px Montserrat,system-ui,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.25)}' +
    '#pk-panel{position:fixed;inset:auto 10px 10px 10px;max-height:78vh;z-index:51;display:none;flex-direction:column;background:#fff;border-radius:22px;box-shadow:0 10px 40px rgba(0,0,0,.3);overflow:hidden;font:15px Jost,system-ui,sans-serif;color:#1d2b1d}' +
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
  [['📚 Домашка', 'Помоги мне с домашним заданием'], ['🎓 Урок', 'Расскажи мне что-нибудь интересное и проверь, понял ли я'], ['🎨 Рисуем', 'Давай нарисуем что-нибудь по шагам']].forEach(function (c) { var b = el('button', { type: 'button' }, c[0]); b.onclick = function () { send(c[1]); }; chips.appendChild(b); });
  var log = el('div', { id: 'pk-log', 'aria-live': 'polite' });
  var form = el('form', { id: 'pk-form' }); var input = el('input', { type: 'text', maxlength: '500', placeholder: 'Напиши Пико…', 'aria-label': 'Сообщение' }); form.appendChild(input); form.appendChild(el('button', { type: 'submit' }, '➤'));
  var set = el('div', { id: 'pk-set' });
  [head, chips, log, form, set].forEach(function (n) { panel.appendChild(n); });
  document.body.appendChild(btn); document.body.appendChild(panel);

  function say(text, who) { var m = el('div', { class: 'pk-m ' + (who === 'me' ? 'pk-me' : 'pk-pico') }, text); log.appendChild(m); log.scrollTop = log.scrollHeight; return m; }
  function speak(text) { try { if (cfg.voice !== false && window.speechSynthesis) { var u = new SpeechSynthesisUtterance(text); u.lang = 'ru-RU'; speechSynthesis.cancel(); speechSynthesis.speak(u); } } catch (e) { /* без голоса */ } }
  var busy = false;
  function send(text) {
    text = String(text || '').trim(); if (!text || busy) return;
    if (!cfg.url || !cfg.token) { say('Попроси маму или папу подключить меня: кнопка ⚙ вверху.'); return; }
    busy = true; say(text, 'me'); input.value = ''; var wait = say('Пико думает…');
    fetch(cfg.url.replace(/\/+$/, '') + '/api/pico/chat', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + cfg.token }, body: JSON.stringify({ text: text, conversationId: cfg.conv || undefined }) })
      .then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }); })
      .then(function (x) {
        if (x.s === 403 && cfg.conv) { cfg.conv = null; save(); }
        var t = x.s === 200 ? x.j.answer : x.s === 429 ? 'Я немного устал, давай через минутку!' : x.s === 401 ? 'Меня надо заново подключить. Позови взрослого.' : 'Что-то пошло не так. Попробуем ещё раз?';
        if (x.s === 200) { cfg.conv = x.j.conversationId; save(); }
        wait.textContent = t; speak(t);
      })
      .catch(function () { wait.textContent = 'Нет связи с Пико. Проверь интернет.'; })
      .then(function () { busy = false; });
  }
  form.onsubmit = function (e) { e.preventDefault(); send(input.value); };
  btn.onclick = function () { panel.classList.add('on'); if (!log.childNodes.length) say(cfg.url ? 'Привет! Я Пико. С чем помочь: домашка, урок или порисуем?' : 'Привет! Я Пико. Чтобы поболтать со мной, попроси взрослого подключить меня (⚙).'); input.focus(); };
  close.onclick = function () { panel.classList.remove('on'); set.classList.remove('on'); };
  // Родительская проверка: пример, который ребёнку младшего возраста решить сложно.
  gear.onclick = function () {
    var a = 12 + Math.floor(Math.random() * 30), b = 3 + Math.floor(Math.random() * 6);
    set.textContent = ''; set.appendChild(el('div', {}, 'Для родителей: сколько будет ' + a + ' × ' + b + '?'));
    var ans = el('input', { inputmode: 'numeric', 'aria-label': 'Ответ' }); var url = el('input', { type: 'url', placeholder: 'Адрес Светланы, например https://svetlana.example.ru', value: cfg.url || '' });
    var tok = el('input', { type: 'password', placeholder: 'Токен Пико (SVETLANA_PICO_TOKEN)', value: cfg.token || '' }); var ok = el('button', { type: 'button' }, 'Сохранить');
    var voice = el('label', {}); var cb = el('input', { type: 'checkbox' }); cb.checked = cfg.voice !== false; voice.appendChild(cb); voice.appendChild(document.createTextNode(' Пико читает ответы вслух'));
    [ans, url, tok, voice, ok].forEach(function (n) { set.appendChild(n); });
    ok.onclick = function () {
      if (Number(ans.value) !== a * b) { ans.value = ''; ans.placeholder = 'Неверно, попробуйте ещё'; return; }
      var u = url.value.trim(); if (u && !/^https:\/\//.test(u) && !/^http:\/\/(localhost|127\.0\.0\.1|10\.|192\.168\.)/.test(u)) { url.value = ''; url.placeholder = 'Нужен адрес https://'; return; }
      cfg.url = u; cfg.token = tok.value.trim(); cfg.voice = cb.checked; cfg.conv = null; save(); set.classList.remove('on'); say('Готово! Теперь можно со мной болтать.');
    };
    set.classList.add('on'); ans.focus();
  };
  // Во время зарядки (камера на экране) кнопку прячем, чтобы не мешала.
  setInterval(function () { var v = document.querySelector('video'); btn.style.display = v && v.offsetParent !== null ? 'none' : ''; }, 1000);
})();
