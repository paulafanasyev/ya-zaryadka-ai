import { TextToSpeech } from '@capacitor-community/text-to-speech';

(function () {
  'use strict';

  function isNativePlatform() {
    try {
      var cap = window.Capacitor;
      if (!cap) return false;
      if (typeof cap.isNativePlatform === 'function') return cap.isNativePlatform();
      if (typeof cap.getPlatform === 'function') {
        var platform = cap.getPlatform();
        return platform === 'android' || platform === 'ios';
      }
    } catch (e) {
      return false;
    }
    return false;
  }

  window.PikoNativeTTS = {
    isNativePlatform: isNativePlatform,
    async speak(text) {
      if (!isNativePlatform()) throw new Error('Нативный голос доступен только в приложении.');
      var value = String(text || '').trim();
      if (!value) return;
      await TextToSpeech.speak({
        text: value,
        lang: 'ru-RU',
        rate: 0.95,
        pitch: 1.0,
        volume: 1.0,
        category: 'ambient'
      });
    },
    async stop() {
      if (!isNativePlatform()) return;
      await TextToSpeech.stop();
    }
  };
})();
