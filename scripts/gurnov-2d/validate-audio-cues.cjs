#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const ALLOWED_FRAMES = new Set(["closed", "open", "wide"]);

function validate(payload) {
  const errors = [];
  const duration = payload?.audioDurationMs;
  const cues = payload?.cues;

  if (!Number.isFinite(duration) || !Number.isInteger(duration) || duration <= 0) {
    errors.push("audioDurationMs must be a finite positive integer");
  }
  if (!Array.isArray(cues)) {
    errors.push("cues must be an array");
    return errors;
  }

  let previousStart = -1;
  let previousEnd = 0;
  cues.forEach((cue, index) => {
    const prefix = `cues[${index}]`;
    const { startMs, endMs, mouthFrame } = cue ?? {};
    if (!Number.isInteger(startMs) || !Number.isFinite(startMs)) {
      errors.push(`${prefix}.startMs must be a finite integer`);
    }
    if (!Number.isInteger(endMs) || !Number.isFinite(endMs)) {
      errors.push(`${prefix}.endMs must be a finite integer`);
    }
    if (!Number.isInteger(startMs) || !Number.isInteger(endMs)) return;
    if (startMs < 0 || startMs >= endMs) {
      errors.push(`${prefix} must satisfy 0 <= startMs < endMs`);
    }
    if (startMs < previousStart) errors.push(`${prefix} is not ordered by startMs`);
    if (startMs < previousEnd) errors.push(`${prefix} overlaps the preceding cue`);
    if (Number.isInteger(duration) && endMs > duration) {
      errors.push(`${prefix}.endMs exceeds audioDurationMs`);
    }
    if (!ALLOWED_FRAMES.has(mouthFrame)) {
      errors.push(`${prefix}.mouthFrame must be closed, open, or wide`);
    }
    previousStart = startMs;
    previousEnd = endMs;
  });
  return errors;
}

function main() {
  const input = process.argv[2];
  if (!input) {
    process.stderr.write("Usage: node validate-audio-cues.cjs <cue-file.json>\\n");
    process.exitCode = 2;
    return;
  }
  let payload;
  try {
    payload = JSON.parse(fs.readFileSync(path.resolve(input), "utf8"));
  } catch (error) {
    process.stderr.write(`Invalid JSON input: ${error.message}\\n`);
    process.exitCode = 2;
    return;
  }
  const errors = validate(payload);
  if (errors.length) {
    process.stderr.write(`AUDIO_CUES_FAIL (${errors.length})\\n${errors.map(error => `- ${error}`).join("\\n")}\\n`);
    process.exitCode = 1;
    return;
  }
  process.stdout.write(`AUDIO_CUES_PASS: ${payload.cues.length} cues; duration ${payload.audioDurationMs} ms; uncovered intervals default to closed.\\n`);
}

if (require.main === module) main();
module.exports = { validate };
