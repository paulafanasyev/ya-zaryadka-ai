/* Gurnov 2D SVG puppet runtime v1.9.0 — vector-only, no sprite/video dependencies. */
(() => {
  'use strict';
  const PARENTS = {
    pelvis: null,
    torso: 'pelvis',
    neck: 'torso', head: 'neck',
    arm_left_upper: 'torso', arm_right_upper: 'torso',
    arm_left_forearm: 'arm_left_upper', arm_right_forearm: 'arm_right_upper',
    hand_left: 'arm_left_forearm', hand_right: 'arm_right_forearm',
    leg_left_thigh: 'pelvis', leg_right_thigh: 'pelvis',
    leg_left_shin: 'leg_left_thigh', leg_right_shin: 'leg_right_thigh',
    foot_left: 'leg_left_shin', foot_right: 'leg_right_shin',
    static_detail: null
  };
  const POSES = {
    neutral: {},
    presenter: { arm_left_upper: 8, arm_left_forearm: -10, hand_left: -4, arm_right_upper: -4 },
    neck_left: { neck: -7, head: -3 },
    neck_right: { neck: 7, head: 3 },
    twist_left: { torso: -7, arm_left_upper: 50, arm_right_upper: -50 },
    twist_right: { torso: 7, arm_left_upper: 50, arm_right_upper: -50 },
    squat_half: { leg_left_thigh: 8, leg_right_thigh: -8, leg_left_shin: -12, leg_right_shin: 12, torso: -2 },
    trunk_forward: { torso: -15, neck: 4, head: 7 },
    trunk_forward_soft: { torso: -10, neck: 2, head: 4 },
    arms_out: { arm_left_upper: 50, arm_right_upper: -50 },
    arms_high_v: { arm_left_upper: 80, arm_left_forearm: 12, arm_right_upper: -80, arm_right_forearm: -12 },
    arms_up: { arm_left_upper: 110, arm_left_forearm: 20, arm_right_upper: -110, arm_right_forearm: -20 },
    arms_high_v_release: { arm_left_upper: 76, arm_left_forearm: 14, arm_right_upper: -76, arm_right_forearm: -14 },
    arms_down_soft: { arm_left_upper: 25, arm_right_upper: -25 },
    march_left: { leg_left_thigh: 32, leg_left_shin: -32, foot_left: 0, arm_left_upper: -16, arm_right_upper: 16 },
    march_right: { leg_right_thigh: -32, leg_right_shin: 32, foot_right: 0, arm_left_upper: 16, arm_right_upper: -16 },
    squat: { leg_left_thigh: 15, leg_right_thigh: -15, leg_left_shin: -22, leg_right_shin: 22, torso: -3 },
    bend_left: { torso: -9, neck: 3, head: 6 },
    bend_right: { torso: 9, neck: -3, head: -6 },
    shoulder_roll: { arm_left_upper: 22, arm_left_forearm: -16, arm_right_upper: -22, arm_right_forearm: 16 }
  };
  const REQUIRED = Object.keys(PARENTS);
  // Runtime guardrails: keep user- or AI-authored poses inside the same safe
  // articulation envelope used by the reviewed choreography presets.
  const JOINT_LIMITS = {
    pelvis: 10, torso: 18, neck: 10, head: 12,
    arm_left_upper: 110, arm_right_upper: 110,
    arm_left_forearm: 25, arm_right_forearm: 25,
    hand_left: 15, hand_right: 15,
    leg_left_thigh: 35, leg_right_thigh: 35,
    leg_left_shin: 35, leg_right_shin: 35,
    foot_left: 15, foot_right: 15, static_detail: 0
  };
  let doc = null, nodes = new Map(), pivots = new Map(), current = {}, raf = 0, sequenceToken = 0;
  let activePoseResolve = null, activeAnimation = null;
  let holdTimer = 0, holdResolve = null, holdStartedAt = 0, holdRemaining = 0;
  let paused = false, pausedAt = 0, sequenceRunning = false;

  function readPivot(el, id) {
    const raw = el.getAttribute('data-pivot');
    if (!raw) throw new Error(`У слоя ${id} нет data-pivot`);
    const values = raw.split(',').map(Number);
    if (values.length !== 2 || values.some(v => !Number.isFinite(v))) throw new Error(`Некорректный pivot у ${id}`);
    return values;
  }
  function matrixMultiply(a, b) {
    return [
      a[0]*b[0] + a[2]*b[1], a[1]*b[0] + a[3]*b[1],
      a[0]*b[2] + a[2]*b[3], a[1]*b[2] + a[3]*b[3],
      a[0]*b[4] + a[2]*b[5] + a[4], a[1]*b[4] + a[3]*b[5] + a[5]
    ];
  }
  function rotationAbout(degrees, x, y) {
    const r = degrees * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
    return [c, s, -s, c, x - c*x + s*y, y - s*x - c*y];
  }
  function scaleAbout(scaleX, scaleY, x, y) {
    return [scaleX, 0, 0, scaleY, x * (1 - scaleX), y * (1 - scaleY)];
  }
  function render() {
    const worlds = new Map();
    function worldFor(id) {
      if (worlds.has(id)) return worlds.get(id);
      const [x,y] = pivots.get(id), own = rotationAbout(current[id] || 0, x, y);
      const parent = PARENTS[id];
      let matrix = parent ? matrixMultiply(worldFor(parent), own) : own;
      if (id === 'torso' && current.breath) {
        matrix = matrixMultiply(matrix, scaleAbout(1, 1 + current.breath * 0.004, x, y));
      }
      worlds.set(id, matrix);
      return matrix;
    }
    for (const id of REQUIRED) {
      const m = worldFor(id);
      const el = nodes.get(id);
      el.setAttribute('transform', `matrix(${m.map(n => Number(n.toFixed(6))).join(' ')})`);
    }
  }
  function stopMotion() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    sequenceToken++;
    sequenceRunning = false;
    paused = false;
    pausedAt = 0;
    activeAnimation = null;
    if (activePoseResolve) {
      const resolve = activePoseResolve;
      activePoseResolve = null;
      resolve();
    }
    if (holdTimer) clearTimeout(holdTimer);
    holdTimer = 0;
    holdStartedAt = 0;
    holdRemaining = 0;
    if (holdResolve) {
      const resolve = holdResolve;
      holdResolve = null;
      resolve();
    }
  }
  function startHoldTimer() {
    if (!holdResolve || paused || holdTimer || holdRemaining <= 0) return;
    holdStartedAt = performance.now();
    holdTimer = setTimeout(() => {
      holdTimer = 0;
      holdStartedAt = 0;
      holdRemaining = 0;
      const resolve = holdResolve;
      holdResolve = null;
      if (resolve) resolve();
    }, holdRemaining);
  }
  function waitHold(ms, token) {
    const duration = Math.max(0, Number(ms) || 0);
    if (!duration || token !== sequenceToken) return Promise.resolve();
    return new Promise(resolve => {
      holdResolve = resolve;
      holdRemaining = duration;
      startHoldTimer();
    });
  }
  function runPose(values, duration, token) {
    const from = { ...current }, to = {};
    for (const id of REQUIRED) to[id] = Number(values[id] || 0);
    to.breath = Number(values.breath || 0);
    const ms = Math.max(0, Number(duration) || 0);
    if (!ms) { current = to; render(); return Promise.resolve(); }
    return new Promise(resolve => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        if (activePoseResolve === finish) activePoseResolve = null;
        if (activeAnimation && activeAnimation.finish === finish) activeAnimation = null;
        resolve();
      };
      const animation = { from, to, start: performance.now(), duration: ms, tick: null, finish };
      const tick = now => {
        if (token !== sequenceToken) { finish(); return; }
        if (paused) { raf = 0; return; }
        const t = Math.min(1, (now - animation.start) / animation.duration);
        const eased = t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3)/2;
        for (const id of REQUIRED) current[id] = (from[id] || 0) + (to[id] - (from[id] || 0)) * eased;
        current.breath = (from.breath || 0) + (to.breath - (from.breath || 0)) * eased;
        render();
        if (t < 1) raf = requestAnimationFrame(tick);
        else { raf = 0; current = to; render(); finish(); }
      };
      animation.tick = tick;
      activeAnimation = animation;
      activePoseResolve = finish;
      if (!paused) raf = requestAnimationFrame(tick);
    });
  }
  function normalizePose(target) {
    if (typeof target === 'string') {
      if (!Object.prototype.hasOwnProperty.call(POSES, target)) throw new Error(`Неизвестная поза: ${target}`);
      return POSES[target];
    }
    if (!target || typeof target !== 'object' || Array.isArray(target)) {
      throw new Error('Поза должна быть именем или объектом суставов');
    }
    const safe = {};
    for (const [id, raw] of Object.entries(target)) {
      if (id !== 'breath' && !Object.prototype.hasOwnProperty.call(PARENTS, id)) throw new Error(`Неизвестный сустав: ${id}`);
      const angle = Number(raw);
      if (!Number.isFinite(angle)) throw new Error(`Некорректный угол сустава: ${id}`);
      const limit = id === 'breath' ? 1 : JOINT_LIMITS[id];
      safe[id] = Math.max(-limit, Math.min(limit, angle));
    }
    return safe;
  }
  function animateTo(target, duration = 460) {
    if (!doc) return Promise.reject(new Error('SVG ещё не загружен'));
    let values;
    try { values = normalizePose(target); } catch (error) { return Promise.reject(error); }
    stopMotion();
    return runPose(values, duration, sequenceToken);
  }
  async function playSequence(steps, loop = false) {
    if (!Array.isArray(steps) || !steps.length) throw new Error('Пустая последовательность');
    stopMotion();
    const token = sequenceToken;
    sequenceRunning = true;
    try {
      do {
        for (const step of steps) {
          if (token !== sequenceToken) return;
          const values = normalizePose(step.pose);
          await runPose(values, step.duration ?? 420, token);
          if (token !== sequenceToken) return;
          if (step.hold) await waitHold(step.hold, token);
        }
      } while (loop && token === sequenceToken);
    } finally {
      if (token === sequenceToken) sequenceRunning = false;
    }
  }
  function pauseSequence() {
    if (paused) return;
    paused = true;
    pausedAt = performance.now();
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (holdTimer) {
      holdRemaining = Math.max(0, holdRemaining - (performance.now() - holdStartedAt));
      clearTimeout(holdTimer);
      holdTimer = 0;
      holdStartedAt = 0;
    }
  }
  function resumeSequence() {
    if (!paused) return;
    const pauseStartedAt = pausedAt;
    const now = performance.now();
    paused = false;
    pausedAt = 0;
    if (activeAnimation) {
      const pausedFrom = Math.max(pauseStartedAt, activeAnimation.start);
      activeAnimation.start += Math.max(0, now - pausedFrom);
      raf = requestAnimationFrame(activeAnimation.tick);
    }
    if (holdResolve) {
      if (holdRemaining <= 0) {
        const resolve = holdResolve;
        holdResolve = null;
        resolve();
      } else startHoldTimer();
    }
  }
  function attach(svgDocument) {
    doc = svgDocument;
    nodes.clear(); pivots.clear();
    const findLayer = id => (typeof doc.getElementById === 'function'
      ? doc.getElementById(id)
      : doc.querySelector(`[id="${id}"]`));
    for (const id of REQUIRED) {
      const el = findLayer(id);
      if (!el) throw new Error(`В SVG не найден слой: ${id}`);
      nodes.set(id, el); pivots.set(id, readPivot(el, id));
      current[id] = 0;
    }
    current.breath = 0;
    for (const [id, parent] of Object.entries(PARENTS)) {
      if (parent && !nodes.has(parent)) throw new Error(`Нет родителя ${parent} для ${id}`);
      const seen = new Set([id]); let cursor = parent;
      while (cursor) {
        if (seen.has(cursor)) throw new Error(`Цикл в скелете возле ${id}`);
        seen.add(cursor); cursor = PARENTS[cursor];
      }
    }
    render();
    return { layers: REQUIRED.length, pathCount: doc.querySelectorAll('path').length };
  }
  window.Gurnov2D = {
    poses: POSES,
    attach,
    setPose(name, duration) { return animateTo(name, duration); },
    playSequence,
    pauseSequence,
    resumeSequence,
    stopSequence: stopMotion,
    getState() { return { loaded: !!doc, pose: { ...current }, layers: nodes.size, paused, sequenceActive: sequenceRunning }; }
  };
})();
