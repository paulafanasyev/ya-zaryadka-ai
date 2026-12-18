import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const left = readFileSync('assets/champions/gurnov-puppet-head-profile-left-layered-v1.0.svg', 'utf8');
const right = readFileSync('assets/champions/gurnov-puppet-head-profile-right-layered-v1.0.svg', 'utf8');
const map = JSON.parse(readFileSync('assets/champions/gurnov-puppet-head-profile-layer-map-v1.0.json', 'utf8'));
const shapePattern = /<(path|ellipse|circle)\\b[^>]*\\/>/g;
const shapes = svg => [...svg.matchAll(shapePattern)].map(match => match[0]);
const layerIds = svg => [...svg.matchAll(/<g id="([^"]+)"[^>]*data-rig-layer="true"/g)].map(match => match[1]);
const layerBlock = (svg, id) => svg.match(new RegExp('<g id="' + id + '"([^>]*)>([\\s\\S]*?)</g>'));

test('archive-reviewed profile geometry remains vector-only and preserves paint order', () => {
  for (const [name, asset, view] of [['left', left, 'left_profile'], ['right', right, 'right_profile']]) {
    const expected = map.views[view].layers.reduce((sum, layer) => sum + layer.sourceShapeCount, 0);
    assert.ok((asset.match(/<path\\b/g) || []).length >= 30, name + ' must retain detailed profile contours');
    assert.equal(shapes(asset).length, expected, name + ' vector shape count must match the rig map');
    assert.equal((asset.match(/<g\\b/g) || []).length, (asset.match(/<\\/g>/g) || []).length, name + ' balanced groups');
    assert.match(asset, /<svg\\b/);
    assert.match(asset, /<\\/svg>\\s*$/);
  }
});

test('each profile exposes eleven unique feature layers with source shape counts, parent and pivot metadata', () => {
  for (const view of ['left_profile', 'right_profile']) {
    const spec = map.views[view];
    const asset = view === 'left_profile' ? left : right;
    assert.equal(spec.layers.length, 11);
    assert.deepEqual(layerIds(asset), spec.layers.map(layer => layer.id));
    for (const layer of spec.layers) {
      const match = layerBlock(asset, layer.id);
      assert.ok(match, 'missing layer ' + view + '/' + layer.id);
      assert.match(match[1], /data-rig-layer="true"/);
      assert.match(match[1], /data-rig-parent="head"/);
      assert.ok(match[1].includes('data-pivot="' + layer.pivot.join(',') + '"'));
      assert.ok(match[1].includes('data-rig-motion="' + layer.motion + '"'));
      assert.ok(match[1].includes('data-rig-role="' + layer.role + '"'));
      assert.equal(Number(match[1].match(/data-source-shape-count="(\\d+)"/)?.[1]), layer.sourceShapeCount);
      assert.equal(shapes(match[2]).length, layer.sourceShapeCount, view + '/' + layer.id + ' shape count');
      assert.match(match[1], /data-source-photo="PHOTO-2026-11-04-10-09-49-/);
    }
  }
});

test('profile provenance remains explicit and all assets are vector-only', () => {
  const leftRoot = left.match(/<g id="head"([^>]*)>/);
  const rightRoot = right.match(/<g id="head"([^>]*)>/);
  assert.ok(leftRoot && rightRoot);
  assert.match(leftRoot[1], /data-pivot="381,194"/);
  assert.match(rightRoot[1], /data-pivot="381,194"/);
  assert.match(leftRoot[1], /data-source-photo="PHOTO-2026-11-04-10-09-49-4\\.jpg"/);
  assert.match(rightRoot[1], /data-source-photo="PHOTO-2026-11-04-10-09-49-12\\.jpg"/);
  assert.match(leftRoot[1], /data-calibration-reference="PHOTO-2026-11-04-10-09-49-4\\.jpg"/);
  assert.match(leftRoot[1], /data-calibration-status="archive-reviewed-provisional"/);
  assert.match(rightRoot[1], /data-calibration-reference="PHOTO-2026-11-04-10-09-49-12\\.jpg"/);
  assert.match(rightRoot[1], /data-calibration-status="archive-reviewed-provisional"/);
  for (const asset of [left, right]) {
    const ids = [...asset.matchAll(/\\bid="([^"]+)"/g)].map(match => match[1]);
    assert.equal(new Set(ids).size, ids.length, 'all SVG IDs must be unique');
    assert.doesNotMatch(asset, /<image\\b|<video\\b|<foreignObject\\b/i);
    assert.doesNotMatch(asset, /(?:href|xlink:href)="https?:/i);
    assert.doesNotMatch(asset.match(/<g id="head"([^>]*)>/)?.[1] || '', /\\btransform=/);
  }
  assert.equal(map.root.id, 'head');
  assert.deepEqual(map.root.pivot, [381,194]);
  assert.equal(map.version, '1.1.1');
});
