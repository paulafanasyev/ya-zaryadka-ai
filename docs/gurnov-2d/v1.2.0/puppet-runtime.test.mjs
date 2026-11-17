import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  validateRig,
  validateMotionSet,
  sampleMotion,
  blendAngles
} from "../v0.7/puppet-runtime.mjs";

const folder = new URL("./", import.meta.url);
const skeleton = JSON.parse(readFileSync(new URL("skeleton.json", folder), "utf8"));
const motionSet = JSON.parse(readFileSync(new URL("motion-presets.json", folder), "utf8"));

test("17-layer rig has unique IDs, valid pivots and valid parent chains", () => {
  assert.equal(skeleton.layers.length, 17);
  assert.doesNotThrow(() => validateRig(skeleton));
});

test("all six motion presets reference existing rig layers", () => {
  assert.equal(Object.keys(motionSet.motions).length, 6);
  assert.doesNotThrow(() => validateMotionSet(motionSet, skeleton));
});

test("arm raise reaches the overhead key pose", () => {
  const angles = sampleMotion(motionSet.motions.arm_raise, 1200, true);
  assert.equal(angles.armL_upper, 150);
  assert.equal(angles.armR_upper, -150);
});

test("march alternates left and right legs without translating the whole leg", () => {
  const left = sampleMotion(motionSet.motions.march, 450, true);
  const right = sampleMotion(motionSet.motions.march, 1350, true);
  assert.equal(left.legL_thigh, 14);
  assert.equal(left.legR_thigh, 0);
  assert.equal(right.legL_thigh, 0);
  assert.equal(right.legR_thigh, -14);
  assert.equal("legL_shin" in left, true);
});

test("squat key pose bends both knees and ankles", () => {
  const pose = sampleMotion(motionSet.motions.squat, 1500, true);
  assert.equal(pose.legL_shin, -30);
  assert.equal(pose.legR_shin, 30);
  assert.equal(pose.legL_foot, 18);
  assert.equal(pose.legR_foot, -18);
});

test("looped cycles wrap to the same phase", () => {
  const motion = motionSet.motions.march;
  assert.deepEqual(
    sampleMotion(motion, 225, true),
    sampleMotion(motion, 2025, true)
  );
});

test("crossfade uses smoothstep and returns neutral values for missing joints", () => {
  const angles = blendAngles(
    { head: 0, armL_upper: 0 },
    { head: 80, armR_upper: -20 },
    0.5
  );
  assert.equal(angles.head, 40);
  assert.equal(angles.armL_upper, 0);
  assert.equal(angles.armR_upper, -10);
});
