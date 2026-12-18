/* Gurnov voice: standard Russian male system TTS, never voice cloning. */
(() => {
  'use strict';
  const MALE = /(^|[^a-z])male([^a-z]|$)|мужск|dmitr|дмитр|pavel|павел|yuri|юри|maxim|максим|denis|денис|ruslan|руслан|alexander|александр|sergey|сергей/i;
  const FEMALE = /female|женск|irina|ирин|milena|милен|alena|алён|алена|elena|елена|anna|анна|tatyana|татьян|svetlana|светлан|daria|дарья|katya|катя|ekaterina|екатерин/i;
  let utterance = null, mouthTimer = 0, active = false;
  function russianVoices() {
    if (!('speechSynthesis' in window)) return [];
    return window.speechSynthesis.getVoices().filter(v => /^ru/i.test(v.lang || '') || /russian|рус/i.test(v.name || ''));
  }
  function chooseVoice() {
    const voices = russianVoices();
    const namedMale = voices.find(v => MALE.test(v.name || '') && !FEMALE.test(v.name || ''));
    const neutralFallback = voices.find(v => !FEMALE.test(v.name || '')) || voices[0] || null;
    return { voice: namedMale || neutralFallback, explicitMale: !!namedMale, available: voices.length > 0 };
  }
  function waitForVoice(timeoutMs = 1500) {
    return new Promise(resolve => {
      const synth = window.speechSynthesis;
      let settled = false, timer = 0;
      const cleanup = () => {
        if (timer) clearTimeout(timer);
        if (synth && typeof synth.removeEventListener === 'function') {
          synth.removeEventListener('voiceschanged', check);
        }
      };
      const finish = selected => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(selected);
      };
      const check = () => {
        const selected = chooseVoice();
        if (selected.voice) finish(selected);
      };
      if (synth && typeof synth.addEventListener === 'function') {
        synth.addEventListener('voiceschanged', check);
      }
      check();
      if (!settled) timer = setTimeout(() => finish(chooseVoice()), Math.max(0, timeoutMs));
    });
  }
  function setMouth(frame) {
    const svg = document.querySelector('#rigMount svg');
    if (svg) svg.dataset.mouthFrame = frame;
  }
  function stop() {
    active = false;
    if (mouthTimer) clearInterval(mouthTimer);
    mouthTimer = 0;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    utterance = null;
    setMouth('closed');
  }
  function speak(text, options = {}) {
    if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
      return Promise.reject(new Error('Системный синтез речи недоступен'));
    }
    const value = String(text || '').trim();
    if (!value) return Promise.reject(new Error('Текст приветствия пуст'));
    stop();
    const begin = selected => {
      if (!selected.voice) throw new Error('Русский голос не найден на устройстве');
      return new Promise((resolve, reject) => {
      const speech = new SpeechSynthesisUtterance(value);
      utterance = speech;
      speech.lang = 'ru-RU';
      speech.voice = selected.voice;
      speech.rate = Number.isFinite(options.rate) ? options.rate : 0.96;
      speech.pitch = selected.explicitMale ? 1 : 0.88;
      speech.volume = 1;
      speech.onstart = () => {
        active = true;
        let frame = 0;
        setMouth('open');
        mouthTimer = setInterval(() => {
          if (!active) return;
          frame = (frame + 1) % 4;
          setMouth(['open', 'wide', 'open', 'closed'][frame]);
        }, 135);
        if (typeof options.onVoice === 'function') options.onVoice({
          name: selected.voice.name, explicitMale: selected.explicitMale
        });
        if (typeof options.onStart === 'function') options.onStart({
          name: selected.voice.name, explicitMale: selected.explicitMale
        });
      };
      speech.onend = () => {
        stop();
        if (typeof options.onEnd === 'function') options.onEnd();
        resolve({ voice: selected.voice.name, explicitMale: selected.explicitMale });
      };
      speech.onerror = event => {
        stop();
        if (typeof options.onEnd === 'function') options.onEnd();
        reject(new Error(event.error || 'Ошибка системного синтеза речи'));
      };
      window.speechSynthesis.speak(speech);
      });
    };
    const selected = chooseVoice();
    return selected.voice ? begin(selected) : waitForVoice(Number.isFinite(options.voiceWaitMs) ? options.voiceWaitMs : 1500).then(begin);
  }
  window.GurnovVoice = { speak, stop, chooseVoice, isSpeaking: () => active };
})();
