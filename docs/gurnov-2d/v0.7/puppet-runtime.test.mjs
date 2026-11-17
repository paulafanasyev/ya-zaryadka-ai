import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  validateRig,
  validateMotionSet,
  sampleMotion,
  blendAngles
} from "./puppet-runtime.mjs";

const folder = new URL("./", import.meta.url);
const skeleton = JSON.parse(readFileSync(new URL("skeleton.json", folder), "utf8"));
const motionSet = JSON.parse(readFileSync(new URL("motion-presets.json", folder), "utf8"));

test("seven-layer rig has valid parents and unique pivots", () => {
  assert.equal(skeleton.layers.length, 7);
  assert.doesNotThrow(() => validateRig(skeleton));
});

test("motion presets reference only existing layers", () => {
  assert.doesNotThrow(() => validateMotionSet(motionSet, skeleton));
});

test("arms warmup reaches the authored raised pose at half-cycle", () => {
  const angles = sampleMotion(motionSet.motions.arms_warmup, 1300, true);
  assert.equal(angles.arm_left, 78);
  assert.equal(angles.arm_right, -78);
});

test("looped motion wraps to the same phase", () => {
  const motion = motionSet.motions.march;
  const a = sampleMotion(motion, 450, true);
  const b = sampleMotion(motion, 2250, true);
  assert.deepEqual(b, a);
});

test("crossfade uses smoothstep and preserves both angle sets", () => {
  const angles = blendAngles({ head: 0 }, { head: 80, arm_left: 20 }, 0.5);
  assert.equal(angles.head, 40);
  assert.equal(angles.arm_left, 10);
});

test("invalid parent is rejected", () => {
  const broken = structuredClone(skeleton);
  broken.layers[0].parent = "missing";
  assert.throws(() => validateRig(broken), /Missing parent/);
});

test("cyclic parent graph is rejected", () => {
  const broken = structuredClone(skeleton);
  broken.layers.find(layer => layer.id === "neck").parent = "head";
  assert.throws(() => validateRig(broken), /Cycle/);
});
