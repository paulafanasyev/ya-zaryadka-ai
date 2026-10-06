// Голос Пико во вьетнамской версии: системный вьетнамский голос телефона (vi-VN).
// На Android через плагин TextToSpeech (Синтезатор речи Google и др.), в браузере через speechSynthesis.
// app.js говорит через window.PikoBundledTTS: здесь он подменяется. Русский текст переводится словарём перед озвучкой.
(function () {
  'use strict';
  if (typeof window === 'undefined') return;
  var KEY = 'yz_voice_vi_v1';
  var Cap = window.Capacitor, native = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
  var plugin = null;
  try { plugin = native ? ((Cap.Plugins && Cap.Plugins.TextToSpeech) || (Cap.registerPlugin && Cap.registerPlugin('TextToSpeech'))) : null; } catch (e) { plugin = null; }
  function tr(s) { return window.YZVI ? window.YZVI.t(s) : s; }
  function settle(p, ms) { return Promise.race([Promise.resolve(p), new Promise(function (_, rej) { setTimeout(function () { rej(new Error('tts timeout')); }, ms); })]); }
  function cfg() { var c; try { c = Object.assign({ mode: 'system', voice: '', rate: 1, pitch: 1.1 }, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { c = { mode: 'system', voice: '', rate: 1, pitch: 1.1 }; } c.mode = 'system'; return c; }
  function setCfg(c) { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) { /* ignore */ } window.ruVoice = { name: label(c) }; }
  function isVi(v) { return /^vi/i.test(v.lang || '') || /vietnam|việt/i.test(v.name || ''); }
  var cache = null;
  function voices() {
    if (cache) return Promise.resolve(cache);
    var p;
    if (plugin && plugin.getSupportedVoices) p = plugin.getSupportedVoices().then(function (r) { return (r && r.voices || []).map(function (v, i) { return { id: v.voiceURI || v.name, name: v.name, lang: v.lang, local: v.localService !== false, index: i }; }); });
    else if ('speechSynthesis' in window) p = new Promise(function (res) {
      var got = speechSynthesis.getVoices(); if (got.length) return res(got);
      var tm = setTimeout(function () { res(speechSynthesis.getVoices()); }, 1200);
      speechSynthesis.onvoiceschanged = function () { clearTimeout(tm); res(speechSynthesis.getVoices()); };
    }).then(function (list) { return list.map(function (v, i) { return { id: v.voiceURI || v.name, name: v.name, lang: v.lang, local: v.localService !== false, index: i, raw: v }; }); });
    else p = Promise.resolve([]);
    return p.catch(function () { return []; }).then(function (list) { cache = list.filter(isVi); cache.forEach(function (v) { v.female = /female|nữ|an\b|linh|mai|lan/i.test(v.name + ' ' + v.id); }); cache.sort(function (a, b) { return (b.local - a.local) || (b.female - a.female); }); return cache; });
  }
  function label(c) { return c.voice ? 'Giọng điện thoại: ' + c.voice : 'Giọng tiếng Việt của điện thoại'; }
  var warned = false;
  function noVoice() {
    if (warned) return; warned = true;
    try { if (window.PicoToast) window.PicoToast('Chưa có giọng tiếng Việt trên điện thoại. Hãy cài trong Cài đặt → Chuyển văn bản thành giọng nói.'); } catch (e) { /* ignore */ }
    try { if (plugin && plugin.openInstall) plugin.openInstall(); } catch (e) { /* ignore */ }
  }
  function speak(text) {
    text = tr(text); if (!text) return Promise.resolve();
    var c = cfg(), limit = 8000 + String(text).length * 120;
    return voices().then(function (list) {
      var v = list.find(function (x) { return x.id === c.voice || x.name === c.voice; }) || list[0] || null;
      if (plugin) {
        var o = { text: text, lang: 'vi-VN', rate: c.rate || 1, pitch: c.pitch || 1.1, volume: 1, category: 'playback' };
        if (v && v.index != null) o.voice = v.index;
        return settle(plugin.speak(o), limit).catch(function (e) { if (!list.length) noVoice(); throw e; });
      }
      if (!('speechSynthesis' in window)) return;
      return settle(new Promise(function (res, rej) {
        var u = new SpeechSynthesisUtterance(text); u.lang = 'vi-VN'; if (v && v.raw) u.voice = v.raw; u.rate = c.rate || 1; u.pitch = c.pitch || 1.1;
        u.onend = res; u.onerror = function (e) { rej(new Error(e.error || 'tts')); };
        speechSynthesis.cancel(); speechSynthesis.speak(u);
      }), limit);
    }).then(function () { return voices(); }).then(function (list) { if (!list.length) noVoice(); });
  }
  var api = {
    voiceId: 'vi-VN-system', isBundled: true,
    ready: function () { return voices(); },
    speak: speak,
    stop: function () {
      try { if (plugin && plugin.stop) plugin.stop(); } catch (e) { /* ignore */ }
      try { if ('speechSynthesis' in window) speechSynthesis.cancel(); } catch (e) { /* ignore */ }
      return Promise.resolve();
    }
  };
  window.PikoBundledTTS = api;
  window.ruVoice = { name: label(cfg()) };
  window.PikoVoice = { auto: function () { return null; }, voices: voices, get: cfg, set: setCfg, label: label, test: function () { return speak('Xin chào! Mình là Piko. Cùng tập thể dục nhé!'); }, autoNote: 'Piko dùng giọng tiếng Việt có sẵn trên điện thoại.' };
})();
