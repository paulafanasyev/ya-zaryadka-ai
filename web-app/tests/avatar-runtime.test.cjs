/**
 * Перф- и поведенческие проверки цифрового аватара без браузера.
 *
 * Запуск: node --test web-app/tests/avatar-runtime.test.cjs
 *
 * Проверяет две вещи, которые легко сломать при правках avatar-stage.js:
 * 1) слияние статики держит бюджет draw call (≤ 40 в обычном режиме) и не
 *    раздувает число вершин;
 * 2) анимационный цикл работает на setTimeout (30 fps активный / 24 fps покой),
 *    полностью останавливается после 8 с простоя, будится setPose, отдаёт кадр
 *    в атрибут data-avatar-ready, слушает клавиатуру и корректно освобождает
 *    renderer, контекст и таймеры в dispose().
 *
 * Three.js, DOM и WebGL подменяются минимальными стабами: тест не требует
 * ни браузера, ни GPU, ни сети, ни npm install.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const WEB_APP = path.resolve(__dirname, "..");
const SOURCE = path.join(WEB_APP, "assets", "champions", "avatar-stage.js");
const SRC = fs.readFileSync(SOURCE, "utf8");

const MAX_DRAW_CALLS = 40;
const IDLE_STOP_MS = 8000;

// ---------------------------------------------------------------- source cuts
function sliceBetween(startMarker, endMarker) {
  const start = SRC.indexOf(startMarker);
  const end = SRC.indexOf(endMarker);
  assert.ok(start >= 0, `не найден маркер начала: ${startMarker}`);
  assert.ok(end > start, `не найден маркер конца: ${endMarker}`);
  return SRC.slice(start, end);
}
const HELPERS = sliceBetween("  const statusAt = new WeakMap();", "  function buildMannequin(");
const MANNEQUIN = sliceBetween("  function buildMannequin(", "  function create(canvas)");
const RUNTIME = sliceBetween("  const statusAt = new WeakMap();", "\n})();");
const PALETTE = /const PALETTE = Object\.freeze\(\{[\s\S]*?\n  \}\);/.exec(SRC);
assert.ok(PALETTE, "в модуле не найдена PALETTE");

// ------------------------------------------------------------------ THREE stub
function createThree(stats) {
  class Vec3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    setScalar(s) { this.x = this.y = this.z = s; return this; }
  }
  class Vec2 { constructor(x = 0, y = 0) { this.x = x; this.y = y; } }
  class Matrix4 { premultiply() { return this; } }
  class BufferAttribute {
    constructor(array, itemSize) { this.array = array; this.itemSize = itemSize; this.count = array.length / itemSize; }
  }
  class BufferGeometry {
    constructor() { this.attributes = {}; this.index = null; }
    setAttribute(name, attribute) { this.attributes[name] = attribute; return this; }
    setIndex(attribute) { this.index = attribute && attribute.array ? attribute.array : attribute; return this; }
    computeBoundingSphere() { return this; }
    computeVertexNormals() { return this; }
    dispose() { this.disposed = true; }
  }
  function makeGeometry(vertexCount, indexCount, hasUV = true) {
    const positions = new Float32Array(vertexCount * 3);
    const attributes = {
      position: {
        array: positions, itemSize: 3, count: vertexCount, needsUpdate: false,
        getX: (i) => positions[i * 3], getY: (i) => positions[i * 3 + 1], getZ: (i) => positions[i * 3 + 2],
        setX: (i, v) => { positions[i * 3] = v; }, setY: (i, v) => { positions[i * 3 + 1] = v; }, setZ: (i, v) => { positions[i * 3 + 2] = v; },
      },
      normal: { array: new Float32Array(vertexCount * 3), itemSize: 3, count: vertexCount },
    };
    if (hasUV) attributes.uv = { array: new Float32Array(vertexCount * 2), itemSize: 2, count: vertexCount };
    return {
      attributes,
      index: indexCount ? new Uint32Array(indexCount) : null,
      userData: {},
      clone() {
        const copy = makeGeometry(this.attributes.position.count, this.index ? this.index.length : 0, !!this.attributes.uv);
        for (const key of Object.keys(this.attributes)) copy.attributes[key].array.set(this.attributes[key].array);
        if (this.index) copy.index.set(this.index);
        copy.userData = { ...this.userData };
        return copy;
      },
      scale() { return this; },
      applyMatrix4() { return this; },
      computeBoundingSphere() { return this; },
      computeVertexNormals() { return this; },
      dispose() { this.disposed = true; },
    };
  }
  class Obj3 {
    constructor() {
      this.position = new Vec3(); this.rotation = new Vec3(); this.scale = new Vec3(1, 1, 1);
      this.children = []; this.visible = true; this.userData = {}; this.parent = null; this.matrix = new Matrix4();
    }
    add(child) { if (child) { child.parent = this; this.children.push(child); } return this; }
    remove(child) { const i = this.children.indexOf(child); if (i >= 0) this.children.splice(i, 1); if (child) child.parent = null; return this; }
    updateMatrix() { return this; }
    setScalar(s) { this.scale.set(s, s, s); return this; }
    lookAt() {}
    traverse(fn) { fn(this); for (const child of this.children) if (child.traverse) child.traverse(fn); }
  }
  class Group extends Obj3 {}
  class Scene extends Obj3 {}
  class Mesh extends Obj3 {
    constructor(geometry, material) { super(); this.geometry = geometry; this.material = material; this.isMesh = true; }
  }
  class Material { constructor(opts) { Object.assign(this, opts || {}); } dispose() { this.disposed = true; } }
  class Texture { constructor() { this.isTexture = true; } dispose() { this.disposed = true; } }
  class TextureLoader {
    load(url, onLoad) {
      const texture = new Texture();
      texture.url = url;
      stats.texturesLoaded.push(url);
      if (onLoad) onLoad(texture);
      return texture;
    }
  }
  class Shape { moveTo() {} bezierCurveTo() {} }
  class Curve { constructor(points) { this.points = points; } }
  class Clock {
    constructor() { this.startedAt = stats.now(); }
    getElapsedTime() { return (stats.now() - this.startedAt) / 1000; }
    getDelta() { const ago = this.startedAt; this.startedAt = stats.now(); return (stats.now() - ago) / 1000; }
  }
  function SphereGeometry(r, w = 32, h = 16) { return makeGeometry((w + 1) * (h + 1), w * h * 6); }
  function CapsuleGeometry(r, l, cs = 4, rs = 8) { return makeGeometry((cs + 1) * (rs + 1) * 2, cs * rs * 12); }
  function TubeGeometry(c, tubular = 8, r = 1, radial = 8) { return makeGeometry((tubular + 1) * (radial + 1), tubular * radial * 6); }
  function LatheGeometry(points, segments = 12) { return makeGeometry(points.length * (segments + 1), (points.length - 1) * segments * 6); }
  function CircleGeometry(r, segments = 32) { return makeGeometry(segments + 2, segments * 3); }
  function PlaneGeometry(w, h, sx = 1, sy = 1) { return makeGeometry((sx + 1) * (sy + 1), sx * sy * 6); }
  function ExtrudeGeometry(shape, opts = {}) { return makeGeometry((opts.curveSegments || 12) * 8, (opts.curveSegments || 12) * 24); }
  function CylinderGeometry(rt, rb, h, rs = 8, hs = 1) { return makeGeometry((rs + 1) * (hs + 1), rs * hs * 6); }
  function TorusGeometry(r, tube, rs = 8, ts = 12) { return makeGeometry((rs + 1) * (ts + 1), rs * ts * 6); }

  const THREE = {
    Mesh, Group, Scene, Clock, Matrix4, BufferAttribute, BufferGeometry,
    Vector3: Vec3, Vector2: Vec2, CatmullRomCurve3: Curve, Shape,
    MeshStandardMaterial: Material, MeshBasicMaterial: Material,
    CanvasTexture: Texture, TextureLoader,
    SphereGeometry, CapsuleGeometry, TubeGeometry, LatheGeometry, CircleGeometry,
    PlaneGeometry, ExtrudeGeometry, CylinderGeometry, TorusGeometry,
    HemisphereLight: class extends Obj3 {}, DirectionalLight: class extends Obj3 {},
    PerspectiveCamera: class {
      constructor(fov, aspect) { this.fov = fov; this.aspect = aspect; this.position = new Vec3(); }
      lookAt() {}
      updateProjectionMatrix() { this.projectionUpdates = (this.projectionUpdates || 0) + 1; }
    },
    WebGLRenderer: function (params) {
      this.canvas = params.canvas;
      this.capabilities = { getMaxAnisotropy: () => 16 };
      this.setPixelRatio = (value) => { stats.pixelRatio = value; };
      this.getPixelRatio = () => stats.pixelRatio;
      this.setSize = () => { stats.sizeCalls++; };
      this.setClearColor = () => {};
      this.render = () => { stats.renders++; };
      this.dispose = () => { stats.rendererDisposed = true; };
      this.forceContextLoss = () => { stats.contextLost = true; };
      this.outputColorSpace = "";
    },
    SRGBColorSpace: "srgb", LinearMipmapLinearFilter: 1008, DoubleSide: 2,
  };
  return THREE;
}

// -------------------------------------------------------------------- DOM stub
function createDom(stats) {
  const statusElement = { textContent: "" };
  class FakeCanvas {
    constructor() {
      this.dataset = { championAvatar: "", avatarView: "portrait", avatarInteractive: "true", status: "championAvatarStatus" };
      this.width = 300; this.height = 150;
      this.clientWidth = 360; this.clientHeight = 480;
      this.isConnected = true; this.hidden = false; this.tabIndex = -1;
      this.attributes = {};
      this.listeners = {};
      this.classList = { add() {}, remove() {} };
    }
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); }
    removeEventListener(type, fn) { const list = this.listeners[type] || []; const i = list.indexOf(fn); if (i >= 0) list.splice(i, 1); }
    dispatch(type, event) { for (const fn of this.listeners[type] || []) fn(event); }
    setAttribute(name, value) { this.attributes[name] = value; }
    hasAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attributes, name); }
    removeAttribute(name) { delete this.attributes[name]; }
    getBoundingClientRect() { return { width: 360, height: 480, top: 10, bottom: 490, left: 10, right: 370 }; }
  }
  const canvases = [new FakeCanvas()];
  const mainRoot = new (class extends Object { constructor() { super(); this.children = []; this.traverse = (fn) => fn(this); } })();
  mainRoot.children = [];
  const ctx2d = new Proxy({}, { get: () => () => {}, set: () => true });
  const documentStub = {
    hidden: false,
    currentScript: { src: "https://example.test/web-app/assets/champions/avatar-stage.js" },
    getElementById: (id) => (id === "championAvatarStatus" ? statusElement : id === "main" ? mainRoot : null),
    querySelector: () => canvases[0],
    querySelectorAll: (selector) => (String(selector).includes("canvas[data-champion-avatar]") ? canvases.filter((canvas) => canvas.isConnected) : []),
    createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx2d }),
    addEventListener() {}, removeEventListener() {},
  };
  const windowStub = {
    innerWidth: 390, innerHeight: 844, devicePixelRatio: 3,
    addEventListener() {}, removeEventListener() {},
    matchMedia: () => ({ matches: stats.reduceMotion === true }),
  };
  return { statusElement, canvases, mainRoot, documentStub, windowStub };
}

function createObservers() {
  function IntersectionObserverStub(callback) { this.callback = callback; }
  IntersectionObserverStub.prototype.observe = function () { this.callback([{ isIntersecting: true }]); };
  IntersectionObserverStub.prototype.disconnect = function () { this.disconnected = true; };
  function ResizeObserverStub(callback) { this.callback = callback; }
  ResizeObserverStub.prototype.observe = function () {};
  ResizeObserverStub.prototype.disconnect = function () { this.disconnected = true; };
  function MutationObserverStub(callback) { this.callback = callback; }
  MutationObserverStub.prototype.observe = function () {};
  return { IntersectionObserverStub, ResizeObserverStub, MutationObserverStub };
}

// =============================================================== 1. draw calls
test("слияние статики: draw call ≤ 40, вершины не растут", () => {
  const stats = { now: () => 0, texturesLoaded: [] };
  const THREE = createThree(stats);

  function build(merge) {
    const owned = { textures: new Set(), geometries: new Set(), cancelled: false, maxAnisotropy: 4 };
    const body = `
      ${PALETTE[0]}
      const ASSET_BASE = "assets/champions/gurny/";
      ${HELPERS}
      ${MANNEQUIN}
      const owned = { textures: new Set(), geometries: new Set(), cancelled: false, maxAnisotropy: 4 };
      const scene = new THREE.Scene();
      const rig = buildMannequin(scene, owned);
      if (${merge}) {
        collectOwned(scene, owned);
        mergeStaticMeshes(scene, new Set([rig.root, rig.body, rig.head, rig.faceDetails,
          rig.leftArm, rig.rightArm, rig.leftElbow, rig.rightElbow,
          rig.leftLeg, rig.rightLeg, rig.leftKnee, rig.rightKnee,
          rig.leftAnkle, rig.rightAnkle]), owned);
      }
      function draws(faceDetailsVisible) {
        rig.faceDetails.visible = faceDetailsVisible;
        let calls = 0, vertices = 0, meshes = 0;
        scene.traverse((node) => {
          if (!node.isMesh) return;
          meshes++;
          let visible = true;
          for (let up = node; up; up = up.parent) if (up.visible === false) { visible = false; break; }
          if (!visible) return;
          calls++;
          vertices += node.geometry.attributes.position.count;
        });
        return { calls, vertices, meshes };
      }
      return { normal: draws(false), fallback: draws(true), ownedTextures: owned.textures.size };
    `;
    const factory = new Function("THREE", "document", "window", body);
    const dom = createDom(stats);
    return factory(THREE, dom.documentStub, dom.windowStub);
  }

  const before = build(false);
  const after = build(true);

  assert.ok(after.normal.calls <= MAX_DRAW_CALLS,
    `draw call в обычном режиме ${after.normal.calls} > ${MAX_DRAW_CALLS}`);
  assert.ok(after.normal.calls < before.normal.calls,
    `слияние не уменьшило draw call: ${before.normal.calls} → ${after.normal.calls}`);
  assert.ok(after.fallback.calls < before.fallback.calls,
    `слияние не уменьшило draw call в фолбэке: ${before.fallback.calls} → ${after.fallback.calls}`);
  assert.equal(after.normal.vertices, before.normal.vertices,
    "слияние изменило число вершин — должен сохраняться индексный буфер");
  assert.equal(after.fallback.vertices, before.fallback.vertices,
    "слияние изменило число вершин в режиме фолбэка");
  assert.ok(after.normal.meshes < before.normal.meshes,
    `мешей стало ${after.normal.meshes} из ${before.normal.meshes}`);
  // Регрессия likeness-seam: блок-аут лица сливался в общий меш, и скрытие по
  // факту загрузки фото-декали переставало снимать процедурное лицо с экрана.
  const hiddenByDecalBefore = before.fallback.calls - before.normal.calls;
  const hiddenByDecalAfter = after.fallback.calls - after.normal.calls;
  assert.ok(hiddenByDecalBefore >= 30, `блок-аут слишком мал: ${hiddenByDecalBefore} мешей`);
  assert.ok(hiddenByDecalAfter >= hiddenByDecalBefore * 0.9,
    `после merge скрытие блок-аута снимает ${hiddenByDecalAfter} draw из ${hiddenByDecalBefore}: поддерево нельзя сливать`);
});

// ================================================================= 2. runtime
function bootRuntime(options = {}) {
  const stats = {
    renders: 0, rendererDisposed: false, contextLost: false, sizeCalls: 0,
    pixelRatio: 0, texturesLoaded: [], reduceMotion: options.reduceMotion === true,
  };
  let now = 1000;
  let nextId = 1;
  const timers = new Map();
  stats.now = () => now;
  function setTimeoutFake(fn, delay) {
    const id = nextId++;
    timers.set(id, { fn, at: now + Math.max(0, delay || 0) });
    return id;
  }
  function clearTimeoutFake(id) { timers.delete(id); }
  function pending() { return timers.size; }
  function advance(ms) {
    const target = now + ms;
    let guard = 0;
    while (guard++ < 20000) {
      let next = null;
      for (const [id, item] of timers) {
        if (item.at <= target && (!next || item.at < next.item.at)) next = { id, item };
      }
      if (!next) break;
      timers.delete(next.id);
      now = next.item.at;
      next.item.fn();
    }
    now = target;
  }

  const THREE = createThree(stats);
  const dom = createDom(stats);
  const observers = createObservers();
  const rafQueue = [];
  const performanceStub = { now: () => now };

  const prelude = `
    const mounted = new WeakMap();
    const active = new Map();
    const failed = new WeakSet();
    const AVATAR_PROFILE = "gurny-photo-reference-v12";
    const ASSET_BASE = "assets/champions/gurny/";
    const FACE_UV = Object.freeze({ u0: 0.16, u1: 0.84, v0: 0.22, v1: 0.84 });
    ${PALETTE[0]}
    const POSE_LABELS = { neck: "наклоны головы", twist: "повороты корпуса", trunk: "наклоны корпуса", squat: "приседания", toes: "наклоны к носкам" };
  `;
  const factory = new Function(
    "THREE", "document", "window", "performance",
    "setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame",
    "MutationObserver", "IntersectionObserver", "ResizeObserver",
    `${prelude}\n${RUNTIME}`
  );
  factory(
    THREE, dom.documentStub, dom.windowStub, performanceStub,
    setTimeoutFake, clearTimeoutFake,
    (fn) => { rafQueue.push(fn); return rafQueue.length; }, () => {},
    observers.MutationObserverStub, observers.IntersectionObserverStub, observers.ResizeObserverStub
  );

  return {
    stats, dom, advance, pending,
    flushRaf() { while (rafQueue.length) rafQueue.shift()(); },
    api() { return dom.windowStub.YZChampionAvatar; },
    canvas() { return dom.canvases[0]; },
    status() { return dom.statusElement; },
  };
}

test("цикл анимации: 30 fps активный, 24 fps покой, стоп после 8 с, пробуждение setPose", () => {
  const app = bootRuntime();
  app.flushRaf();
  app.advance(0);
  assert.ok(app.stats.renders >= 1, "первый кадр не отрисован");
  assert.equal(app.canvas().dataset.avatarReady, "true", "data-avatar-ready не выставлен");
  assert.match(app.status().textContent, /готов/, "статус готовности не обновлён");
  assert.ok(Math.abs(app.stats.pixelRatio - 1.5) < 1e-6, `DPR ${app.stats.pixelRatio} вместо 1.5`);

  const activeFrom = app.stats.renders;
  app.advance(1000);
  const activeFrames = app.stats.renders - activeFrom;
  assert.ok(activeFrames >= 26 && activeFrames <= 32, `активный режим ${activeFrames} fps вместо ~30`);

  const idleFrom = app.stats.renders;
  app.advance(3000);
  const idleFrames = app.stats.renders - idleFrom;
  assert.ok(idleFrames >= 60 && idleFrames <= 80, `покой ${idleFrames} кадров за 3 с вместо ~72`);

  app.advance(IDLE_STOP_MS + 1000);
  const frozen = app.stats.renders;
  assert.equal(app.pending(), 0, "после простоя остались таймеры");
  app.advance(3000);
  assert.equal(app.stats.renders, frozen, "цикл продолжил рисовать после остановки");

  app.api().setPose(null, "squat");
  app.advance(400);
  assert.ok(app.stats.renders > frozen, "setPose не разбудил цикл");
});

test("клавиатура, статус без спама и dispose", () => {
  const app = bootRuntime();
  app.flushRaf();
  app.advance(0);
  assert.equal(app.canvas().tabIndex, 0, "canvas не получил tabindex=0");

  const key = (value) => ({ key: value, preventDefault() {}, altKey: false, ctrlKey: false, metaKey: false });
  const yawBefore = app.canvas().dataset.avatarYaw;
  app.canvas().dispatch("keydown", key("ArrowRight"));
  assert.notEqual(app.canvas().dataset.avatarYaw, yawBefore, "стрелка не вращает модель");
  app.canvas().dispatch("keydown", key("0"));
  assert.equal(Number(app.canvas().dataset.avatarYaw), 0, "«0» не сбрасывает ракурс");

  // role="status" не должен обновляться на каждую позу
  let announcements = 0;
  let last = app.status().textContent;
  Object.defineProperty(app.status(), "textContent", {
    configurable: true,
    get() { return last; },
    set(value) { last = value; announcements++; },
  });
  for (const pose of ["neck", "twist", "trunk", "squat", "toes"]) app.api().setPose(null, pose);
  assert.ok(announcements <= 1, `role="status" обновился ${announcements} раз за 5 смен позы`);

  app.canvas().isConnected = false;
  app.api().refresh();
  assert.equal(app.stats.rendererDisposed, true, "renderer.dispose не вызван");
  assert.equal(app.stats.contextLost, true, "WebGL-контекст не освобождён");
  assert.equal(app.pending(), 0, "после dispose остались таймеры");
  assert.equal((app.canvas().listeners.keydown || []).length, 0, "keydown не снят в dispose");
});

test("уважение prefers-reduced-motion: без непрерывного цикла", () => {
  const app = bootRuntime({ reduceMotion: true });
  app.flushRaf();
  app.advance(0);
  assert.ok(app.stats.renders >= 1, "reduced-motion: первый кадр не отрисован");
  const frozen = app.stats.renders;
  app.advance(2000);
  assert.equal(app.stats.renders, frozen, "reduced-motion продолжил анимацию");
});
