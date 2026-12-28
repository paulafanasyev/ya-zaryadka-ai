// Голос Пико: женский русский голос. Грузится после assets/tts/piko-tts.js и до app.js.
// app.js говорит через window.PikoBundledTTS — здесь он подменяется обёрткой, которая выбирает голос:
//  • «Ирина» — встроенный офлайн-голос Piper ru_RU-irina-medium (лучший открытый русский женский голос по замерам alphacephei, работает без интернета);
//  • голос телефона (Синтезатор речи Google и др.) — только если родитель выберет его сам.
//    По умолчанию Пико всегда говорит встроенной Ириной (старый режим «auto» тоже ведёт к Ирине).
// Если выбранный голос не сработал, Пико говорит встроенной Ириной.
(function () {
  'use strict';
  if (typeof window === 'undefined') return;
  var KEY = 'yz_voice_v1', orig = window.PikoBundledTTS || null;
  var Cap = window.Capacitor, native = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
  var plugin = null;
  try { plugin = native ? ((Cap.Plugins && Cap.Plugins.TextToSpeech) || (Cap.registerPlugin && Cap.registerPlugin('TextToSpeech'))) : null; } catch (e) { plugin = null; }
  // Пол голоса движки не сообщают: узнаём только по явным признакам в имени («female», женские имена). Остальные — «пол не указан».
  var FEMALE = /female|женск|irina|ирин|milena|милен|alena|алён|алена|elena|елена|anna\b|анна|tatyana|татьян|svetlana|светлан|daria|дарья|katya|катя|ekaterina|екатерин|xenia|ксени/i;
  var MALE = /(^|[^e])male|мужск|dmitr|дмитр|pavel|павел|yuri|юри|maxim|максим|denis|денис|ruslan|руслан/i;
  function settle(p, ms) { return Promise.race([Promise.resolve(p), new Promise(function (_, rej) { setTimeout(function () { rej(new Error('tts timeout')); }, ms); })]); }
  function cfg() { var fallback = orig ? 'irina' : 'auto', c; try { c = Object.assign({ mode: fallback, voice: '', rate: 1, pitch: 1 }, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { c = { mode: fallback, voice: '', rate: 1, pitch: 1 }; } if (['irina', 'system', 'auto'].indexOf(c.mode) < 0) c.mode = fallback; if (!orig && c.mode === 'irina') c.mode = 'auto'; return c; }
  function setCfg(c) { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) { /* нет места */ } window.ruVoice = { name: label(c) }; }
  function isRu(v) { return /^ru/i.test(v.lang || '') || /russian|рус/i.test(v.name || ''); }
  // Встроенный движок тоже может зависнуть: ограничиваем ожидание, чтобы подсказки Пико не останавливались.
  function bundledSpeak(text) { return settle(orig.speak(text), 15000 + String(text).length * 120); }
  function bundledReady() { return orig && orig.ready ? settle(orig.ready(), 15000).catch(function () { return null; }) : null; }
  var warned = false;
  function lost() { if (warned) return; warned = true; try { if (window.PicoToast) window.PicoToast(orig ? 'Выбранный голос недоступен. Пико переключился на встроенную Ирину.' : 'Выбранный голос недоступен. Проверьте синтез речи в настройках телефона.'); } catch (e) { /* ignore */ } }
  var cache = null;
  /** Все русские голоса устройства: [{ id, name, female, local, index }]. */
  function voices() {
    if (cache) return Promise.resolve(cache);
    var p;
    if (plugin && plugin.getSupportedVoices) p = plugin.getSupportedVoices().then(function (r) { return (r && r.voices || []).map(function (v, i) { return { id: v.voiceURI || v.name, name: v.name, lang: v.lang, local: v.localService !== false, index: i }; }); });
    else if ('speechSynthesis' in window) p = new Promise(function (res) {
      var got = speechSynthesis.getVoices(); if (got.length) return res(got);
      var t = setTimeout(function () { res(speechSynthesis.getVoices()); }, 1200);
      speechSynthesis.onvoiceschanged = function () { clearTimeout(t); res(speechSynthesis.getVoices()); };
    }).then(function (list) { return list.map(function (v, i) { return { id: v.voiceURI || v.name, name: v.name, lang: v.lang, local: v.localService !== false, index: i, raw: v }; }); });
    else p = Promise.resolve([]);
    return p.catch(function () { return []; }).then(function (list) {
      cache = list.filter(isRu).map(function (v) { var n = v.name + ' ' + v.id; v.female = FEMALE.test(n) && !MALE.test(n); v.male = !v.female && MALE.test(n); return v; });
      cache.sort(function (a, b) { return (b.female - a.female) || (b.local - a.local); });
      return cache;
    });
  }
  var autoPick = null; // женский русский голос телефона, найденный автоматически
  function label(c) { if (c.mode === 'system' && c.voice) return 'Голос телефона: ' + c.voice; if (c.mode === 'auto') return 'Авто: ' + (autoPick ? autoPick.name : 'русский голос телефона'); return orig ? 'Ирина (Piper, встроенный нейросетевой голос)' : 'Нейросетевой голос не загружен'; }
  function sysSpeak(text, c) {
    return voices().then(function (list) {
      var v = list.find(function (x) { return x.id === c.voice || x.name === c.voice; });
      if (!v) throw new Error('voice not found');
      var limit = 8000 + String(text).length * 120; // зависший движок не должен останавливать подсказки Пико
      if (plugin) return settle(plugin.speak({ text: text, lang: 'ru-RU', rate: c.rate || 1, pitch: c.pitch || 1, volume: 1, voice: v.index, category: 'playback' }), limit);
      return settle(new Promise(function (res, rej) {
        var u = new SpeechSynthesisUtterance(text); u.lang = 'ru-RU'; u.voice = v.raw; u.rate = c.rate || 1; u.pitch = c.pitch || 1;
        u.onend = res; u.onerror = function (e) { rej(new Error(e.error || 'tts')); };
        speechSynthesis.cancel(); speechSynthesis.speak(u);
      }), limit);
    });
  }
  function autoSpeak(text) {
    return voices().then(function (list) {
      var v = list.find(function (x) { return x.female && x.local; }) || list.find(function (x) { return x.local; }) || list.find(function (x) { return x.female; }) || list[0];
      if (!v) throw new Error('No Russian speech voice is installed');
      autoPick = v;
      return sysSpeak(text, { mode: 'system', voice: v.id, rate: cfg().rate, pitch: cfg().pitch });
    });
  }
  var api = {
    voiceId: orig ? orig.voiceId : 'system', isBundled: !!orig,
    available: function () { var c = cfg(); return !!orig || (c.mode === 'system' && !!c.voice) || (c.mode === 'auto' && (!!plugin || 'speechSynthesis' in window)); },
    ready: function () { return Promise.all([bundledReady(), voices()]); },
    speak: function (text) {
      var c = cfg();
      if (c.mode === 'system' && c.voice) return sysSpeak(text, c).catch(function () { lost(); if (orig) return bundledSpeak(text); return autoSpeak(text); });
      if (c.mode === 'auto') return autoSpeak(text).catch(function (e) { if (orig) return bundledSpeak(text); throw e; });
      if (orig) return bundledSpeak(text);
      if (!warned) {
        warned = true;
        try { if (window.PicoToast) window.PicoToast('Голосовой модуль Пико не загружен. Обновите приложение; пока доступны текстовые подсказки.'); } catch (e) { /* ignore */ }
      }
      return Promise.reject(new Error('Bundled neural voice is unavailable'));
    },
    stop: function () {
      try { if (plugin && plugin.stop) plugin.stop(); } catch (e) { /* ignore */ }
      try { if (!native && 'speechSynthesis' in window) speechSynthesis.cancel(); } catch (e) { /* ignore */ }
      return orig && orig.stop ? orig.stop() : Promise.resolve();
    }
  };
  // Встроенный голос есть или есть голос телефона: подменяем. Иначе оставляем приложение как есть.
  if (orig || plugin || 'speechSynthesis' in window) window.PikoBundledTTS = api;
  voices().then(function (list) { autoPick = list.find(function (v) { return v.female && v.local; }) || list.find(function (v) { return v.female; }) || null; window.ruVoice = { name: label(cfg()) }; });
  window.ruVoice = { name: label(cfg()) }; // app.js показывает window.ruVoice.name в профиле (раньше переменная не была объявлена)
  window.PikoVoice = { auto: function () { return autoPick; }, voices: voices, get: cfg, set: setCfg, label: label, test: function (c) { var text = 'Привет! Я Пико. Давай сделаем зарядку вместе!'; if (c && c.mode === 'system') return sysSpeak(text, c); if (c && c.mode === 'auto') return autoSpeak(text); return orig ? bundledSpeak(text) : autoSpeak(text); }, autoNote: 'Авто выбирает только голос с явным женским именем; если такого нет, используется Ирина', hasBundled: !!orig };
})();
