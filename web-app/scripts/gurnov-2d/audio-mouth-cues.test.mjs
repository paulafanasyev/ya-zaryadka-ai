import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { validate } = require("../../../scripts/gurnov-2d/validate-audio-cues.cjs");

const valid = {
  audioDurationMs: 1200,
  cues: [
    { startMs: 100, endMs: 240, mouthFrame: "open" },
    { startMs: 310, endMs: 460, mouthFrame: "wide" },
    { startMs: 900, endMs: 1100, mouthFrame: "closed" },
  ],
};

test("accepts ordered non-overlapping cues and silent gaps", () => {
  assert.deepEqual(validate(valid), []);
});

test("accepts an empty cue track for silent audio", () => {
  assert.deepEqual(validate({ audioDurationMs: 500, cues: [] }), []);
});

test("rejects invalid audio duration", () => {
  assert(validate({ ...valid, audioDurationMs: 0 }).some(x => x.includes("audioDurationMs")));
});

test("rejects fractional timestamps", () => {
  assert(validate({ audioDurationMs: 100, cues: [{ startMs: 1.5, endMs: 10, mouthFrame: "open" }] })
    .some(x => x.includes("startMs must be a finite integer")));
});

test("rejects zero-length intervals", () => {
  assert(validate({ audioDurationMs: 100, cues: [{ startMs: 10, endMs: 10, mouthFrame: "open" }] })
    .some(x => x.includes("0 <= startMs < endMs")));
});

test("rejects overlapping intervals", () => {
  assert(validate({ audioDurationMs: 200, cues: [
    { startMs: 10, endMs: 100, mouthFrame: "open" },
    { startMs: 90, endMs: 150, mouthFrame: "wide" },
  ] }).some(x => x.includes("overlaps")));
});

test("rejects unordered intervals", () => {
  assert(validate({ audioDurationMs: 300, cues: [
    { startMs: 200, endMs: 250, mouthFrame: "open" },
    { startMs: 100, endMs: 150, mouthFrame: "wide" },
  ] }).some(x => x.includes("not ordered")));
});

test("rejects cues extending beyond audio", () => {
  assert(validate({ audioDurationMs: 100, cues: [{ startMs: 90, endMs: 101, mouthFrame: "open" }] })
    .some(x => x.includes("exceeds audioDurationMs")));
});

test("rejects unsupported mouth frames", () => {
  assert(validate({ audioDurationMs: 100, cues: [{ startMs: 10, endMs: 20, mouthFrame: "smile" }] })
    .some(x => x.includes("must be closed, open, or wide")));
});

test("rejects non-array cue tracks", () => {
  assert(validate({ audioDurationMs: 100, cues: null }).some(x => x.includes("cues must be an array")));
});

test("rejects null cue entries without throwing", () => {
  const errors = validate({ audioDurationMs: 100, cues: [null] });
  assert(errors.some(x => x.includes("cues[0].startMs")));
  assert(errors.some(x => x.includes("cues[0].endMs")));
  assert(errors.some(x => x.includes("cues[0].mouthFrame")));
});

test("rejects negative cue start and cue end beyond audio", () => {
  const errors = validate({
    audioDurationMs: 100,
    cues: [{ startMs: -1, endMs: 101, mouthFrame: "open" }],
  });
  assert(errors.some(x => x.includes("0 <= startMs < endMs")));
  assert(errors.some(x => x.includes("exceeds audioDurationMs")));
});

test("accepts cues that exactly cover audio boundaries and touch at half-open edges", () => {
  const payload = {
    audioDurationMs: 100,
    cues: [
      { startMs: 0, endMs: 40, mouthFrame: "open" },
      { startMs: 40, endMs: 100, mouthFrame: "wide" },
    ],
  };
  assert.deepEqual(validate(payload), []);
});

test("rejects non-integer and non-finite end timestamps", () => {
  const fractional = validate({
    audioDurationMs: 100,
    cues: [{ startMs: 10, endMs: 20.5, mouthFrame: "open" }],
  });
  assert(fractional.some(x => x.includes("endMs must be a finite integer")));

  const infinite = validate({
    audioDurationMs: 100,
    cues: [{ startMs: 10, endMs: Infinity, mouthFrame: "open" }],
  });
  assert(infinite.some(x => x.includes("endMs must be a finite integer")));
});

test("rejects primitive and array cue entries without throwing", () => {
  for (const cue of [0, "open", true, []]) {
    const errors = validate({ audioDurationMs: 100, cues: [cue] });
    assert(errors.some(x => x.includes("cues[0].startMs")));
    assert(errors.some(x => x.includes("cues[0].endMs")));
    assert(errors.some(x => x.includes("cues[0].mouthFrame")));
  }
});

test("rejects non-integer, non-finite, and non-positive audio durations", () => {
  for (const audioDurationMs of [0, -1, 100.5, Infinity, NaN]) {
    const errors = validate({ audioDurationMs, cues: [] });
    assert(errors.some(x => x.includes("audioDurationMs must be a finite positive integer")),
      `expected invalid duration to be rejected: ${String(audioDurationMs)}`);
  }
});
