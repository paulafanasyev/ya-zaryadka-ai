import test from "node:test";
import assert from "node:assert/strict";
import { attachAudioMouthPlayback } from "./audio-mouth-playback.mjs";

class FakeAudio {
  constructor() {
    this.currentTime = 0;
    this.paused = true;
    this.ended = false;
    this.listeners = new Map();
  }
  addEventListener(type, listener) {
    const group = this.listeners.get(type) ?? new Set();
    group.add(listener);
    this.listeners.set(type, group);
  }
  removeEventListener(type, listener) {
    this.listeners.get(type)?.delete(listener);
  }
  emit(type) {
    for (const listener of this.listeners.get(type) ?? []) listener();
  }
}

function makeFrameScheduler() {
  let nextId = 1;
  const callbacks = new Map();
  return {
    requestFrame(callback) {
      const id = nextId++;
      callbacks.set(id, callback);
      return id;
    },
    cancelFrame(id) {
      callbacks.delete(id);
    },
    flush() {
      const pending = [...callbacks.entries()];
      callbacks.clear();
      for (const [, callback] of pending) callback();
    },
    get pendingCount() {
      return callbacks.size;
    }
  };
}

test("binds SVG mouth frames to playback, seek and pause state", () => {
  const audio = new FakeAudio();
  const attributes = new Map();
  const svgRoot = { setAttribute: (name, value) => attributes.set(name, value) };
  const track = {
    audioDurationMs: 1000,
    cues: [
      { startMs: 100, endMs: 240, mouthFrame: "open" },
      { startMs: 240, endMs: 400, mouthFrame: "wide" },
      { startMs: 600, endMs: 760, mouthFrame: "open" }
    ]
  };
  const scheduler = makeFrameScheduler();
  const detach = attachAudioMouthPlayback({
    audio,
    svgRoot,
    track,
    requestFrame: scheduler.requestFrame,
    cancelFrame: scheduler.cancelFrame
  });

  assert.equal(attributes.get("data-mouth-frame"), "closed");
  audio.paused = false;
  audio.currentTime = 0.12;
  audio.emit("playing");
  assert.equal(attributes.get("data-mouth-frame"), "open");
  assert.equal(scheduler.pendingCount, 1);

  audio.currentTime = 0.3;
  scheduler.flush();
  assert.equal(attributes.get("data-mouth-frame"), "wide");
  assert.equal(scheduler.pendingCount, 1);

  audio.currentTime = 0.65;
  audio.emit("seeking");
  assert.equal(attributes.get("data-mouth-frame"), "open");

  audio.paused = true;
  audio.emit("pause");
  assert.equal(attributes.get("data-mouth-frame"), "open");
  assert.equal(scheduler.pendingCount, 0);

  audio.currentTime = 0.5;
  audio.emit("seeked");
  assert.equal(attributes.get("data-mouth-frame"), "closed");
  assert.equal(scheduler.pendingCount, 0);

  detach();
  assert.equal([...audio.listeners.values()].every(group => group.size === 0), true);
});

test("closes the mouth at media end and cancels the animation loop", () => {
  const audio = new FakeAudio();
  const attributes = new Map();
  const svgRoot = { setAttribute: (name, value) => attributes.set(name, value) };
  const scheduler = makeFrameScheduler();
  const detach = attachAudioMouthPlayback({
    audio,
    svgRoot,
    track: {
      audioDurationMs: 500,
      cues: [{ startMs: 0, endMs: 500, mouthFrame: "open" }]
    },
    requestFrame: scheduler.requestFrame,
    cancelFrame: scheduler.cancelFrame
  });

  audio.paused = false;
  audio.emit("play");
  assert.equal(attributes.get("data-mouth-frame"), "open");
  assert.equal(scheduler.pendingCount, 1);

  audio.ended = true;
  audio.paused = true;
  audio.emit("ended");
  assert.equal(attributes.get("data-mouth-frame"), "closed");
  assert.equal(scheduler.pendingCount, 0);

  detach();
});
