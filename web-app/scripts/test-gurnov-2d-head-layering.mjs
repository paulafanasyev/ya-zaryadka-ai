import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync('assets/champions/gurnov-puppet-head-v1.18.0-candidate.svg', 'utf8');
const layered = readFileSync('assets/champions/gurnov-puppet-head-layered-v1.19.0.svg', 'utf8');
const shapePattern = /<(path|ellipse|circle)\b[^>]*\/>/g;
const shapes = svg => [...svg.matchAll(shapePattern)].map(match => match[0]);
const required = { ears:'381,126', hair:'382,69', face_skin:'384,124', brows:'383,107', eyes:'383,117', nose:'385,132', moustache:'388,157', mouth:'387,167', beard:'387,187' };

test('head sub-layering preserves all source shape markup and paint order', () => {
  assert.equal(shapes(source).length, 34);
  assert.equal((source.match(/<path\b/g) || []).length, 30);
  assert.deepEqual(shapes(layered), shapes(source));
  assert.equal((layered.match(/<path\b/g) || []).length, 30);
});

test('nine facial sub-layers have unique IDs, parent metadata and pivots', () => {
  for (const [id, pivot] of Object.entries(required)) {
    const escapedId = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = layered.match(new RegExp('<g id="' + escapedId + '"([^>]*)>([\\s\\S]*?)</g>'));
    assert.ok(match, 'missing group ' + id);
    assert.match(match[1], /data-rig-layer="true"/);
    assert.match(match[1], /data-rig-parent="head"/);
    assert.ok(match[1].includes('data-pivot="' + pivot + '"'), id + ' pivot');
    assert.ok(match[2].trim().length > 0, id + ' artwork');
  }
});

test('SVG remains vector-only and all IDs are unique', () => {
  const ids = [...layered.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length);
  assert.doesNotMatch(layered, /<image\b|<video\b|<foreignObject\b/i);
  assert.match(layered, /data-source-photo="1000076531\.jpg"/);
  assert.match(layered, /data-face-revision="1\.19\.0"/);
});
