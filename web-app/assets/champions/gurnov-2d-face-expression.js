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
      for (const key of Object.keys(target)) {
        if (Object.prototype.hasOwnProperty.call(values, key)) {
          const value = Number(values[key]);
          if (!Number.isFinite(value)) return Promise.reject(new Error('Некорректное значение слоя: ' + key));
          target[key] = value;
        }
      }
      cancel();
      const from = { ...current };
      if (!ms) { current = target; render(); return Promise.resolve(true); }
      const runToken = token;
      const start = performance.now();
      return new Promise(resolve => {
        activeResolve = resolve;
        const tick = now => {
          if (runToken !== token || disposed) return;
          const t = Math.min(1, Math.max(0, (now - start) / ms));
          const eased = t * t * (3 - 2 * t);
          for (const key of Object.keys(target)) current[key] = from[key] + (target[key] - from[key]) * eased;
          render();
          if (t < 1) { frame = requestAnimationFrame(tick); }
          else {
            frame = 0;
            current = target;
            render();
            const done = activeResolve;
            activeResolve = null;
            if (done) done(true);
          }
        };
        frame = requestAnimationFrame(tick);
      });
    }
    render();
    return {
      setExpression(name, duration = 320) {
        if (!Object.prototype.hasOwnProperty.call(EXPRESSIONS, name)) return Promise.reject(new Error('Неизвестное выражение лица: ' + name));
        return animate(EXPRESSIONS[name], duration);
      },
      blink(duration = 150) {
        const half = Math.max(0, Number(duration) || 0) / 2;
        const restoreEyeScale = current.eyes;
        return animate({ eyes: 0.08 }, half).then(completed => {
          if (!completed) return false;
          return animate({ eyes: restoreEyeScale }, half);
        });
      },
      stop() { cancel(); },
      dispose() { cancel(); disposed = true; },
      getState() { return { ...current, view, chinLayer, disposed, layers: layers.size }; }
    };
  }
  window.GurnovFaceExpression = { expressions: EXPRESSIONS, attach };
})();
