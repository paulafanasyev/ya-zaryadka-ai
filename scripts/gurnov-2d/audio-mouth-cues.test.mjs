import test from "node:test";
import assert from "node:assert/strict";
import { mouthFrameAtAudioTime, validateAudioMouthCues } from "./audio-mouth-cues.mjs";

test("accepts ordered non-overlapping cues within the source audio duration", () => {
  assert.deepEqual(
    validateAudioMouthCues({ audioDurationMs: 1200, cues: [
      { startMs: 80, endMs: 180, mouthFrame: "open" },
      { startMs: 300, endMs: 420, mouthFrame: "wide" },
      { startMs: 900, endMs: 980, mouthFrame: "closed" }
    ] }),
    { valid: true, cueCount: 3, audioDurationMs: 1200 }
  );
});

test("rejects invalid audio duration and missing cue arrays", () => {
  assert.throws(() => validateAudioMouthCues({ audioDurationMs: 0, cues: [] }), /audioDurationMs/);
  assert.throws(() => validateAudioMouthCues({ audioDurationMs: 100 }), /cues/);
});

test("rejects malformed bounds, unsupported frames, overlap, ordering and out-of-range cues", () => {
  const duration = 1000;
  const invalidTracks = [
    { audioDurationMs: duration, cues: [{ startMs: -1, endMs: 10, mouthFrame: "open" }] },
    { audioDurationMs: duration, cues: [{ startMs: 10, endMs: 10, mouthFrame: "open" }] },
    { audioDurationMs: duration, cues: [{ startMs: 10.5, endMs: 20, mouthFrame: "open" }] },
    { audioDurationMs: duration, cues: [{ startMs: 10, endMs: 20, mouthFrame: "smile" }] },
    { audioDurationMs: duration, cues: [
      { startMs: 10, endMs: 40, mouthFrame: "open" },
      { startMs: 39, endMs: 50, mouthFrame: "wide" }
    ] },
    { audioDurationMs: duration, cues: [
      { startMs: 50, endMs: 70, mouthFrame: "open" },
      { startMs: 20, endMs: 30, mouthFrame: "wide" }
    ] },
    { audioDurationMs: duration, cues: [{ startMs: 990, endMs: 1001, mouthFrame: "open" }] }
  ];
  for (const track of invalidTracks) assert.throws(() => validateAudioMouthCues(track));
});

test("rejects non-integer and non-finite audio durations", () => {
  for (const audioDurationMs of [0, -1, 100.5, Infinity, NaN]) {
    assert.throws(
      () => validateAudioMouthCues({ audioDurationMs, cues: [] }),
      /audioDurationMs must be a finite positive integer/
    );
  }
});

test("samples half-open cue boundaries and defaults gaps and the ended track to closed", () => {
  const track = {
    audioDurationMs: 1000,
    cues: [
      { startMs: 100, endMs: 200, mouthFrame: "open" },
      { startMs: 200, endMs: 350, mouthFrame: "wide" },
      { startMs: 600, endMs: 700, mouthFrame: "open" }
    ]
  };
  assert.equal(mouthFrameAtAudioTime(track, 0), "closed");
  assert.equal(mouthFrameAtAudioTime(track, 0.1), "open");
  assert.equal(mouthFrameAtAudioTime(track, 0.2), "wide");
  assert.equal(mouthFrameAtAudioTime(track, 0.35), "closed");
  assert.equal(mouthFrameAtAudioTime(track, 0.6), "open");
  assert.equal(mouthFrameAtAudioTime(track, 0.7), "closed");
  assert.equal(mouthFrameAtAudioTime(track, 1), "closed");
});

test("rejects invalid audio clock samples", () => {
  const track = { audioDurationMs: 1000, cues: [] };
  for (const currentTimeSeconds of [-0.01, Infinity, NaN]) {
    assert.throws(
      () => mouthFrameAtAudioTime(track, currentTimeSeconds),
      /currentTimeSeconds must be a finite non-negative number/
    );
  }
});
