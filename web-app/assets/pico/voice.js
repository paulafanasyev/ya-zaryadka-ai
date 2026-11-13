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
  function cfg() { var c; try { c = Object.assign({ mode: 'irina', voice: '', rate: 1, pitch: 1 }, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { c = { mode: 'irina', voice: '', rate: 1, pitch: 1 }; } if (c.mode !== 'system') c.mode = 'irina'; return c; }
  function setCfg(c) { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) { /* нет места */ } window.ruVoice = { name: label(c) }; }
  function isRu(v) { return /^ru/i.test(v.lang || '') || /russian|рус/i.test(v.name || ''); }
  // Встроенный движок тоже может зависнуть: ограничиваем ожидание, чтобы подсказки Пико не останавливались.
  function bundledSpeak(text) { return settle(orig.speak(text), 15000 + String(text).length * 120); }
  function bundledReady() { return orig && orig.ready ? settle(orig.ready(), 15000).catch(function () { return null; }) : null; }
  var warned = false;
  function lost() { if (warned) return; warned = true; try { if (window.PicoToast) window.PicoToast('Выбранный голос больше недоступен. Пико использует Ирину'); } catch (e) { /* ignore */ } }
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
  function label(c) { if (c.mode === 'system' && c.voice) return 'Голос телефона: ' + c.voice; if (c.mode === 'auto' && autoPick) return 'Авто: ' + autoPick.name; return orig ? 'Ирина (встроенный женский голос)' : 'Русский голос телефона'; }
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
  var api = {
    voiceId: orig ? orig.voiceId : 'system', isBundled: true,
    ready: function () { return Promise.all([bundledReady(), voices()]); },
    speak: function (text) {
      var c = cfg();
      if (c.mode === 'system' && c.voice) return sysSpeak(text, c).catch(function () { lost(); if (orig) return bundledSpeak(text); return Promise.resolve(); });
      if (c.mode === 'auto' && autoPick) return sysSpeak(text, Object.assign({}, c, { voice: autoPick.id })).catch(function () { autoPick = null; if (orig) return bundledSpeak(text); return Promise.resolve(); });
      if (orig) return bundledSpeak(text);
      // Ирины нет (сборка для iPhone/веба): говорим русским голосом телефона, женский и офлайн в приоритете.
      return voices().then(function (l) { var v = l.find(function (x) { return x.female && x.local; }) || l.find(function (x) { return x.local; }) || l[0]; return v ? sysSpeak(text, Object.assign({}, c, { voice: v.id })).catch(function () { return null; }) : null; });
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
  // Dedicated male Russian coach voice. No silent female fallback.
  var gurnyVoiceWarned = false;
  var gurnyVoice = {
    available: function () { return voices().then(function (list) { return list.some(function (v) { return v.male; }); }); },
    ready: function () { return voices(); },
    status: function () {
      return voices().then(function (list) {
        var v = list.find(function (x) { return x.male && x.local; }) || list.find(function (x) { return x.male; });
        return { available: !!v, voice: v ? v.name : null, local: !!(v && v.local) };
      });
    },
    speak: function (text) {
      return voices().then(function (list) {
        var v = list.find(function (x) { return x.male && x.local; }) || list.find(function (x) { return x.male; });
        if (!v) {
          if (!gurnyVoiceWarned) {
            gurnyVoiceWarned = true;
            try { if (window.PicoToast) window.PicoToast('Не найден русский мужской голос. Проверьте голоса в настройках Android. Женский голос вместо Гурного не включается.'); } catch (e) {}
          }
          return false;
        }
        if (plugin) return settle(plugin.speak({ text: text, lang: 'ru-RU', rate: 0.94, pitch: 0.88, volume: 1, voice: v.index, category: 'playback' }), 18000 + String(text).length * 120).then(function () { return true; });
        if ('speechSynthesis' in window && v.raw) return settle(new Promise(function (resolve, reject) {
          var u = new SpeechSynthesisUtterance(text); u.lang = 'ru-RU'; u.voice = v.raw; u.rate = 0.94; u.pitch = 0.88; u.volume = 1;
          u.onend = function () { resolve(true); }; u.onerror = function () { reject(new Error('male voice playback failed')); };
          speechSynthesis.speak(u);
        }), 18000 + String(text).length * 120);
        return false;
      });
    },
    stop: function () { try { if (plugin && plugin.stop) plugin.stop(); } catch (e) {} try { if (!native && 'speechSynthesis' in window) speechSynthesis.cancel(); } catch (e) {} }
  };
  window.GurnyVoice = gurnyVoice;
  window.PikoVoice = { auto: function () { return autoPick; }, voices: voices, get: cfg, set: setCfg, label: label, test: function (c) { var text = 'Привет! Я Пико. Давай сделаем зарядку вместе!'; return c && c.mode === 'system' ? sysSpeak(text, c) : orig ? bundledSpeak(text) : api.speak(text); }, autoNote: 'Авто выбирает только голос с явным женским именем; если такого нет, используется Ирина', hasBundled: !!orig };
})();
