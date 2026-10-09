(function () {
  'use strict';
  if (typeof window === 'undefined') return;

  var Cap = window.Capacitor;
  var plugin = null;
  try {
    if (Cap && Cap.registerPlugin) plugin = Cap.registerPlugin('PicoSupertonicTTS');
  } catch (e) {
    plugin = null;
  }

  var IDS = ['F1', 'F2', 'F3', 'F4', 'F5'];
  var synthetic = IDS.map(function (id) {
    return {
      id: 'supertonic:' + id,
      name: 'Supertonic 3 · ' + id,
      lang: 'ru-RU',
      local: true,
      female: true,
      male: false,
      supertonic: true,
      index: -1
    };
  });

  function isSuper(v) {
    return !!v && typeof v.id === 'string' && v.id.indexOf('supertonic:') === 0;
  }

  function voiceFromConfig(c) {
    var id = c && c.voice ? String(c.voice) : '';
    return id.indexOf('supertonic:') === 0 ? id.slice('supertonic:'.length) : 'F1';
  }

  function isSupertonicConfig(c) {
    return !!(c && c.voice && String(c.voice).indexOf('supertonic:') === 0);
  }

  function wrap() {
    var pv = window.PikoVoice;
    var tts = window.PikoBundledTTS;
    if (!pv || !tts || pv.__supertonic3) return false;

    var originalVoices = pv.voices ? pv.voices.bind(pv) : function () { return Promise.resolve([]); };
    var originalSet = pv.set ? pv.set.bind(pv) : null;
    var originalGet = pv.get ? pv.get.bind(pv) : function () { return { mode: 'auto', voice: '', rate: 1, pitch: 1 }; };
    var originalLabel = pv.label ? pv.label.bind(pv) : function () { return 'Голос'; };
    var originalTest = pv.test ? pv.test.bind(pv) : null;
    var originalVoiceSpeak = pv.speak ? pv.speak.bind(pv) : null;
    var originalSpeak = tts.speak ? tts.speak.bind(tts) : function () { return Promise.resolve(); };
    var originalStop = tts.stop ? tts.stop.bind(tts) : function () { return Promise.resolve(); };

    pv.voices = function () {
      return originalVoices().then(function (list) {
        var rest = Array.isArray(list) ? list.filter(function (v) {
          return !isSuper(v);
        }) : [];
        return synthetic.concat(rest);
      });
    };

    pv.label = function (c) {
      if (c && c.voice && String(c.voice).indexOf('supertonic:') === 0) {
        return 'Supertonic 3 · ' + voiceFromConfig(c) + ' (русский, офлайн)';
      }
      return originalLabel(c);
    };

    pv.set = function (c) {
      if (originalSet) originalSet(c);
      try {
        window.ruVoice = { name: pv.label(c) };
      } catch (e) {}
    };

    pv.test = function (c) {
      if (plugin && plugin.speak) {
        if (c && c.mode === 'system' && c.voice && !isSupertonicConfig(c) && originalVoiceSpeak) {
          return originalVoiceSpeak('Привет! Я Пико. Давай сделаем зарядку вместе!');
        }
        return plugin.speak({
          text: 'Привет! Я Пико. Давай сделаем зарядку вместе!',
          lang: 'ru',
          voice: voiceFromConfig(c),
          rate: c && c.rate || 1.05
        });
      }
      return originalTest ? originalTest(c) : Promise.resolve();
    };

    tts.speak = function (text) {
      var c = originalGet();
      if (plugin && plugin.speak) {
        if (c && c.mode === 'system' && c.voice && !isSupertonicConfig(c) && originalVoiceSpeak) {
          return originalVoiceSpeak(String(text || '')).catch(function () {
            return originalSpeak(text);
          });
        }
        return plugin.speak({
          text: String(text || ''),
          lang: 'ru',
          voice: voiceFromConfig(c),
          rate: c && c.rate || 1.05
        }).catch(function () {
          return originalSpeak(text);
        });
      }
      return originalSpeak(text);
    };

    tts.stop = function () {
      try {
        if (plugin && plugin.stop) plugin.stop();
      } catch (e) {}
      return originalStop();
    };

    tts.__supertonic3 = true;
    pv.__supertonic3 = true;
    pv.supertonicVoices = synthetic;
    pv.supertonicReady = function () {
      return plugin && plugin.getVoices
        ? plugin.getVoices()
        : Promise.resolve({ voices: IDS, language: 'ru' });
    };

    window.PicoSupertonic = {
      voices: synthetic,
      plugin: plugin,
      hasNative: !!plugin
    };
    return true;
  }

  function boot() {
    if (wrap()) return;
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      if (wrap() || tries > 80) clearInterval(timer);
    }, 100);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
