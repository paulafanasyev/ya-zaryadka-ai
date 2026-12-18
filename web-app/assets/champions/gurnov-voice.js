/* Gurnov voice: standard Russian system TTS, never voice cloning. */
(() => {
  'use strict';
  const MALE = /(^|[^a-z])male([^a-z]|$)|мужск|dmitr|дмитр|pavel|павел|yuri|юри|maxim|максим|denis|денис|ruslan|руслан|alexander|александр|sergey|сергей/i;
  const FEMALE = /female|женск|irina|ирин|milena|милен|alena|алён|алена|elena|елена|anna|анна|tatyana|татьян|svetlana|светлан|daria|дарья|katya|катя|ekaterina|екатерин/i;
  let utterance = null, mouthTimer = 0, boundaryCloseTimer = 0, active = false, resolveCurrent = null;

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
        if (synth && typeof synth.removeEventListener === 'function') synth.removeEventListener('voiceschanged', check);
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
      if (synth && typeof synth.addEventListener === 'function') synth.addEventListener('voiceschanged', check);
      check();
      if (!settled) timer = setTimeout(() => finish(chooseVoice()), Math.max(0, timeoutMs));
    });
  }
  function setMouth(frame) {
    const svg = document.querySelector('#rigMount svg');
    if (svg) svg.dataset.mouthFrame = frame;
  }
  function clearMouthMotion() {
    if (mouthTimer) clearInterval(mouthTimer);
    if (boundaryCloseTimer) clearTimeout(boundaryCloseTimer);
    mouthTimer = 0;
    boundaryCloseTimer = 0;
  }
  function frameForBoundary(text, charIndex) {
    const start = Math.max(0, Math.min(String(text).length, Number(charIndex) || 0));
    const sample = String(text).slice(start, Math.min(String(text).length, start + 12)).toLowerCase();
    const vowel = sample.match(/[аеёиоуыэюя]/);
    if (!vowel) return 'closed';
    return /[еиэюя]/.test(vowel[0]) ? 'wide' : 'open';
  }
  function stop() {
    active = false;
    clearMouthMotion();
    const pending = resolveCurrent;
    resolveCurrent = null;
    utterance = null;
    setMouth('closed');
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    if (pending) pending({ cancelled: true });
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
        let settled = false, boundarySeen = false;
        utterance = speech;
        const info = { name: selected.voice.name, voice: selected.voice.name, explicitMale: selected.explicitMale };
        const finish = (error, result) => {
          if (settled) return;
          settled = true;
          active = false;
          clearMouthMotion();
          if (utterance === speech) utterance = null;
          if (resolveCurrent === cancelCurrent) resolveCurrent = null;
          setMouth('closed');
          if (typeof options.onEnd === 'function') options.onEnd();
          if (error) reject(error);
          else resolve(result || info);
        };
        const cancelCurrent = result => finish(null, result || { ...info, cancelled: true });
        resolveCurrent = cancelCurrent;

        speech.lang = 'ru-RU';
        speech.voice = selected.voice;
        speech.rate = Number.isFinite(options.rate) ? options.rate : 0.96;
        speech.pitch = selected.explicitMale ? 1 : 0.88;
        speech.volume = 1;
        speech.onstart = () => {
          active = true;
          setMouth('closed');
          // Fallback only until a speech-boundary event is received.
          const fallbackFrames = ['open', 'wide', 'open', 'closed'];
          let fallbackFrame = 0;
          mouthTimer = setInterval(() => {
            if (!active || boundarySeen) return;
            setMouth(fallbackFrames[fallbackFrame % fallbackFrames.length]);
            fallbackFrame += 1;
          }, 160);
          if (typeof options.onVoice === 'function') options.onVoice(info);
          if (typeof options.onStart === 'function') options.onStart(info);
        };
        speech.onboundary = event => {
          if (!active || !Number.isFinite(Number(event.charIndex))) return;
          boundarySeen = true;
          if (mouthTimer) clearInterval(mouthTimer);
          mouthTimer = 0;
          if (boundaryCloseTimer) clearTimeout(boundaryCloseTimer);
          setMouth(frameForBoundary(value, event.charIndex));
          boundaryCloseTimer = setTimeout(() => {
            boundaryCloseTimer = 0;
            if (active) setMouth('closed');
          }, 170);
        };
        speech.onend = () => finish(null, info);
        speech.onerror = event => {
          if (event && (event.error === 'canceled' || event.error === 'interrupted')) {
            finish(null, { ...info, cancelled: true });
          } else {
            finish(new Error((event && event.error) || 'Ошибка системного синтеза речи'));
          }
        };
        try {
          window.speechSynthesis.speak(speech);
        } catch (error) {
          finish(error instanceof Error ? error : new Error(String(error)));
        }
      });
    };

    const selected = chooseVoice();
    return selected.voice
      ? begin(selected)
      : waitForVoice(Number.isFinite(options.voiceWaitMs) ? options.voiceWaitMs : 1500).then(begin);
  }
  window.GurnovVoice = { speak, stop, chooseVoice, isSpeaking: () => active };
})();
