import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync('assets/champions/gurnov-exercise-program.js', 'utf8');
const sandbox = {};
runInNewContext(source, sandbox);
const program = sandbox.GurnovExerciseProgram;

const sampleChoreography = (kind) => {
  if (kind === 'warmup') return [
    { pose: 'arms_out', duration: 100, hold: 20 },
    { pose: 'neutral', duration: 80, hold: 10 }
  ];
  if (kind === 'march') return [
    { pose: 'march_left', duration: 60, hold: 10 },
    { pose: 'march_right', duration: 60, hold: 10 },
    { pose: 'neutral', duration: 30, hold: 0 }
  ];
  if (kind === 'trunkside') return [
    { pose: 'bend_left', duration: 90, hold: 10 },
    { pose: 'bend_right', duration: 90, hold: 10 },
    { pose: 'neutral', duration: 40, hold: 0 }
  ];
  if (kind === 'twist') return [
    { pose: 'twist_left', duration: 70, hold: 10 },
    { pose: 'twist_right', duration: 70, hold: 10 },
    { pose: 'neutral', duration: 40, hold: 0 }
  ];
  throw new Error('Unexpected choreography kind: ' + kind);
};

test('catalog exposes only existing choreography as ready', () => {
  assert.ok(program, 'exercise program module must attach to the global object');
  const catalog = JSON.parse(JSON.stringify(program.listExercises()));
  assert.equal(catalog.length, 7);
  assert.deepEqual(catalog.filter(x => x.status === 'ready').map(x => x.id), [
    'warm_up', 'march_in_place', 'torso_tilts_turns'
  ]);
  assert.equal(program.getExercise('squat').status, 'blocked');
  assert.equal(program.getExercise('lunges').status, 'unsupported');
  assert.equal(program.getExercise('back_exercise').status, 'unsupported');
  assert.equal(program.getExercise('breathing').status, 'instruction-only');
});

test('warm-up plan repeats its complete authored sequence and clones pose objects', () => {
  const plan = program.buildSequence('warmup', 2, sampleChoreography);
  assert.equal(plan.id, 'warm_up');
  assert.equal(plan.repetitions, 2);
  assert.equal(plan.steps.length, 4);
  assert.equal(plan.durationMs, 420);
  assert.notEqual(plan.steps[0], plan.steps[2]);
  assert.equal(plan.steps[0].pose, 'arms_out');
  assert.equal(plan.steps[3].pose, 'neutral');
});

test('object-valued joint poses are cloned between repeated cycles', () => {
  const plan = program.buildSequence('warm_up', 2, () => [
    { pose: { torso: 3 }, duration: 10, hold: 0 }
  ]);
  assert.notEqual(plan.steps[0].pose, plan.steps[1].pose);
  plan.steps[0].pose.torso = 9;
  assert.equal(plan.steps[1].pose.torso, 3);
});

test('marching plan uses left-right pairs and explicit neutral recovery', () => {
  const plan = program.buildSequence('march', 3, sampleChoreography);
  assert.equal(plan.steps.length, 9);
  assert.deepEqual(JSON.parse(JSON.stringify(plan.steps.slice(0, 3).map(x => x.pose))), [
    'march_left', 'march_right', 'neutral'
  ]);
  assert.equal(plan.durationMs, 510);
});

test('torso mobility composes side bends and turns without inventing poses', () => {
  const plan = program.buildSequence('torso_mobility', 1, sampleChoreography);
  assert.deepEqual(JSON.parse(JSON.stringify(plan.choreography)), ['trunkside', 'twist']);
  assert.equal(plan.steps.length, 6);
  assert.equal(plan.durationMs, 440);
});

test('blocked and unsupported exercises fail closed', () => {
  for (const [id, status] of [
    ['squat', 'blocked'],
    ['lunges', 'unsupported'],
    ['back_exercise', 'unsupported'],
    ['breathing', 'instruction-only']
  ]) {
    assert.throws(
      () => program.buildSequence(id, 1, sampleChoreography),
      error => error.code === 'EXERCISE_NOT_READY' && error.status === status
    );
  }
});

test('invalid IDs, repetition counts and choreography fail closed', () => {
  assert.throws(
    () => program.buildSequence('missing', 1, sampleChoreography),
    error => error.code === 'UNKNOWN_EXERCISE'
  );
  for (const count of [0, -1, 1.5, 31, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.throws(
      () => program.buildSequence('warm_up', count, sampleChoreography),
      error => error.code === 'INVALID_REPETITIONS'
    );
  }
  assert.throws(
    () => program.buildSequence('warm_up', 1, () => []),
    error => error.code === 'MISSING_CHOREOGRAPHY'
  );
  assert.throws(
    () => program.buildSequence('warm_up', 1, () => [{ pose: 'neutral', duration: -5 }]),
    error => error.code === 'INVALID_STEP_TIMING'
  );
});
