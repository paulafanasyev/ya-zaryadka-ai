(function () {
  'use strict';
  if (typeof window === 'undefined') return;

  var Cap = window.Capacitor;
  var plugin = null;
  try {
    if (Cap && Cap.registerPlugin) plugin = Cap.registerPlugin('PicoLocalLLM');
  } catch (e) {
    plugin = null;
  }

  var KEY = 'yz_local_llm_v1';
  var SYSTEM =
    'Ты Пико — добрый и безопасный помощник ребёнка в приложении «Я-Зарядка AI». ' +
    'Отвечай только по-русски, коротко и понятно. Помогай с зарядкой, привычками, учёбой и простыми бытовыми вопросами. ' +
    'Не ставь диагнозы и не давай опасных медицинских советов. При боли, травме или плохом самочувствии советуй обратиться к взрослому.';

  function enabled() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw === null) return true;
      return JSON.parse(raw) !== false;
    } catch (e) {
      return true;
    }
  }

  function setEnabled(v) {
    try { localStorage.setItem(KEY, JSON.stringify(!!v)); } catch (e) {}
    updateToggleText();
  }

  function updateToggleText() {
    var el = document.getElementById('yz-local-ai-toggle-text');
    if (el) el.textContent = enabled() ? 'Офлайн ИИ: включён' : 'Офлайн ИИ: выключен';
  }

  function mk(tag, attrs, text) {
    var el = document.createElement(tag);
    attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) { el.setAttribute(k, attrs[k]); });
    if (text != null) el.textContent = text;
    return el;
  }

  function css() {
    if (document.getElementById('yz-local-ai-css')) return;
    var s = mk('style', { id: 'yz-local-ai-css' });
    s.textContent =
      '#yz-local-ai{position:fixed;inset:0;z-index:10050;background:#f4f4ee;display:flex;flex-direction:column}' +
      '#yz-local-ai .head{background:linear-gradient(135deg,#3da535,#7ccf55);color:#fff;padding:calc(14px + env(safe-area-inset-top,0px)) 16px 14px;display:flex;gap:10px;align-items:center}' +
      '#yz-local-ai .head b{font-size:18px;flex:1}' +
      '#yz-local-ai .chat{flex:1;overflow:auto;padding:14px;display:flex;flex-direction:column;gap:10px}' +
      '#yz-local-ai .msg{max-width:88%;padding:11px 13px;border-radius:18px;line-height:1.35;font-size:16px;white-space:pre-wrap;box-shadow:0 2px 10px rgba(0,0,0,.06)}' +
      '#yz-local-ai .user{align-self:flex-end;background:#dff3d8}' +
      '#yz-local-ai .bot{align-self:flex-start;background:#fff}' +
      '#yz-local-ai .muted{color:#6e766a;font-size:13px;text-align:center;padding:8px}' +
      '#yz-local-ai .form{padding:10px 12px calc(10px + env(safe-area-inset-bottom,0px));background:#fff;border-top:1px solid #d9dfd3;display:flex;gap:8px}' +
      '#yz-local-ai textarea{flex:1;min-height:46px;max-height:120px;border:2px solid #d9dfd3;border-radius:15px;padding:10px 12px;font-size:16px;resize:none;background:#fbfcf8}' +
      '#yz-local-ai button{border:0;border-radius:14px;padding:10px 14px;font-weight:700;font-size:14px;background:#2f8f2a;color:#fff}' +
      '#yz-local-ai button.alt{background:#eef3ea;color:#2f5f2b}' +
      '.yz-local-ai-setting{background:#fff;border-radius:18px;padding:13px 14px;box-shadow:0 2px 10px rgba(0,0,0,.06);margin-top:14px}' +
      '.yz-local-ai-setting b{display:block;font-size:16px;margin-bottom:5px}.yz-local-ai-setting span{display:block;color:#6e766a;font-size:13px;line-height:1.3;margin-bottom:10px}';
    document.head.appendChild(s);
  }

  function closeChat() {
    var old = document.getElementById('yz-local-ai');
    if (old) old.remove();
  }

  function openChat() {
    if (!plugin) {
      alert('Офлайн ИИ LiteRT-LM недоступен в этой сборке.');
      return;
    }
    css();
    closeChat();

    var root = mk('section', { id: 'yz-local-ai', 'aria-label': 'Офлайн ИИ Пико' });
    var head = mk('div', { 'class': 'head' });
    var back = mk('button', { 'class': 'alt', 'aria-label': 'Закрыть' }, 'Назад');
    var title = mk('b', {}, 'Пико · офлайн ИИ');
    var prep = mk('button', { 'class': 'alt' }, 'Проверить');
    head.appendChild(back); head.appendChild(title); head.appendChild(prep);

    var chat = mk('div', { 'class': 'chat' });
    var note = mk('div', { 'class': 'muted' }, 'Qwen3-0.6B · Google LiteRT-LM · интернет не нужен');
    chat.appendChild(note);

    var form = mk('div', { 'class': 'form' });
    var input = mk('textarea', { placeholder: 'Напиши вопрос Пико…', 'aria-label': 'Вопрос Пико' });
    var send = mk('button', {}, 'Отправить');
    form.appendChild(input); form.appendChild(send);

    root.appendChild(head); root.appendChild(chat); root.appendChild(form);
    document.body.appendChild(root);

    function bubble(cls, text) {
      var b = mk('div', { 'class': 'msg ' + cls });
      b.textContent = text;
      chat.appendChild(b);
      chat.scrollTop = chat.scrollHeight;
      return b;
    }

    back.addEventListener('click', closeChat);
    prep.addEventListener('click', function () {
      prep.disabled = true; prep.textContent = 'Загрузка…';
      plugin.ready()
        .then(function () { prep.textContent = 'Готово'; bubble('bot', 'Офлайн ИИ готов.'); })
        .catch(function () { prep.textContent = 'Ошибка'; bubble('bot', 'Не удалось загрузить офлайн-модель.'); })
        .finally(function () { prep.disabled = false; });
    });

    function submit() {
      var text = input.value.trim();
      if (!text || send.disabled) return;
      input.value = '';
      bubble('user', text);
      var wait = bubble('bot', 'Думаю…');
      send.disabled = true;
      plugin.generate({ prompt: text, system: SYSTEM })
        .then(function (r) {
          wait.textContent = (r && r.text) ? r.text : 'Пико не вернул ответ.';
        })
        .catch(function () {
          wait.textContent = 'Офлайн ИИ не смог ответить. Проверьте, что на телефоне достаточно свободной памяти.';
        })
        .finally(function () {
          send.disabled = false;
          input.focus();
        });
    }

    send.addEventListener('click', submit);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        submit();
      }
    });
    input.focus();
  }

  function injectSettings() {
    if (document.getElementById('yz-local-ai-setting')) return;
    var panes = Array.prototype.slice.call(document.querySelectorAll('.yzo-b,.screen,.modal,.panel'));
    var pane = panes.find(function (el) {
      return /Голос Пико|Настройки/.test(el.textContent || '');
    });
    if (!pane) return;

    var card = mk('div', { 'class': 'yz-local-ai-setting', id: 'yz-local-ai-setting' });
    var b = mk('b', {}, 'Офлайн ИИ Пико');
    var span = mk('span', {}, 'Qwen3-0.6B через Google LiteRT-LM. Модель встроена в приложение и работает без интернета.');
    var row = mk('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' });
    var toggle = mk('button', { id: 'yz-local-ai-toggle', 'class': 'alt' });
    var test = mk('button', {}, 'Проверить');
    var textEl = mk('span', { id: 'yz-local-ai-toggle-text' });
    row.appendChild(toggle); row.appendChild(test);
    card.appendChild(b); card.appendChild(span); card.appendChild(row); card.appendChild(textEl);

    pane.appendChild(card);
    toggle.addEventListener('click', function () { setEnabled(!enabled()); });
    test.addEventListener('click', openChat);
    updateToggleText();
  }

  document.addEventListener('click', function (e) {
    if (!enabled()) return;
    var target = e.target && e.target.closest ? e.target.closest('button,a,[role="button"],div') : e.target;
    if (!target) return;
    if (target.closest && target.closest('#yz-local-ai')) return;
    var text = (target.textContent || '').replace(/\s+/g, ' ').trim();
    if (/^Спроси Пико$|^Спроси Пико\b/.test(text)) {
      e.preventDefault();
      e.stopPropagation();
      if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      openChat();
    }
  }, true);

  css();
  setInterval(injectSettings, 500);
  window.PicoLocalAI = {
    enabled: enabled,
    setEnabled: setEnabled,
    openChat: openChat,
    plugin: plugin,
    model: 'Qwen3-0.6B_dynamic_wi4b32_afp32.litertlm'
  };
})();
