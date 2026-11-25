import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const runtimeSource = readFileSync('assets/champions/gurny-2d-puppet.js', 'utf8');
const stageSource = readFileSync('assets/champions/gurny-2d-stage.js', 'utf8');

function extractBalanced(source, marker) {
  const start = source.indexOf(marker);
  if (start < 0) throw new Error('Missing source marker: ' + marker);
  const open = source.indexOf('{', start);
  if (open < 0) throw new Error('Missing opening brace after: ' + marker);
  let depth = 0;
  let quote = null;
  let escaped = false;
  for (let index = open; index < source.length; index++) {
    const char = source[index];
    if (quote) {
      if (escaped) { escaped = false; continue; }
      if (char === '\\') { escaped = true; continue; }
      if (char === quote) quote = null;
      continue;
    }
    if (char === "'" || char === '"' || char === '`') { quote = char; continue; }
    if (char === '{') depth++;
    if (char === '}') {
      depth--;
      if (depth === 0) return source.slice(open, index + 1);
    }
  }
  throw new Error('Unbalanced source block after: ' + marker);
}

const poses = runInNewContext('(' + extractBalanced(runtimeSource, 'const POSES =') + ')');
const choreographyBlock = extractBalanced(stageSource, 'function choreography(kind)');
const choreography = runInNewContext('(function choreography(kind) ' + choreographyBlock + ')');
const poseNames = kind => Array.from(choreography(kind), step => step.pose);

function createClock() {
  let now = 0, nextId = 1;
  const frames = new Map();
  const timers = new Map();
  return {
    now: () => now,
    requestAnimationFrame(callback) {
      const id = nextId++;
      frames.set(id, callback);
      return id;
    },
    cancelAnimationFrame(id) { frames.delete(id); },
    setTimeout(callback, delay) {
      const id = nextId++;
      timers.set(id, { callback, due: now + Math.max(0, Number(delay) || 0) });
      return id;
    },
    clearTimeout(id) { timers.delete(id); },
    advance(milliseconds) {
      now += milliseconds;
      const batch = [...frames.values()];
      frames.clear();
      for (const callback of batch) callback(now);
      const due = [...timers.entries()].filter(([,timer]) => timer.due <= now);
      for (const [id,timer] of due) {
        timers.delete(id);
        timer.callback();
      }
    },
    get frameCount() { return frames.size; },
    get timerCount() { return timers.size; }
  };
}

function createFakeSvg() {
  const ids = [
    'pelvis','torso','neck','head','arm_left_upper','arm_right_upper',
    'arm_left_forearm','arm_right_forearm','hand_left','hand_right',
    'leg_left_thigh','leg_right_thigh','leg_left_shin','leg_right_shin',
    'foot_left','foot_right','static_detail'
  ];
  const pivots = {
    pelvis:'387,516', torso:'383,486', neck:'385,211', head:'381,194',
    arm_left_upper:'257,238', arm_right_upper:'511,238',
    arm_left_forearm:'221,401', arm_right_forearm:'585,401',
    hand_left:'215,535', hand_right:'591,535',
    leg_left_thigh:'322,520', leg_right_thigh:'447,520',
    leg_left_shin:'322,700', leg_right_shin:'434,700',
    foot_left:'302,884', foot_right:'433,884', static_detail:'383,406'
  };
  const nodes = new Map(ids.map(id => [id, {
    attributes: {},
    getAttribute(name) { return name === 'data-pivot' ? pivots[id] : null; },
    setAttribute(name, value) { this.attributes[name] = value; }
  }]));
  return {
    getElementById(id) { return nodes.get(id) || null; },
    querySelectorAll(selector) { return selector === 'path' ? new Array(393).fill(null) : []; }
  };
}

test('neck poses isolate the neck and head without rotating the torso', () => {
  assert.deepEqual(Object.keys(poses.neck_left).sort(), ['head','neck']);
  assert.deepEqual(Object.keys(poses.neck_right).sort(), ['head','neck']);
  assert.equal(poses.neck_left.neck, -7);
  assert.equal(poses.neck_left.head, -3);
  assert.equal(poses.neck_right.neck, 7);
  assert.equal(poses.neck_right.head, 3);
  assert.deepEqual(poseNames('neck'), ['neck_left','neck_right','neutral']);
});

