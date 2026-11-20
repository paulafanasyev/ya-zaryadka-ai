import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const read = (path) => readFileSync(path, 'utf8');
const base64Svg = read('assets/champions/gurnov-puppet.svg.gz.b64').trim();
const puppetSvg = gunzipSync(Buffer.from(base64Svg, 'base64')).toString('utf8');
const headSvg = read('assets/champions/gurnov-puppet-head.svg');
const profileLeft = read('assets/champions/gurnov-puppet-head-profile-left.svg');
const profileRight = read('assets/champions/gurnov-puppet-head-profile-right.svg');
const runtime = read('assets/champions/gurny-2d-puppet.js');
const stage = read('assets/champions/gurny-2d-stage.js');
const preview = read('gurnov-2d-preview.html');
const requiredLayers = [
  'pelvis', 'torso', 'neck', 'head',
  'arm_left_upper', 'arm_right_upper',
  'arm_left_forearm', 'arm_right_forearm',
  'hand_left', 'hand_right',
  'leg_left_thigh', 'leg_right_thigh',
  'leg_left_shin', 'leg_right_shin',
  'foot_left', 'foot_right', 'static_detail'
];

test('base puppet is a valid vector-only SVG with all 17 rig layers and pivots', () => {
  assert.match(puppetSvg, /^<\?xml|^<svg/i);
  assert.match(puppetSvg, /<svg\b/);
  assert.doesNotMatch(puppetSvg, /<(?:image|video|foreignObject)\b/i);
  assert.equal((puppetSvg.match(/<path\b/g) ?? []).length, 393, 'base 2D body rig path count changed');
  for (const id of requiredLayers) {
    const layer = new RegExp('<g\\b(?=[^>]*\\bid="' + id + '")[^>]*>');
    assert.match(puppetSvg, layer, `missing SVG group ${id}`);
    const group = puppetSvg.match(layer)?.[0] ?? '';
    assert.match(group, /data-pivot="[-0-9.]+,[-0-9.]+"/, `missing pivot for ${id}`);
  }
});

test('face overlay uses the expected anchor and refined 41 vector paths', () => {
  assert.match(headSvg, /<svg\b/);
  assert.match(headSvg, /<g\b[^>]*id="head"[^>]*data-pivot="381,194"/);
  assert.equal((headSvg.match(/<path\b/g) ?? []).length, 41);
  assert.ok(headSvg.includes('data-face-revision="1.15.0"'));
  assert.ok(headSvg.includes('data-source-photo="PHOTO-2026-11-04-10-09-49-13.jpg"'));
  assert.doesNotMatch(headSvg, /<(?:image|video|foreignObject)\b/i);
  for (const id of ['gurnov-v112-skin', 'gurnov-v112-hair', 'gurnov-v112-beard']) {
    assert.ok(headSvg.includes('id="' + id + '"'), 'missing gradient ' + id);
    assert.ok(headSvg.includes('url(#' + id + ')'), 'unresolved gradient reference ' + id);
  }
});

test('left and right profile drawings are independent vector views from separate canonical photos', () => {
  for (const profile of [profileLeft, profileRight]) {
    assert.ok(profile.includes('<svg'));
    assert.ok(profile.includes('id="head"'));
    assert.ok(profile.includes('data-pivot="381,194"'));
    assert.equal(profile.split('<path').length - 1, 30);
    assert.ok(!profile.includes('<image') && !profile.includes('<video') && !profile.includes('<foreignObject'));
  }
  assert.ok(profileLeft.includes('data-view="true-left-profile"'));
  assert.ok(profileLeft.includes('data-source-photo="PHOTO-2026-11-04-10-09-49-4.jpg"'));
  assert.ok(profileRight.includes('data-view="true-right-profile"'));
  assert.ok(profileRight.includes('data-source-photo="PHOTO-2026-11-04-10-09-49-12.jpg"'));
  assert.ok(!profileRight.includes('transform="translate(762 0) scale(-1 1)"'));
  assert.ok(profileLeft.includes('327 133'));
  assert.ok(profileRight.includes('438 141'));
  assert.notEqual(profileLeft, profileRight, 'true left and right profiles must be separately drawn');
});

