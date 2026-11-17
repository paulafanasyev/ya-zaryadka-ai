export function validateRig(skeleton) {
  if (!skeleton || !skeleton.canvas || !Array.isArray(skeleton.layers)) {
    throw new TypeError("Rig must define canvas and layers");
  }
  if (!(skeleton.canvas.width > 0) || !(skeleton.canvas.height > 0)) {
    throw new TypeError("Canvas dimensions must be positive");
  }
  const byId = new Map();
  for (const layer of skeleton.layers) {
    if (!layer || typeof layer.id !== "string" || !layer.id) {
      throw new TypeError("Every layer needs a non-empty id");
    }
    if (byId.has(layer.id)) throw new TypeError("Duplicate layer id: " + layer.id);
    if (typeof layer.file !== "string" || !layer.file) {
      throw new TypeError("Layer " + layer.id + " needs a file");
    }
    if (!Array.isArray(layer.pivot) || layer.pivot.length !== 2 ||
        !layer.pivot.every(Number.isFinite)) {
      throw new TypeError("Layer " + layer.id + " has an invalid pivot");
    }
    byId.set(layer.id, layer);
  }
  for (const layer of skeleton.layers) {
    const parent = layer.parent || "root";
    if (parent !== "root" && !byId.has(parent)) {
      throw new TypeError("Missing parent " + parent + " for " + layer.id);
    }
    if (parent === layer.id) throw new TypeError("Layer cannot parent itself: " + layer.id);
    const seen = new Set([layer.id]);
    let cursor = parent;
    while (cursor !== "root") {
      if (seen.has(cursor)) throw new TypeError("Cycle in rig hierarchy at " + cursor);
      seen.add(cursor);
      const node = byId.get(cursor);
      if (!node) break;
      cursor = node.parent || "root";
    }
  }
  return skeleton;
}

