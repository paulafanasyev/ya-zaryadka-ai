import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const runtimeSource = readFileSync('assets/champions/gurnov-2d-face-expression.js', 'utf8');
const previewSource = readFileSync('gurnov-2d-face-layered-preview.html', 'utf8');
const layeredSvg = readFileSync('assets/champions/gurnov-puppet-head-layered-v1.19.0.svg', 'utf8');
const productionHead = readFileSync('assets/champions/gurnov-puppet-head.svg', 'utf8');
const productionLayeredSvg = readFileSync('assets/champions/gurnov-puppet-head-layered-v1.20.1.svg', 'utf8');
const productionPreview = readFileSync('gurnov-2d-face-layered-v1.20.1-preview.html', 'utf8');
const shapePattern = /<(path|ellipse|circle)\b[^>]*\/>/g;
const shapes = svg => [...svg.matchAll(shapePattern)].map(match => match[0]);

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

function makeSvgDocument(ids = ['hair','brows','eyes','moustache','mouth','beard'], pivots = {}) {
  const nodes = new Map(ids.map(id => [id, {
    id,
    attributes: {},
    setAttribute(name, value) { this.attributes[name] = value; },
    getAttribute(name) { return name === 'data-pivot' ? (pivots[id] ?? null) : (this.attributes[name] ?? null); }
  }]));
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
  assert.equal(rig.getState().eyes, 1.02);
  assert.equal(rig.getState().brow, -1.8);
  assert.match(doc.nodes.get('eyes').getAttribute('transform'), /scale\(1 1\.0200\)/);
});

test('speaking mouth loops smoothly, stays independent from blink, and stops cleanly', async () => {
  const clock = makeClock();
  const doc = makeSvgDocument();
  const rig = loadRuntime(clock).attach(doc);
  assert.equal(rig.startSpeaking(), true);
  assert.equal(rig.getState().isSpeaking, true);
  clock.advance(55);
  const firstMouthScale = rig.getState().mouth;
  assert.ok(firstMouthScale > 1.1 && firstMouthScale < 1.55, 'mouth should ease into the first syllable');
  await rig.blink(0);
  assert.equal(rig.getState().isSpeaking, true, 'blinking must not cancel the mouth loop');
  clock.advance(130);
  assert.notEqual(rig.getState().mouth, firstMouthScale, 'mouth should continue through the speech rhythm');
  const stopped = rig.stopSpeaking(0);
  assert.equal(await stopped, true);
  assert.equal(rig.getState().isSpeaking, false);
  assert.equal(rig.getState().mouth, 1, 'mouth should return to the neutral baseline');
  assert.equal(clock.pending, 0, 'speech and expression animation frames must be released');
});

test('setting a new expression interrupts the speech loop safely', async () => {
  const clock = makeClock();
  const rig = loadRuntime(clock).attach(makeSvgDocument());
  rig.startSpeaking();
  clock.advance(45);
  await rig.setExpression('attentive', 0);
  assert.equal(rig.getState().isSpeaking, false);
  assert.equal(rig.getState().mouth, 0.9);
  assert.equal(clock.pending, 0);
});

test('unknown expressions and interrupted animations fail safely', async () => {
  const clock = makeClock();
  const doc = makeSvgDocument();
  const rig = loadRuntime(clock).attach(doc);
  await assert.rejects(rig.setExpression('unknown', 0), /Неизвестное выражение/);
  const interrupted = rig.setExpression('friendly', 100);
  clock.advance(30);
  await rig.setExpression('attentive', 0);
  assert.equal(await interrupted, false);
  assert.equal(clock.pending, 0);
});

test('left profile animates eye, mouth, moustache and goatee around its own SVG pivots', async () => {
  const clock = makeClock();
  const pivots = { brows:'358,104', eyes:'358,114', moustache:'344,147', mouth:'348,154', goatee:'353,173' };
  const doc = makeSvgDocument(['hair','brows','eyes','moustache','mouth','goatee'], pivots);
  const rig = loadRuntime(clock).attach(doc, { view:'left_profile' });
  assert.equal(rig.getState().view, 'left_profile');
  assert.equal(rig.getState().chinLayer, 'goatee');
  await rig.setExpression('friendly', 0);
  assert.match(doc.nodes.get('brows').getAttribute('transform'), /rotate\(-1\.8000 358 104\)/);
  assert.match(doc.nodes.get('eyes').getAttribute('transform'), /translate\(358 114\) scale\(1 1\.0200\) translate\(-358 -114\)/);
  assert.match(doc.nodes.get('moustache').getAttribute('transform'), /rotate\(-0\.4500 344 147\)/);
  assert.match(doc.nodes.get('mouth').getAttribute('transform'), /translate\(348 154\) scale\(1 1\.1200\)/);
  assert.match(doc.nodes.get('goatee').getAttribute('transform'), /rotate\(-0\.2500 353 173\)/);
  await rig.blink(0);
  assert.match(doc.nodes.get('eyes').getAttribute('transform'), /scale\(1 1\.0200\)/);
});