test('stage adapter and puppet runtime agree on the 17-layer skeleton and face contract', () => {
  const parentBlock = runtime.match(/const PARENTS = \{([\s\S]*?)\n  \};/)?.[1];
  assert.ok(parentBlock, 'PARENTS map must exist');
  const runtimeLayers = [...parentBlock.matchAll(/\b([a-z_]+)\s*:/g)].map((m) => m[1]);
  assert.deepEqual(runtimeLayers.sort(), [...requiredLayers].sort());
  assert.match(stage, /overlayPathCount !== 41/);
  assert.match(stage, /data-pivot.*381,194|381,194/);
  assert.match(stage, /v1\.12\.0/);
  assert.match(stage, /stage\.dataset\.avatarFaceRevision = '1\.12\.0'/);
  assert.match(stage, /window\.Gurnov2D\.attach/);
  assert.match(stage, /window\.Gurnov2D\.playSequence/);
  const marchBlock = stage.match(/case 'march':[\s\S]*?case 'idle':/)?.[0] ?? '';
  assert.match(marchBlock, /march_left/);
  assert.match(marchBlock, /march_right/);
  assert.equal((marchBlock.match(/pose:'neutral'/g) ?? []).length, 2);

});

test('exercise choreographies have explicit neutral returns', () => {
  const choreography = stage.match(/function choreography\(kind\) \{([\s\S]*?)\n  \}/)?.[1] ?? '';
  assert.ok(choreography, 'choreography function must exist');
  const cases = [
    ['neck', /case 'neck':[ \s\S]*?(?=case 'twist':)/],
    ['twist', /case 'twist':[ \s\S]*?(?=case 'arms':)/],
    ['arms', /case 'arms':[ \s\S]*?(?=case 'trunkside':)/],
    ['trunk', /case 'trunkside':[ \s\S]*?(?=case 'trunkforwardback':)/],
    ['toes', /case 'trunkforwardback':[ \s\S]*?(?=case 'squat':)/],
    ['squat', /case 'squat':[ \s\S]*?(?=case 'march':)/],
    ['march', /case 'march':[ \s\S]*?(?=case 'idle':)/]
  ];
  for (const [name, pattern] of cases) {
    const block = choreography.match(pattern)?.[0] ?? '';
    assert.ok(block, name + ' choreography must exist');
    assert.match(block, /pose:'neutral'/, name + ' must return to neutral');
  }
});

test('idle remains a calm presenter loop with bounded sway and no neutral drop', () => {
  const choreography = stage.match(/function choreography\(kind\) \{([\s\S]*?)\n  \}/)?.[1] ?? '';
  const idle = choreography.match(/case 'idle':[ \s\S]*$/)?.[0] ?? '';
  assert.ok(idle, 'idle choreography must exist');
  assert.match(idle, /pose:'presenter'/, 'idle must keep the presenter pose');
  assert.doesNotMatch(idle, /pose:'neutral'/, 'idle must not drop to neutral');
  assert.match(idle, /torso:1\.2/);
  assert.match(idle, /torso:-1\.2/);
  assert.equal((idle.match(/pose:'presenter'/g) ?? []).length, 2, 'idle should begin and end at presenter pose');
  assert.match(idle, /duration:1400,hold:900/);
});

test('preview page mounts the vector puppet and exposes all requested exercise controls', () => {
  assert.match(preview, /assets\/champions\/gurny-2d-puppet\.js/);
  assert.match(preview, /assets\/champions\/gurny-2d-stage\.js/);
  assert.match(preview, /gurnov-puppet-head-profile-left\.svg/);
  assert.match(preview, /gurnov-puppet-head-profile-right\.svg/);
  for (const pose of ['idle', 'arms', 'march', 'squat', 'neck', 'twist', 'trunk', 'toes']) {
    assert.match(preview, new RegExp('data-pose="' + pose + '"'));
  }
  assert.doesNotMatch(preview, /<video\b|\.mp4\b/i);
});
