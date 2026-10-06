// Вьетнамская версия ЯЗарядки: перевод интерфейса и речи Пико на лету.
// Словарь (русский фрагмент → вьетнамский) лежит в vi-dict-*.js. Здесь: перевод текста на экране,
// подсказок, голоса, дат и валюты (₫). Загружается первым, до остальных скриптов.
(function () {
  'use strict';
  var D = window.YZ_VI_DICT || {};
  var CYR = /[А-Яа-яЁё₽]/;
  var L = 'А-Яа-яЁё';
  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  var keys = Object.keys(D).filter(function (k) { return k.length > 1 && D[k]; }).sort(function (a, b) { return b.length - a.length; });
  var RE = null;
  try {
    RE = new RegExp(keys.map(function (k) {
      var s = esc(k);
      if (new RegExp('^[' + L + ']').test(k)) s = '(?<![' + L + '])' + s;
      if (new RegExp('[' + L + ']$').test(k)) s = s + '(?![' + L + '])';
      return s;
    }).join('|'), 'g');
  } catch (e) { RE = null; }
  var cache = new Map();
  function t(s) {
    if (s == null) return s; s = String(s);
    if (!CYR.test(s)) return s;
    if (cache.has(s)) return cache.get(s);
    var k = s.trim(), out;
    if (D[k]) out = s.replace(k, D[k]);
    else {
      out = RE ? s.replace(RE, function (m) { return D[m] != null ? D[m] : m; }) : s;
    }
    out = out.replace(/(\d)\s?₽/g, '$1 ₫').replace(/₽/g, '₫');
    if (cache.size > 5000) cache.clear();
    cache.set(s, out);
    return out;
  }
  window.YZVI = { t: t, dict: D };

  // ---------- экран ----------
  var ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
  var mine = new WeakMap();
  function fixInput(el) {
    if (el.tagName === 'INPUT' && el.getAttribute('max') === '100' && /Рублей за одно Сердце/.test(el.getAttribute('aria-label') || '')) el.setAttribute('max', '30000');
  }
  function trText(n) {
    var v = n.data; if (!CYR.test(v) || mine.get(n) === v) return;
    var p = n.parentNode; if (p && (p.nodeName === 'SCRIPT' || p.nodeName === 'STYLE' || p.nodeName === 'TEXTAREA')) return;
    var o = t(v); mine.set(n, o); if (o !== v) n.data = o;
  }
  function trEl(el) {
    if (el.nodeType !== 1) return;
    fixInput(el);
    for (var i = 0; i < ATTRS.length; i++) { var a = el.getAttribute(ATTRS[i]); if (a && CYR.test(a)) el.setAttribute(ATTRS[i], t(a)); }
    if (el.tagName === 'INPUT' && (el.type === 'button' || el.type === 'submit') && CYR.test(el.value)) el.value = t(el.value);
  }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) return trText(root);
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    if (root.nodeType === 1) trEl(root);
    var w = document.createTreeWalker(root, 5, null), n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) trText(n); else trEl(n); }
  }
  var mo = new MutationObserver(function (ms) {
    for (var i = 0; i < ms.length; i++) {
      var m = ms[i];
      if (m.type === 'characterData') trText(m.target);
      else if (m.type === 'attributes') trEl(m.target);
      else for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]);
    }
  });
  mo.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS.concat(['max']) });
  document.documentElement.lang = 'vi';
  document.title = 'YaZaryadka AI';
  if (document.readyState !== 'loading') walk(document.body); else document.addEventListener('DOMContentLoaded', function () { walk(document.body); });

  // ---------- всплывающие окна, даты, числа ----------
  ['alert', 'confirm', 'prompt'].forEach(function (f) { var o = window[f]; if (o) window[f] = function (msg, def) { return o.call(window, t(msg), def); }; });
  function loc(l) { return (!l || /^ru/i.test(String(l))) ? 'vi-VN' : l; }
  ['toLocaleDateString', 'toLocaleTimeString', 'toLocaleString'].forEach(function (f) { var o = Date.prototype[f]; Date.prototype[f] = function (l, opt) { return o.call(this, loc(l), opt); }; });
  var nO = Number.prototype.toLocaleString; Number.prototype.toLocaleString = function (l, opt) { return nO.call(this, loc(l), opt); };
  try { var IDTF = Intl.DateTimeFormat; Intl.DateTimeFormat = function (l, o) { return new IDTF(loc(l), o); }; Intl.DateTimeFormat.prototype = IDTF.prototype; Intl.DateTimeFormat.supportedLocalesOf = IDTF.supportedLocalesOf; } catch (e) { /* ignore */ }

  // ---------- «Спроси Пико»: просим сервер отвечать по-вьетнамски ----------
  var f0 = window.fetch;
  if (f0) window.fetch = function (url, opt) {
    try {
      if (/\/api\/pico\/chat/.test(String(url)) && opt && typeof opt.body === 'string') {
        var b = JSON.parse(opt.body);
        if (b && b.text) { b.text = '[Отвечай только на вьетнамском языке, просто и по-доброму, для ребёнка] ' + b.text; opt = Object.assign({}, opt, { body: JSON.stringify(b) }); }
      }
    } catch (e) { /* ignore */ }
    return f0.call(this, url, opt);
  };
})();
