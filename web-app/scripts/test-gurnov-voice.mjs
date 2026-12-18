import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../assets/champions/gurnov-voice.js', import.meta.url), 'utf8');
function setup(voices) {
  const calls = { spoken: [], cancelled: 0, intervals: [], cleared: [] };
  const mouth = { dataset: {} };
  class Utterance {
    constructor(text) { this.text = text; }
  }
  const window = {
    speechSynthesis: {
      getVoices: () => voices,
      speak: item => calls.spoken.push(item),
      cancel: () => { calls.cancelled += 1; }
    }
  };
  const sandbox = {
    window, SpeechSynthesisUtterance: Utterance,
    document: { querySelector: () => mouth },
    setInterval: (fn, ms) => { calls.intervals.push({ fn, ms }); return calls.intervals.length; },
    clearInterval: id => calls.cleared.push(id),
    setTimeout, clearTimeout
  };
  runInNewContext(source, sandbox);
  return { api: window.GurnovVoice, calls, mouth };
}

test('selects an explicitly named Russian male voice and uses ordinary system TTS', async () => {
  const { api, calls } = setup([
    { name: 'Irina', lang: 'ru-RU' },
    { name: 'Dmitri', lang: 'ru-RU' }
  ]);
  const choice = api.chooseVoice();
  assert.equal(choice.voice.name, 'Dmitri');
  assert.equal(choice.explicitMale, true);
  let started = false, ended = false;
  const pending = api.speak('Здравствуйте! Я Гурный.', {
    onStart: info => { started = info.explicitMale; },
    onEnd: () => { ended = true; }
  });
  const utterance = calls.spoken[0];
  assert.equal(utterance.voice.name, 'Dmitri');
  assert.equal(utterance.pitch, 1);
  assert.equal(utterance.rate, 0.96);
  utterance.onstart();
  assert.equal(api.isSpeaking(), true);
  assert.equal(started, true);
  utterance.onend();
  assert.equal(ended, true);
  const result = await pending;
  assert.equal(result.voice, 'Dmitri');
  assert.equal(result.explicitMale, true);
  assert.equal(api.isSpeaking(), false);
});

test('uses speech-boundary events for mouth frames instead of a fixed cycle', async () => {
  const { api, calls, mouth } = setup([{ name: 'Dmitri', lang: 'ru-RU' }]);
  const pending = api.speak('А, И!');
  const utterance = calls.spoken[0];
  utterance.onstart();
  utterance.onboundary({ charIndex: 0, charLength: 1, name: 'word' });
  assert.equal(mouth.dataset.mouthFrame, 'open');
  utterance.onboundary({ charIndex: 3, charLength: 1, name: 'word' });
  assert.equal(mouth.dataset.mouthFrame, 'wide');
  utterance.onend();
  await pending;
  assert.equal(mouth.dataset.mouthFrame, 'closed');
});

test('a new utterance cancels and settles the previous utterance without leaving it pending', async () => {
  const { api, calls } = setup([{ name: 'Dmitri', lang: 'ru-RU' }]);
  const first = api.speak('Первое приветствие');
  const firstUtterance = calls.spoken[0];
  const second = api.speak('Второе приветствие');
  const cancelled = await first;
  assert.equal(cancelled.cancelled, true);
  assert.equal(calls.cancelled, 2);
  calls.spoken[1].onstart();
  calls.spoken[1].onend();
  const result = await second;
  assert.equal(result.voice, 'Dmitri');
  assert.equal(firstUtterance.text, 'Первое приветствие');
});

test('uses a non-female Russian system voice with lower pitch if gender is not named', async () => {
  const { api, calls } = setup([
    { name: 'Russian Voice 2', lang: 'ru-RU' },
    { name: 'Irina', lang: 'ru-RU' }
  ]);
  const pending = api.speak('Привет!');
  assert.equal(calls.spoken[0].voice.name, 'Russian Voice 2');
  assert.equal(calls.spoken[0].pitch, 0.88);
  calls.spoken[0].onend();
  const result = await pending;
  assert.equal(result.explicitMale, false);
});

test('fails clearly when no Russian voice or speech synthesis is available', async () => {
  const { api } = setup([{ name: 'English Voice', lang: 'en-US' }]);
  await assert.rejects(api.speak('Привет', { voiceWaitMs: 0 }), /Русский голос не найден/);
});

test('main champion workout loads the voice module and connects speech to the live face rig', () => {
  const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  assert.ok(index.indexOf('assets/champions/gurnov-voice.js') < index.indexOf('app.js'));
  assert.match(app, /S\.championRoutine && window\.GurnovVoice/);
  assert.match(app, /YZChampionAvatar\.startSpeaking\('championCoachAvatar'\)/);
  assert.match(app, /YZChampionAvatar\.stopSpeaking\('championCoachAvatar'/);
});
