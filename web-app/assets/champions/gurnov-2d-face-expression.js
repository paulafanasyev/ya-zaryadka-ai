/* Gurnov 2D facial expression controller v1.22.0 — front and profile feature layers. */
(() => {
  'use strict';
  const BASE_REQUIRED = ['hair', 'brows', 'eyes', 'moustache', 'mouth'];
  const EXPRESSIONS = {
    neutral:  { brow: 0, eyes: 1, moustache: 0, mouth: 1, beard: 0, hair: 0 },
    friendly: { brow: -1.8, eyes: 1.02, moustache: -0.45, mouth: 1.12, beard: -0.25, hair: 0.15 },
    attentive:{ brow: 2.4, eyes: 0.93, moustache: 0.2, mouth: 0.9, beard: 0, hair: 0 },
    speaking: { brow: 0.6, eyes: 0.98, moustache: 0, mouth: 1.65, beard: 0, hair: 0 }
  };
  const FALLBACK_PIVOTS = {
    brow: { x: 383, y: 107 },
    eyes: { x: 383, y: 117 },
    moustache: { x: 388, y: 157 },
    mouth: { x: 387, y: 167 },
    chin: { x: 387, y: 187 }
  };
  function readPivot(node, fallback) {
    const raw = node.getAttribute('data-pivot');
    if (!raw) return fallback;
    const values = String(raw).split(',').map(Number);
    if (values.length !== 2 || !values.every(Number.isFinite)) return fallback;
    return { x: values[0], y: values[1] };
  }
  function attach(svgDocument, options = {}) {
    if (!svgDocument || typeof svgDocument.getElementById !== 'function') throw new Error('SVG-документ головы не передан');
    const view = options.view || (svgDocument.getElementById('goatee') ? 'left_profile' : 'front');
    if (!['front', 'left_profile', 'right_profile'].includes(view)) throw new Error('Неизвестный ракурс головы: ' + view);
    const chinLayer = view === 'front' ? 'beard' : 'goatee';
    const layers = new Map();
    for (const id of [...BASE_REQUIRED, chinLayer]) {
      const node = svgDocument.getElementById(id);
      if (!node) throw new Error('Не найден слой лица: ' + id);
      layers.set(id, node);
    }
    const pivots = {
      brow: readPivot(layers.get('brows'), FALLBACK_PIVOTS.brow),
      eyes: readPivot(layers.get('eyes'), FALLBACK_PIVOTS.eyes),
      moustache: readPivot(layers.get('moustache'), FALLBACK_PIVOTS.moustache),
      mouth: readPivot(layers.get('mouth'), FALLBACK_PIVOTS.mouth),
      chin: readPivot(layers.get(chinLayer), FALLBACK_PIVOTS.chin)
    };
    let current = { ...EXPRESSIONS.neutral };
    let frame = 0;
    let token = 0;
    let activeResolve = null;
    let disposed = false;
    let speechFrame = 0, speechToken = 0, speechActive = false, speechRestoreMouth = 1;
    function setLayerTransform(id, motionTransform) {
      const node = layers.get(id);
      const calibration = node.getAttribute('data-calibration-transform') || '';
      node.setAttribute('transform', [calibration, motionTransform].filter(Boolean).join(' '));
    }
    function render() {
      setLayerTransform('hair', 'translate(0 ' + current.hair.toFixed(4) + ')');
      setLayerTransform('brows', 'rotate(' + current.brow.toFixed(4) + ' ' + pivots.brow.x + ' ' + pivots.brow.y + ')');
      setLayerTransform('eyes', 'translate(' + pivots.eyes.x + ' ' + pivots.eyes.y + ') scale(1 ' + current.eyes.toFixed(4) + ') translate(-' + pivots.eyes.x + ' -' + pivots.eyes.y + ')');
      setLayerTransform('moustache', 'rotate(' + current.moustache.toFixed(4) + ' ' + pivots.moustache.x + ' ' + pivots.moustache.y + ')');
      setLayerTransform('mouth', 'translate(' + pivots.mouth.x + ' ' + pivots.mouth.y + ') scale(1 ' + current.mouth.toFixed(4) + ') translate(-' + pivots.mouth.x + ' -' + pivots.mouth.y + ')');
      setLayerTransform(chinLayer, 'rotate(' + current.beard.toFixed(4) + ' ' + pivots.chin.x + ' ' + pivots.chin.y + ')');
    }
    function cancel() {
      token += 1;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      if (activeResolve) {
        const resolve = activeResolve;
        activeResolve = null;
        resolve(false);
      }
    }
    function animate(values, duration) {
      if (disposed) return Promise.reject(new Error('Контроллер мимики уже закрыт'));
      const ms = Math.max(0, Number(duration) || 0);
      const target = { ...current };
      const animatedKeys = [];
      for (const key of Object.keys(values)) {
        if (!Object.prototype.hasOwnProperty.call(target, key)) continue;
        const value = Number(values[key]);
        if (!Number.isFinite(value)) return Promise.reject(new Error('Некорректное значение слоя: ' + key));
        target[key] = value;
        animatedKeys.push(key);
      }
      cancel();
      const from = { ...current };
      if (!ms) {
        for (const key of animatedKeys) current[key] = target[key];
        render();
        return Promise.resolve(true);
      }
      const runToken = token;
      const start = performance.now();
      return new Promise(resolve => {
        activeResolve = resolve;
        const tick = now => {
          if (runToken !== token || disposed) return;
          const t = Math.min(1, Math.max(0, (now - start) / ms));
          const eased = t * t * (3 - 2 * t);
          for (const key of animatedKeys) current[key] = from[key] + (target[key] - from[key]) * eased;
          render();
          if (t < 1) { frame = requestAnimationFrame(tick); }
          else {
            frame = 0;
            for (const key of animatedKeys) current[key] = target[key];
            render();
            const done = activeResolve;
            activeResolve = null;
            if (done) done(true);
          }
        };
        frame = requestAnimationFrame(tick);
      });
    }
    function stopSpeakingLoop() {
      speechToken += 1;
      speechActive = false;
      if (speechFrame) cancelAnimationFrame(speechFrame);
      speechFrame = 0;
    }
    render();
    return {
      setExpression(name, duration = 320) {
        if (!Object.prototype.hasOwnProperty.call(EXPRESSIONS, name)) return Promise.reject(new Error('Неизвестное выражение лица: ' + name));
        stopSpeakingLoop();
        return animate(EXPRESSIONS[name], duration);
      },
      startSpeaking() {
        if (disposed) throw new Error('Контроллер мимики уже закрыт');
        stopSpeakingLoop();
        speechRestoreMouth = current.mouth;
        const run = speechToken;
        const rhythm = [
          { mouth: 1.55, duration: 105 },
          { mouth: 0.92, duration: 90 },
          { mouth: 1.28, duration: 78 },
          { mouth: 0.94, duration: 118 },
          { mouth: 1.66, duration: 112 },
          { mouth: 0.88, duration: 142 }
        ];
        let index = 0;
        let segmentStart = performance.now();
        let segmentFrom = current.mouth;
        speechActive = true;
        const tick = now => {
          if (disposed || !speechActive || run !== speechToken) return;
          let step = rhythm[index];
          let elapsed = now - segmentStart;
          while (elapsed >= step.duration) {
            segmentFrom = step.mouth;
            segmentStart += step.duration;
            index = (index + 1) % rhythm.length;
            step = rhythm[index];
            elapsed = now - segmentStart;
          }
          const progress = Math.min(1, Math.max(0, elapsed / step.duration));
          const eased = progress * progress * (3 - 2 * progress);
          current.mouth = segmentFrom + (step.mouth - segmentFrom) * eased;
          render();
          speechFrame = requestAnimationFrame(tick);
        };
        speechFrame = requestAnimationFrame(tick);
        return true;
      },
      stopSpeaking(duration = 120) {
        if (disposed) return Promise.reject(new Error('Контроллер мимики уже закрыт'));
        stopSpeakingLoop();
        return animate({ mouth: speechRestoreMouth }, duration);
      },
      blink(duration = 150) {
        const half = Math.max(0, Number(duration) || 0) / 2;
        const restoreEyeScale = current.eyes;
        return animate({ eyes: 0.08 }, half).then(completed => {
          if (!completed) return false;
          return animate({ eyes: restoreEyeScale }, half);
        });
      },
      stop() { stopSpeakingLoop(); cancel(); },
      dispose() { stopSpeakingLoop(); cancel(); disposed = true; },
      getState() { return { ...current, view, chinLayer, disposed, isSpeaking: speechActive, layers: layers.size }; }
    };
  }
  window.GurnovFaceExpression = { expressions: EXPRESSIONS, attach };
})();
