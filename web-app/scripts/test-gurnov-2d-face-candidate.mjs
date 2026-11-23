import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
const here = dirname(fileURLToPath(import.meta.url));
const svg = readFileSync(resolve(here, '../assets/champions/gurnov-puppet-head-v1.18.0-candidate.svg'), 'utf8');
const preview = readFileSync(resolve(here, '../gurnov-2d-face-candidate-preview.html'), 'utf8');
test('candidate remains a vector-only SVG with fixed rig pivot', () => {
  assert.match(svg, /<svg\b/);
  assert.match(svg, /id="head"[^>]*data-pivot="381,194"/);
  assert.match(svg, /data-face-revision="1\.18\.0"/);
  assert.match(svg, /data-source-photo="1000076531\.jpg"/);
  assert.equal((svg.match(/<path\b/g) ?? []).length, 30);
  assert.doesNotMatch(svg, /<(?:image|video|foreignObject)\b/i);
  assert.doesNotMatch(svg, /(?:href|xlink:href)="https?:/i);
});
test('all three local gradients are present and referenced', () => {
  for (const id of ['gurnov-v112-skin','gurnov-v112-hair','gurnov-v112-beard']) {
    assert.match(svg, new RegExp('id="' + id + '"'));
    assert.ok(svg.includes('url(#' + id + ')'), 'missing local gradient reference ' + id);
  }
});
test('review preview points to the candidate and warns that it is not integrated', () => {
  assert.match(preview, /gurnov-puppet-head-v1\.18\.0-candidate\.svg/);
  assert.match(preview, /кандидат/i);
  assert.match(preview, /не заменяет текущую голову/i);
});
test('candidate carries approximate v1.18.1 photo anchors for the next artwork pass', () => {
  assert.match(svg, /data-face-calibration="1\.18\.1"/);
  assert.match(svg, /data-reference-eye-left="0\.327763,0\.421833"/);
  assert.match(svg, /data-reference-eye-right="0\.667116,0\.417789"/);
  assert.match(svg, /data-calibration-anchors="approximate"/);
  assert.match(svg, /data-eye-gap-normalized="0\.341"/);
});

test('vector eye centers apply the approximate photo-derived spacing correction', () => {
  assert.match(svg, /data-vector-eye-centers="370,397"/);
  assert.match(svg, /data-vector-eye-gap-normalized="0\.338"/);
  assert.match(svg, /<ellipse cx="370" cy="115\.5"/);
  assert.match(svg, /<ellipse cx="397" cy="115\.5"/);
  assert.match(svg, /<circle cx="370\.4" cy="115\.5"/);
  assert.match(svg, /<circle cx="397\.4" cy="115\.5"/);
});
