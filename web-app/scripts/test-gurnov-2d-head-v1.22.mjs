import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const svg = readFileSync('assets/champions/gurnov-puppet-head-layered-v1.22.0.svg', 'utf8');
const head = svg.match(/<g\b(?=[^>]*\bid="head")([^>]*)>/)?.[1] ?? '';
const layer = (id) => svg.match(new RegExp('<g\\b(?=[^>]*\\bid="' + id + '")([^>]*)>'))?.[1] ?? '';

test('v1.22 asset carries the archive-reviewed v1.42 front head with a stable rig anchor', () => {
  assert.ok(head, 'head group is required');
  assert.match(head, /data-pivot="381,194"/);
  assert.match(head, /data-face-revision="1\.42\.0"/);
  assert.match(head, /data-sub-layer-revision="1\.42\.0"/);
  assert.match(head, /data-calibration-reference="PHOTO-2026-11-04-10-09-49-13\.jpg"/);
  assert.match(head, /data-calibration-secondary-reference="PHOTO-2026-11-04-10-09-49-11\.jpg"/);
  assert.match(head, /data-calibration-status="archive-reviewed-provisional"/);
  assert.equal((svg.match(/<path\b/g) ?? []).length, 39);
  assert.equal((svg.match(/<(?:path|ellipse|circle)\b/g) ?? []).length, 43);
  assert.doesNotMatch(svg, /<(?:image|video|foreignObject)\b/i);
  assert.match(svg, /M381 166 C384 166\.8 388 166\.8 391 166/);
  assert.match(svg, /M385 112 C384 123 383 135 382 144/);
  assert.match(svg, /M375 176 C379 172.5 393 172.5 397 176 C396 189 391 200 386 205/);
  assert.doesNotMatch(svg, /(?:href|xlink:href)="https?:/i);
});

test('all facial rig layers remain addressable and photo-calibrated', () => {
  const pivots = {
    ears:'381,126', hair:'382,69', face_skin:'384,124', brows:'383,107', eyes:'383,117',
    nose:'385,132', moustache:'388,157', mouth:'387,167', beard:'387,187', static_detail:'383,130'
  };
  for (const [id, pivot] of Object.entries(pivots)) {
    const attrs = layer(id);
    assert.ok(attrs, 'missing ' + id);
    assert.match(attrs, /data-rig-layer="true"/);
    assert.ok(attrs.includes('data-pivot="' + pivot + '"'), id + ' pivot');
  }
  assert.match(layer('hair'), /data-redraw-revision="1\.29\.0"/);
  assert.match(layer('brows'), /data-redraw-revision="1\.33\.0"/);
  assert.match(layer('eyes'), /data-redraw-revision="1\.33\.0"/);
  assert.ok(layer('eyes').includes('data-calibration-transform="translate(383 0) scale(.9 1) translate(-383 0)"'));
  assert.doesNotMatch(layer('eyes'), /\stransform=/);
  for (const [id, scale] of Object.entries({face_skin:'scale(.96 1)',nose:'scale(.96 1)',moustache:'translate(386.5 160) scale(.92 .78) translate(-386.5 -160)',mouth:'translate(386 0) scale(1 1) translate(-386 0)',beard:'translate(386 187) scale(1.08 1.1) translate(-386 -187)'})) {
    assert.ok(layer(id).includes('data-calibration-transform='), id + ' needs calibration metadata');
    assert.ok(layer(id).includes(scale), id + ' calibration mismatch');
  }
  const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'SVG IDs must be unique');
});