test('right profile uses mirrored pivots and the same expression contract', async () => {
  const clock = makeClock();
  const pivots = { brows:'410,104', eyes:'410,114', moustache:'430,147', mouth:'418,158', goatee:'405,176' };
  const doc = makeSvgDocument(['hair','brows','eyes','moustache','mouth','goatee'], pivots);
  const rig = loadRuntime(clock).attach(doc, { view:'right_profile' });
  assert.equal(rig.getState().view, 'right_profile');
  await rig.setExpression('attentive', 0);
  assert.match(doc.nodes.get('brows').getAttribute('transform'), /rotate\(2\.4000 410 104\)/);
  assert.match(doc.nodes.get('eyes').getAttribute('transform'), /translate\(410 114\) scale\(1 0\.9300\)/);
  assert.match(doc.nodes.get('moustache').getAttribute('transform'), /rotate\(0\.2000 430 147\)/);
  assert.match(doc.nodes.get('mouth').getAttribute('transform'), /translate\(418 158\) scale\(1 0\.9000\)/);
  assert.match(doc.nodes.get('goatee').getAttribute('transform'), /rotate\(0\.0000 405 176\)/);
});

test('profile mode refuses to attach without its separate goatee layer', () => {
  const api = loadRuntime(makeClock());
  const doc = makeSvgDocument(['hair','brows','eyes','moustache','mouth']);
  assert.throws(() => api.attach(doc, { view:'left_profile' }), /Не найден слой лица: goatee/);
});

test('preview loads the layered SVG and does not use a video or 3D runtime', () => {
  assert.match(previewSource, /gurnov-puppet-head-layered-v1\.19\.0\.svg/);
  assert.match(previewSource, /GurnovFaceExpression\.attach/);
  assert.match(previewSource, /data-expression="friendly"/);
  assert.doesNotMatch(previewSource, /<video\b|\.mp4\b|three\.js|WebGL/i);
  assert.match(layeredSvg, /id="hair"/);
  assert.match(layeredSvg, /id="eyes"/);
});


test('approved production head is split into addressable sub-layers without changing any vector geometry or paint order', () => {
  const sourceShapes = shapes(productionHead);
  const candidateShapes = shapes(productionLayeredSvg);
  assert.equal(sourceShapes.length, 45, 'production head must contain 45 vector elements');
  assert.equal((productionHead.match(/<path\b/g) || []).length, 41, 'production head path count');
  assert.deepEqual(candidateShapes, sourceShapes, 'all original shape markup and paint order must remain byte-for-byte identical');

  const required = {
    ears: '381,126', hair: '382,69', face_skin: '384,124',
    brows: '383,107', eyes: '383,117', nose: '385,132',
    moustache: '388,157', mouth: '387,167', beard: '387,187',
    static_detail: '383,130'
  };
  for (const [id, pivot] of Object.entries(required)) {
    const match = productionLayeredSvg.match(new RegExp('<g id="' + id + '"([^>]*)>([\\s\\S]*?)</g>'));
    assert.ok(match, 'missing production sub-layer ' + id);
    assert.match(match[1], /data-rig-layer="true"/);
    assert.match(match[1], /data-rig-parent="head"/);
    assert.ok(match[1].includes('data-pivot="' + pivot + '"'), id + ' pivot');
    assert.ok(match[2].trim().length > 0, id + ' artwork');
  }
  for (const id of ['hair','brows','eyes','moustache','mouth','beard']) {
    assert.ok(productionLayeredSvg.includes('id="' + id + '"'), 'expression runtime layer ' + id);
  }
  assert.match(productionLayeredSvg, /data-face-revision="1\.15\.0"/);
  assert.match(productionLayeredSvg, /data-sub-layer-revision="1\.20\.1"/);
  assert.match(productionLayeredSvg, /data-source-photo="PHOTO-2026-11-04-10-09-49-13\.jpg"/);
  assert.doesNotMatch(productionLayeredSvg, /<image\b|<video\b|<foreignObject\b/i);

  assert.match(productionPreview, /gurnov-puppet-head-layered-v1\.20\.1\.svg/);
  assert.match(productionPreview, /GurnovFaceExpression\.attach/);
  assert.match(productionPreview, /45 исходных SVG-элементов сохранены без изменения геометрии/);
  assert.doesNotMatch(productionPreview, /<video\b|\.mp4\b|three\.js|WebGL/i);
});