test('twists are named, bounded and symmetric', () => {
  assert.equal(poses.twist_left.torso, -7);
  assert.equal(poses.twist_right.torso, 7);
  assert.equal(poses.twist_left.arm_left_upper, 50);
  assert.equal(poses.twist_left.arm_right_upper, -50);
  assert.equal(poses.twist_right.arm_left_upper, 50);
  assert.equal(poses.twist_right.arm_right_upper, -50);
  assert.deepEqual(poseNames('twist'), ['twist_left','twist_right','arms_out','neutral']);
});

test('march alternates legs without an abrupt neutral pause between sides', () => {
  const steps = choreography('march');
  assert.deepEqual(Array.from(steps, step => step.pose), ['march_left','march_right','neutral']);
  assert.equal(poses.march_left.leg_left_thigh, 32);
  assert.equal(poses.march_right.leg_right_thigh, -32);
});

test('side bends transition directly left-to-right and then recover', () => {
  assert.deepEqual(poseNames('trunk'), ['bend_left','bend_right','neutral']);
});

test('forward bend and squat use staged recovery poses', () => {
  assert.deepEqual(poseNames('toes'), ['trunk_forward','trunk_forward_soft','neutral']);
  assert.deepEqual(poseNames('squat'), ['squat_half','squat','squat_half','neutral']);
  assert.ok(poses.squat_half.leg_left_shin > poses.squat.leg_left_shin);
  assert.ok(Math.abs(poses.squat_half.leg_left_shin) < Math.abs(poses.squat.leg_left_shin));
});

test('every exercise choreography returns to neutral with finite, positive transitions', () => {
  for (const kind of ['neck','twist','arms','trunk','toes','squat','march']) {
    const steps = choreography(kind);
    assert.equal(steps.at(-1).pose, 'neutral', kind + ' must end in neutral');
    assert.ok(steps.every(step => Number.isFinite(step.duration) && step.duration > 0), kind + ' transition duration');
    assert.ok(steps.every(step => Number.isFinite(step.hold ?? 0) && (step.hold ?? 0) >= 0), kind + ' hold duration');
  }
});

test('all authored pose values stay within conservative 2D joint limits', () => {
  const limits = {
    torso:18, neck:10, head:12,
    arm_left_upper:110, arm_right_upper:110,
    arm_left_forearm:25, arm_right_forearm:25,
    hand_left:15, hand_right:15,
    leg_left_thigh:35, leg_right_thigh:35,
    leg_left_shin:35, leg_right_shin:35,
    foot_left:15, foot_right:15, pelvis:10
  };
  for (const [poseName, pose] of Object.entries(poses)) {
    for (const [joint, angle] of Object.entries(pose)) {
      assert.ok(Number.isFinite(angle), poseName + '.' + joint + ' must be finite');
      assert.ok(Math.abs(angle) <= limits[joint], poseName + '.' + joint + ' exceeds the joint limit');
    }
  }
});

test('presenter idle remains calm and does not drop into neutral', () => {
  const idle = choreography('idle');
  assert.ok(idle.some(step => step.pose === 'presenter'));
  assert.ok(idle.every(step => step.pose !== 'neutral'));
  assert.ok(idle.every(step => step.duration >= 900 && step.duration <= 1400));
});

