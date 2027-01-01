import { readFile } from "node:fs/promises";

export function validateAudioMouthCues(track) {
  if (!track || typeof track !== "object" || Array.isArray(track)) {
    throw new TypeError("track must be an object");
  }
  const duration = track.audioDurationMs;
  if (!Number.isFinite(duration) || !Number.isInteger(duration) || duration <= 0) {
    throw new RangeError("audioDurationMs must be a finite positive integer");
  }
  if (!Array.isArray(track.cues)) throw new TypeError("cues must be an array");
  const allowed = new Set(["closed", "open", "wide"]);
  let previousEnd = 0;
  for (let index = 0; index < track.cues.length; index += 1) {
    const cue = track.cues[index];
    if (!cue || typeof cue !== "object") throw new TypeError(`cue ${index} must be an object`);
    const { startMs, endMs, mouthFrame } = cue;
    if (!Number.isInteger(startMs) || !Number.isInteger(endMs) || startMs < 0 || endMs <= startMs) {
      throw new RangeError(`cue ${index} must have integer bounds with 0 <= startMs < endMs`);
    }
    if (!allowed.has(mouthFrame)) throw new TypeError(`cue ${index} has unsupported mouthFrame`);
    if (startMs < previousEnd) throw new RangeError(`cue ${index} overlaps or is out of order`);
    if (endMs > duration) throw new RangeError(`cue ${index} exceeds audioDurationMs`);
    previousEnd = endMs;
  }
  return { valid: true, cueCount: track.cues.length, audioDurationMs: duration };
}

/**
 * Sample the mouth pose from the media element's currentTime (seconds).
 * Cue intervals are half-open [startMs, endMs); uncovered time is closed.
 * No wall-clock timer is created, so pause/seek/rate changes stay in sync.
 */
export function mouthFrameAtAudioTime(track, currentTimeSeconds) {
  validateAudioMouthCues(track);
  if (!Number.isFinite(currentTimeSeconds) || currentTimeSeconds < 0) {
    throw new RangeError("currentTimeSeconds must be a finite non-negative number");
  }
  const timeMs = currentTimeSeconds * 1000;
  if (timeMs >= track.audioDurationMs) return "closed";

  let low = 0;
  let high = track.cues.length - 1;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const cue = track.cues[middle];
    if (timeMs < cue.startMs) high = middle - 1;
    else if (timeMs >= cue.endMs) low = middle + 1;
    else return cue.mouthFrame;
  }
  return "closed";
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const path = process.argv[2];
  if (!path) {
    console.error("Usage: node audio-mouth-cues.mjs <track.json>");
    process.exitCode = 2;
  } else {
    try {
      const track = JSON.parse(await readFile(path, "utf8"));
      console.log("PASS", JSON.stringify(validateAudioMouthCues(track)));
    } catch (error) {
      console.error("FAIL", error.message);
      process.exitCode = 1;
    }
  }
}
