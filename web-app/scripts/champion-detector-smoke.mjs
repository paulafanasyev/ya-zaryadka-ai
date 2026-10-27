#!/usr/bin/env node
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Core = require("../core.js");
const Detector = require("../detector.js");
const catalogModule = require("../assets/champions/champions.js");
const catalog = catalogModule.YZChampions;
const gurny = catalog?.champions?.find((item) => item.id === "vladimir-gurny");

function pose() {
  const p = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 1 }));
  const put = (i, x, y, z = 0) => { p[i] = { x, y, z, visibility: 1 }; };
  put(0, 0.5, 0.19);
  put(7, 0.46, 0.21); put(8, 0.54, 0.21);
  put(11, 0.4, 0.3); put(12, 0.6, 0.3);
  put(13, 0.38, 0.4); put(14, 0.62, 0.4);
  put(15, 0.37, 0.48); put(16, 0.63, 0.48);
  put(23, 0.43, 0.56); put(24, 0.57, 0.56);
  put(25, 0.42, 0.72); put(26, 0.58, 0.72);
  put(27, 0.42, 0.9); put(28, 0.58, 0.9);
  return p;
}

function countSequence(kind, frames) {
  const detector = Detector.createDetector(kind);
  assert.equal(detector.supported, true, kind + " detector must be supported");
  detector.reset(0);
  for (const [time, mutate] of frames) {
    const p = pose();
    if (mutate) mutate(p);
    detector.update(p, time);
  }
  return detector.count();
}

assert.ok(gurny, "Vladimir Gurny catalog entry must exist");
const lib = gurny.exerciseLibrary;
assert.equal(lib.sourceVideos.length, 15, "all source videos should remain in the archive inventory");
assert.equal(lib.movements.length, 9, "only visually mapped movement clips should be offered for counting");
assert.equal(new Set(lib.movements.map((m) => m.video)).size, lib.movements.length, "mapped clips must be unique");

for (const movement of lib.movements) {
  assert.ok(lib.sourceVideos.includes(movement.video), "mapped clip missing from source inventory: " + movement.video);
  assert.ok(Core.EXERCISES[movement.kind], "missing exercise definition for " + movement.kind);
  assert.equal(Detector.createDetector(movement.kind).supported, true, "missing detector for " + movement.kind);
}

assert.equal(countSequence("neck", [
  [0, null],
  [300, (p) => { p[7].y = 0.30; p[8].y = 0.12; }],
  [600, null],
]), 1, "neck detector should count a full tilt cycle");

assert.equal(countSequence("twist", [
  [0, null],
  [300, (p) => { p[11].z = 0.05; p[12].z = -0.05; }],
  [600, null],
]), 1, "twist detector should count a full twist cycle");

assert.equal(countSequence("trunk", [
  [0, null],
  [300, (p) => { p[11].y = 0.45; p[12].y = 0.45; }],
  [600, null],
]), 1, "trunk detector should count a bend-and-return cycle");

const smooth = Detector.smoother(0.5);
const first = pose(); first[11].z = 0.1;
const second = pose(); second[11].z = 0.3;
assert.equal(smooth(first)[11].z, 0.1);
assert.equal(smooth(second)[11].z, 0.2);

console.log("Champion detector smoke: PASS (9 mapped clips, 3 new movement counters)");
