#!/usr/bin/env node
/**
 * Guard the production route for Gurnov's drawn 2D puppet.
 * This is intentionally a static contract test: it does not render video,
 * import Three.js, or accept a raster/video substitute for the SVG puppet.
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = process.cwd();
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const index = read('web-app/index.html');
const stage = read('web-app/assets/champions/gurny-2d-stage.js');
const puppet = read('web-app/assets/champions/gurny-2d-puppet.js');
const face = read('web-app/assets/champions/gurnov-2d-face-expression.js');
const preview = read('web-app/gurnov-2d-preview.html');
const base = 'web-app/assets/champions/';
const headFiles = [
  'gurnov-puppet-head-layered-v1.22.0.svg',
  'gurnov-puppet-head-profile-left-layered-v1.0.svg',
  'gurnov-puppet-head-profile-right-layered-v1.0.svg'
];

assert.match(index, /assets\/champions\/gurny-2d-stage\.js/, 'Production index must load the 2D stage adapter');
assert.doesNotMatch(index, /assets\/champions\/avatar-stage\.js/, 'Legacy 3D avatar stage must not be loaded by the production index');
assert.doesNotMatch(stage, /from\s+['"][^'"]*three|import\(['"][^'"]*three/i, '2D stage must not import Three.js');
assert.match(stage, /gurnov-puppet\.svg\.gz\.b64/, '2D stage must load the existing compressed SVG puppet');
assert.match(index, /assets\/champions\/gurny-2d-puppet\.js/, 'Production index must load the 2D skeleton runtime before the stage adapter');
assert.match(stage, /playSequence\(steps, mode === 'loop'\)/, '2D rig must play either finite exercise steps or a continuous loop');
assert.match(stage, /window\.GurnovExerciseProgram\.buildSequence/, 'Finite exercise playback must use the validated catalog');
assert.match(stage, /playExercise\(target, exerciseId, repetitions = 1\)/, 'Public finite exercise API must be exposed');
assert.doesNotMatch(stage, /<video|video\.play\(|\.src\s*=.*\.mp4/i, '2D stage must not play source video');
assert.match(preview, /gurny-2d-stage\.js/, '2D preview must load the 2D stage');
assert.doesNotMatch(preview, /<video\b|\.mp4\b/i, '2D preview must not embed source video');
assert.match(puppet, /function attach|attach\s*\(/, '2D puppet rig attach entrypoint must exist');
assert.match(face, /GurnovFaceExpression/, '2D face expression controller must exist');

for (const file of headFiles) {
  const svg = read(base + file);
  assert.match(svg, /<svg\b[\s\S]*?<\/svg>/, file + ': valid SVG root');
  assert.doesNotMatch(svg, /<(?:image|foreignObject|video|iframe)\b/i, file + ': vector-only head asset');
  assert.match(svg, /data-rig-layer="true"/, file + ': rig layers must be addressable');
}

console.log('PASS: production route is the drawn SVG 2D puppet; no 3D or source-video route in index/preview.');
console.log('PASS: full-body SVG puppet, 2D skeleton runtime, face controller, and 3 vector head views are wired.');