export function validateMotionSet(motionSet, skeleton) {
  if (!motionSet || !motionSet.motions || typeof motionSet.motions !== "object") {
    throw new TypeError("Motion set must contain a motions object");
  }
  const ids = new Set((skeleton?.layers || []).map(layer => layer.id));
  for (const [name, motion] of Object.entries(motionSet.motions)) {
    if (!(motion.durationMs > 0) || !Array.isArray(motion.keyframes) || motion.keyframes.length < 2) {
      throw new TypeError("Invalid motion definition: " + name);
    }
    let previous = -1;
    for (const frame of motion.keyframes) {
      if (!Number.isFinite(frame.at) || frame.at < 0 || frame.at > 1 || frame.at < previous) {
        throw new TypeError("Invalid keyframe order in motion: " + name);
      }
      if (!frame.angles || typeof frame.angles !== "object") {
        throw new TypeError("Keyframe angles missing in motion: " + name);
      }
      for (const [id, angle] of Object.entries(frame.angles)) {
        if (!ids.has(id)) throw new TypeError("Unknown layer " + id + " in motion " + name);
        if (!Number.isFinite(angle)) throw new TypeError("Non-finite angle for " + id);
      }
      previous = frame.at;
    }
    if (motion.keyframes[0].at !== 0 || motion.keyframes[motion.keyframes.length - 1].at !== 1) {
      throw new TypeError("Motion " + name + " must start at 0 and end at 1");
    }
  }
  return motionSet;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function smoothstep(value) {
  const t = clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
}

export function blendAngles(fromAngles, toAngles, progress) {
  const p = smoothstep(progress);
  const ids = new Set([
    ...Object.keys(fromAngles || {}),
    ...Object.keys(toAngles || {})
  ]);
  const result = {};
  for (const id of ids) {
    const from = Number.isFinite(fromAngles?.[id]) ? fromAngles[id] : 0;
    const to = Number.isFinite(toAngles?.[id]) ? toAngles[id] : 0;
    result[id] = from + (to - from) * p;
  }
  return result;
}

export function sampleMotion(motion, elapsedMs, loop = motion.loop) {
  const duration = motion.durationMs;
  const localTime = loop
    ? ((elapsedMs % duration) + duration) % duration
    : clamp(elapsedMs, 0, duration);
  const t = localTime / duration;
  const frames = motion.keyframes;
  let left = frames[0];
  let right = frames[frames.length - 1];

  if (t <= frames[0].at) return { ...frames[0].angles };
  if (t >= frames[frames.length - 1].at) return { ...frames[frames.length - 1].angles };

  for (let index = 0; index < frames.length - 1; index += 1) {
    if (t >= frames[index].at && t <= frames[index + 1].at) {
      left = frames[index];
      right = frames[index + 1];
      break;
    }
  }
  const span = right.at - left.at;
  const progress = span === 0 ? 1 : smoothstep((t - left.at) / span);
  return blendAngles(left.angles, right.angles, progress);
}

export class GurnovPuppetRuntime {
  constructor(options) {
    if (!options || !options.canvas) throw new TypeError("A canvas element is required");
    this.canvas = options.canvas;
    this.context = this.canvas.getContext("2d");
    if (!this.context) throw new Error("Canvas 2D context is unavailable");
    this.skeleton = validateRig(options.skeleton);
    this.motionSet = validateMotionSet(options.motionSet, this.skeleton);
    this.assetBase = options.assetBase || document.baseURI;
    this.images = new Map();
    this.children = new Map([["root", []]]);
    this.currentAngles = {};
    this.activeMotion = null;
    this.elapsedMs = 0;
    this.blendFrom = {};
    this.blendMs = 0;
    this.blendElapsedMs = 0;
    this.loop = true;
    this.loaded = false;
    this.running = false;
    this.lastTimestamp = null;
    this.frameHandle = null;
    this.tick = this.tick.bind(this);

    for (const layer of this.skeleton.layers) {
      const parent = layer.parent || "root";
      if (!this.children.has(parent)) this.children.set(parent, []);
      this.children.get(parent).push(layer);
      if (!this.children.has(layer.id)) this.children.set(layer.id, []);
    }
    for (const list of this.children.values()) {
      list.sort((a, b) => (a.z ?? 0) - (b.z ?? 0));
    }
    this.canvas.width = this.skeleton.canvas.width;
    this.canvas.height = this.skeleton.canvas.height;
  }

  async load() {
    const jobs = this.skeleton.layers.map(layer => new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => {
        this.images.set(layer.id, image);
        resolve();
      };
      image.onerror = () => reject(new Error("Could not load layer image: " + layer.file));
      image.src = new URL(layer.file, this.assetBase).href;
    }));
    await Promise.all(jobs);
    this.loaded = true;
    this.render();
    return this;
  }

  play(name, options = {}) {
    const motion = this.motionSet.motions[name];
    if (!motion) throw new Error("Unknown motion: " + name);
    this.blendFrom = { ...this.currentAngles };
    this.activeMotion = motion;
    this.elapsedMs = 0;
    this.blendMs = Math.max(0, options.crossFadeMs ?? 420);
    this.blendElapsedMs = 0;
    this.loop = options.loop ?? motion.loop ?? true;
    if (this.blendMs === 0) this.currentAngles = sampleMotion(motion, 0, this.loop);
    this.render();
    return this;
  }

  start(name, options = {}) {
    if (name) this.play(name, options);
    if (!this.activeMotion) throw new Error("Call play(name) before start()");
    if (!this.loaded) throw new Error("Call load() before start()");
    if (!this.running) {
      this.running = true;
      this.lastTimestamp = null;
      this.frameHandle = requestAnimationFrame(this.tick);
    }
    return this;
  }

  stop() {
    this.running = false;
    if (this.frameHandle !== null && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(this.frameHandle);
    }
    this.frameHandle = null;
    this.lastTimestamp = null;
    return this;
  }

  tick(timestamp) {
    if (!this.running) return;
    if (this.lastTimestamp === null) this.lastTimestamp = timestamp;
    const delta = clamp(timestamp - this.lastTimestamp, 0, 80);
    this.lastTimestamp = timestamp;
    this.elapsedMs += delta;
    const target = sampleMotion(this.activeMotion, this.elapsedMs, this.loop);
    if (this.blendElapsedMs < this.blendMs) {
      this.blendElapsedMs = Math.min(this.blendMs, this.blendElapsedMs + delta);
      this.currentAngles = blendAngles(
        this.blendFrom,
        target,
        this.blendElapsedMs / this.blendMs
      );
    } else {
      this.currentAngles = target;
    }
    this.render();
    this.frameHandle = requestAnimationFrame(this.tick);
  }

  drawLayer(layer) {
    const context = this.context;
    const pivot = layer.pivot;
    const angle = (this.currentAngles[layer.id] || 0) * Math.PI / 180;
    context.save();
    context.translate(pivot[0], pivot[1]);
    context.rotate(angle);
    context.translate(-pivot[0], -pivot[1]);
    const image = this.images.get(layer.id);
    if (image) context.drawImage(image, 0, 0, this.canvas.width, this.canvas.height);
    for (const child of this.children.get(layer.id) || []) this.drawLayer(child);
    context.restore();
  }

  render() {
    if (!this.loaded) return;
    this.context.setTransform(1, 0, 0, 1, 0, 0);
    this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);
    for (const layer of this.children.get("root") || []) this.drawLayer(layer);
  }

  destroy() {
    this.stop();
    this.images.clear();
    this.children.clear();
    this.loaded = false;
  }
}
