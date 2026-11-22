import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
const here = dirname(fileURLToPath(import.meta.url));
const guide = JSON.parse(readFileSync(resolve(here, '../../docs/gurnov-2d/v1.18.1/face-calibration.json'), 'utf8'));
test('photo-calibration guide has exact source set and normalized face bounds', () => {
  assert.equal(guide.version, '1.18.1');
  for (const ref of ['front','portrait','profile','existing_character']) assert.ok(guide.references[ref]);
  const [x,y,w,h] = guide.source_photo.face_bbox_normalized_xywh;
  assert.ok([x,y,w,h].every(v => Number.isFinite(v) && v >= 0 && v <= 1));
  assert.ok(w > 0 && h > 0 && x + w <= 1 && y + h <= 1);
});
test('detected eye anchors remain inside face and preserve left-right order', () => {
  const [left,right] = guide.eye_pair.centers_normalized_face_xy;
  assert.ok(left[0] > 0 && left[0] < 1 && right[0] > 0 && right[0] < 1);
  assert.ok(left[0] < right[0]);
  assert.ok(Math.abs(left[1]-right[1]) < 0.05);
  assert.ok(guide.eye_pair.center_gap_normalized_face_width >= 0.2 && guide.eye_pair.center_gap_normalized_face_width <= 0.5);
});
test('face-specific artist acceptance criteria are present and no final likeness is claimed', () => {
  for (const key of ['head_shape','hair','eyes','nose','mustache','chin_beard','mouth','age_detail','expression']) assert.ok(guide.art_direction[key]);
  assert.equal(guide.acceptance.likeness_1_to_1, 'NOT PROVEN');
  assert.equal(guide.acceptance.runtime_integration, 'NOT PROVEN');
});
