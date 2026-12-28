'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function loadVoice(voices) {
  const spoken = [];
  const toasts = [];
  const synth = {
    getVoices: () => voices,
    cancel: () => {},
    speak: (utterance) => { spoken.push(utterance); setTimeout(() => utterance.onend && utterance.onend(), 0); }
  };
  class Utterance {
    constructor(text) { this.text = text; this.lang = ''; this.rate = 1; this.pitch = 1; this.volume = 1; }
  }
  const store = new Map();
  const localStorage = { getItem: (k) => store.get(k) || null, setItem: (k, v) => store.set(k, v) };
  const window = { speechSynthesis: synth, PicoToast: (m) => toasts.push(m) };
  const context = { window, speechSynthesis: synth, SpeechSynthesisUtterance: Utterance, localStorage, setTimeout, clearTimeout, Promise, console };
  vm.runInNewContext(fs.readFileSync(require.resolve('../assets/pico/voice.js'), 'utf8'), context);
  return { window, spoken, toasts, store };
}

test('web build without bundled Piper automatically speaks with a Russian local voice', async () => {
  const env = loadVoice([
    { name: 'English voice', voiceURI: 'en', lang: 'en-US', localService: true },
    { name: 'Russian Male', voiceURI: 'ru-male', lang: 'ru-RU', localService: true },
    { name: 'Russian Female', voiceURI: 'ru-female', lang: 'ru-RU', localService: true }
  ]);
  await env.window.PikoVoice.voices();
  assert.equal(env.window.PikoVoice.get().mode, 'auto');
  assert.equal(env.window.PikoBundledTTS.available(), true);
  await env.window.PikoBundledTTS.speak('Привет, я Пико');
  assert.equal(env.spoken.length, 1);
  assert.equal(env.spoken[0].voice.voiceURI, 'ru-female');
});

test('saved Irina preference migrates to automatic system voice when Piper is absent', async () => {
  const env = loadVoice([{ name: 'Russian Local', voiceURI: 'ru-local', lang: 'ru-RU', localService: true }]);
  env.store.set('yz_voice_v1', JSON.stringify({ mode: 'irina', voice: '', rate: 1, pitch: 1 }));
  assert.equal(env.window.PikoVoice.get().mode, 'auto');
  await env.window.PikoBundledTTS.speak('Проверка');
  assert.equal(env.spoken.length, 1);
});
