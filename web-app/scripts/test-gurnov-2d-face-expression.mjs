import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const runtimeSource = readFileSync('assets/champions/gurnov-2d-face-expression.js', 'utf8');
const previewSource = readFileSync('gurnov-2d-face-layered-preview.html', 'utf8');
const layeredSvg = readFileSync('assets/champions/gurnov-puppet-head-layered-v1.19.0.svg', 'utf8');

function makeClock() {
  let now = 0;
  let nextId = 1;
  const frames = new Map();
  return {
    now: () => now,
    requestAnimationFrame(callback) { const id = nextId++; frames.set(id, callback); return id; },
    cancelAnimationFrame(id) { frames.delete(id); },
    advance(ms) { now += ms; const pending = [...frames.values()]; frames.clear(); for (const callback of pending) callback(now); },
    get pending() { return frames.size; }
  };
}

function makeSvgDocument(ids = ['hair','brows','eyes','moustache','mouth','beard']) {
  const nodes = new Map(ids.map(id => [id, { id, attributes: {}, setAttribute(name, value) { this.attributes[name] = value; }, getAttribute(name) { return this.attributes[name] ?? null; } }]));
  return { getElementById(id) { return nodes.get(id) ?? null; }, nodes };
}

function loadRuntime(clock) {
  const sandbox = {
    window: {},
    performance: { now: clock.now },
    requestAnimationFrame: clock.requestAnimationFrame,
    cancelAnimationFrame: clock.cancelAnimationFrame
  };
  runInNewContext(runtimeSource, sandbox, { filename: 'gurnov-2d-face-expression.js' });
  return sandbox.window.GurnovFaceExpression;
}

test('controller attaches only when all six animated SVG sub-layers exist', () => {
  const clock = makeClock();
  const api = loadRuntime(clock);
  const doc = makeSvgDocument();
  const rig = api.attach(doc);
  assert.equal(rig.getState().layers, 6);
  assert.throws(() => api.attach(makeSvgDocument(['hair','brows','eyes'])), /Не найден слой лица/);
});

test('friendly and attentive expressions apply bounded transforms to separate groups', async () => {
  const clock = makeClock();
  const doc = makeSvgDocument();
  const rig = loadRuntime(clock).attach(doc);
  await rig.setExpression('friendly', 0);
  assert.match(doc.nodes.get('brows').getAttribute('transform'), /rotate\(-1\.8000 383 107\)/);
  assert.match(doc.nodes.get('mouth').getAttribute('transform'), /scale\(1 1\.1200\)/);
  await rig.setExpression('attentive', 0);
  assert.match(doc.nodes.get('eyes').getAttribute('transform'), /scale\(1 0\.9300\)/);
  assert.match(doc.nodes.get('brows').getAttribute('transform'), /rotate\(2\.4000 383 107\)/);
});

test('expression transitions interpolate smoothly and resolve when complete', async () => {
  const clock = makeClock();
  const doc = makeSvgDocument();
  const rig = loadRuntime(clock).attach(doc);
  const transition = rig.setExpression('friendly', 100);
  clock.advance(50);
  assert.ok(Math.abs(rig.getState().brow + 0.9) < 0.0001);
  clock.advance(50);
  assert.equal(await transition, true);
  assert.equal(rig.getState().brow, -1.8);
});

test('blink closes and reopens the eye layer without changing other expression state', async () => {
  const clock = makeClock();
  const doc = makeSvgDocument();
  const rig = loadRuntime(clock).attach(doc);
  await rig.setExpression('friendly', 0);
  const blink = rig.blink(0);
  await blink;
  assert.equal(rig.getState().eyes, 1);
  assert.equal(rig.getState().brow, -1.8);
  assert.match(doc.nodes.get('eyes').getAttribute('transform'), /scale\(1 1\.0000\)/);
});

test('unknown expressions, invalid values and interrupted animations fail safely', async () => {
  const clock = makeClock();
  const doc = makeSvgDocument();
  const rig = loadRuntime(clock).attach(doc);
  await assert.rejects(rig.setExpression('unknown', 0), /Неизвестное выражение/);
  await assert.rejects(rig.setExpression('friendly', 0).then(() => rig.setExpression('neutral', 0)), error => false);
  const interrupted = rig.setExpression('friendly', 100);
  clock.advance(30);
  await rig.setExpression('attentive', 0);
  assert.equal(await interrupted, false);
  assert.equal(clock.pending, 0);
});

test('preview loads the layered SVG and does not use a video or 3D runtime', () => {
  assert.match(previewSource, /gurnov-puppet-head-layered-v1\.19\.0\.svg/);
  assert.match(previewSource, /GurnovFaceExpression\.attach/);
  assert.match(previewSource, /data-expression="friendly"/);
  assert.doesNotMatch(previewSource, /<video\b|\.mp4\b|three\.js|WebGL/i);
  assert.match(layeredSvg, /id="hair"/);
  assert.match(layeredSvg, /id="eyes"/);
});