test('runtime interpolates neck motion, completes sequences and resolves interruptions', async () => {
  const clock = createClock();
  const sandbox = {
    window: {},
    performance: { now: clock.now },
    requestAnimationFrame: clock.requestAnimationFrame,
    cancelAnimationFrame: clock.cancelAnimationFrame,
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout
  };
  runInNewContext(runtimeSource, sandbox, { filename: 'gurny-2d-puppet.js' });
  const rig = sandbox.window.Gurnov2D;
  assert.ok(rig, 'runtime must register');
  assert.equal(rig.attach(createFakeSvg()).layers, 17);

  await rig.setPose('neck_left', 0);
  assert.equal(rig.getState().pose.torso, 0);
  assert.equal(rig.getState().pose.neck, -7);
  assert.equal(rig.getState().pose.head, -3);

  const transition = rig.setPose('neck_right', 100);
  clock.advance(50);
  assert.equal(rig.getState().pose.neck, 0, 'eased midpoint should cross center');
  clock.advance(50);
  await transition;
  assert.equal(rig.getState().pose.neck, 7);
  assert.equal(rig.getState().pose.head, 3);

  let sequenceSettled = false;
  const sequence = rig.playSequence([
    { pose:'neck_left', duration:100 },
    { pose:'neck_right', duration:100 },
    { pose:'neutral', duration:100 }
  ], false).then(() => { sequenceSettled = true; });
  for (let frame = 0; frame < 12 && !sequenceSettled; frame++) {
    clock.advance(100);
    await Promise.resolve();
    await Promise.resolve();
  }
  assert.equal(sequenceSettled, true, 'three-pose sequence should finish under the deterministic clock');
  await sequence;
  assert.ok(Object.values(rig.getState().pose).every(angle => angle === 0), 'sequence should return every joint to neutral');

  let interruptedSettled = false;
  const interrupted = rig.setPose('neck_left', 200).then(() => { interruptedSettled = true; });
  clock.advance(50);
  await rig.setPose('neutral', 0);
  await interrupted;
  assert.equal(interruptedSettled, true, 'cancelled animation promise must settle');
  assert.ok(Object.values(rig.getState().pose).every(angle => angle === 0));

  const held = rig.playSequence([{ pose:'neck_left', duration:0, hold:1000 }, { pose:'neck_right', duration:0 }], false);
  for (let flush = 0; flush < 4; flush++) await Promise.resolve();
  assert.equal(clock.timerCount, 1, 'sequence hold should use a cancellable timer');
  rig.stopSequence();
  await held;
  assert.equal(clock.timerCount, 0, 'stopSequence should clear a pending hold');
});


test('runtime clamps external poses to joint limits and rejects malformed joint input', async () => {
  const clock = createClock();
  const sandbox = {
    window: {},
    performance: { now: clock.now },
    requestAnimationFrame: clock.requestAnimationFrame,
    cancelAnimationFrame: clock.cancelAnimationFrame,
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout
  };
  runInNewContext(runtimeSource, sandbox, { filename: 'gurny-2d-puppet.js' });
  const rig = sandbox.window.Gurnov2D;
  rig.attach(createFakeSvg());

  const clamped = rig.setPose({ arm_left_upper: 999, leg_right_shin: -999 }, 0);
  await clamped;
  assert.equal(rig.getState().pose.arm_left_upper, 110, 'arm must clamp at its upper limit');
  assert.equal(rig.getState().pose.leg_right_shin, -35, 'shin must clamp at its lower limit');

  await assert.rejects(rig.setPose({ unknown_joint: 12 }, 0), /Неизвестный сустав/);
  await assert.rejects(rig.setPose({ neck: Number.NaN }, 0), /Некорректный угол/);
  await assert.rejects(rig.setPose(null, 0), /Поза должна быть/);
});

const playbackFlagBody = extractBalanced(stageSource, 'function updatePlaybackFlag(');
const updatePlaybackFlag = runInNewContext('(function updatePlaybackFlag(current, value, stop, play) ' + playbackFlagBody + ')');

test('stage pause and visibility flags are idempotent and do not restart an active cycle twice', () => {
  const events = [];
  const stop = () => events.push('stop');
  const play = () => events.push('play');
  let paused = false;
  paused = updatePlaybackFlag(paused, false, stop, play);
  assert.equal(paused, false);
  assert.deepEqual(events, [], 'setting an already-clear pause flag must not restart playback');
  paused = updatePlaybackFlag(paused, true, stop, play);
  assert.equal(paused, true);
  assert.deepEqual(events, ['stop']);
  paused = updatePlaybackFlag(paused, true, stop, play);
  assert.equal(paused, true);
  assert.deepEqual(events, ['stop'], 'repeated pause must not stop the rig twice');
  paused = updatePlaybackFlag(paused, false, stop, play);
  assert.equal(paused, false);
  assert.deepEqual(events, ['stop', 'play']);

  let visible = true;
  visible = updatePlaybackFlag(visible, true, stop, play);
  assert.equal(visible, true);
  assert.deepEqual(events, ['stop', 'play'], 'setting an already-visible stage must be a no-op');
  visible = updatePlaybackFlag(visible, false, stop, play);
  assert.equal(visible, false);
  visible = updatePlaybackFlag(visible, false, stop, play);
  assert.equal(visible, false);
  visible = updatePlaybackFlag(visible, true, stop, play);
  assert.equal(visible, true);
  assert.deepEqual(events, ['stop', 'play', 'stop', 'play']);
});
