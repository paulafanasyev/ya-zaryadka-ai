#!/usr/bin/env node
"use strict";

const assert = require("node:assert/strict");
const { validate } = require("./validate-audio-cues.cjs");

const valid = {
  audioDurationMs: 1200,
  cues: [
    { startMs: 100, endMs: 240, mouthFrame: "open" },
    { startMs: 310, endMs: 460, mouthFrame: "wide" },
    { startMs: 900, endMs: 1100, mouthFrame: "closed" },
  ],
};

function expectValid(name, payload) {
  assert.deepEqual(validate(payload), [], name);
}
function expectInvalid(name, payload, fragment) {
  const errors = validate(payload);
  assert(errors.some(error => error.includes(fragment)),
    `${name}: expected error containing "${fragment}", got ${JSON.stringify(errors)}`);
}

expectValid("gaps are allowed and default to closed", valid);
expectValid("empty cue list is valid for silent audio", {
  audioDurationMs: 500,
  cues: [],
});

expectInvalid("zero duration", { ...valid, audioDurationMs: 0 }, "audioDurationMs");
expectInvalid("fractional start", {
  audioDurationMs: 1200,
  cues: [{ startMs: 1.5, endMs: 10, mouthFrame: "open" }],
}, "startMs must be a finite integer");
expectInvalid("zero-length interval", {
  audioDurationMs: 1200,
  cues: [{ startMs: 10, endMs: 10, mouthFrame: "open" }],
}, "0 <= startMs < endMs");
expectInvalid("overlapping intervals", {
  audioDurationMs: 1200,
  cues: [
    { startMs: 10, endMs: 100, mouthFrame: "open" },
    { startMs: 90, endMs: 150, mouthFrame: "wide" },
  ],
}, "overlaps");
expectInvalid("unordered intervals", {
  audioDurationMs: 1200,
  cues: [
    { startMs: 200, endMs: 250, mouthFrame: "open" },
    { startMs: 100, endMs: 150, mouthFrame: "wide" },
  ],
}, "not ordered");
expectInvalid("cue beyond audio", {
  audioDurationMs: 1200,
  cues: [{ startMs: 1100, endMs: 1201, mouthFrame: "open" }],
}, "exceeds audioDurationMs");
expectInvalid("unknown mouth frame", {
  audioDurationMs: 1200,
  cues: [{ startMs: 10, endMs: 20, mouthFrame: "smile" }],
}, "must be closed, open, or wide");
expectInvalid("non-array cues", { audioDurationMs: 1200, cues: null }, "cues must be an array");

process.stdout.write("AUDIO_CUE_TESTS_PASS: 10 scenarios\n");
