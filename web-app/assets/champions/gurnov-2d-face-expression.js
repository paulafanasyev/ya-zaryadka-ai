/* Gurnov 2D facial expression controller v1.21.0 — calibrated layer transforms. */
(() => {
  'use strict';
  const REQUIRED = ['hair', 'brows', 'eyes', 'moustache', 'mouth', 'beard'];
  const EXPRESSIONS = {
    neutral:  { brow: 0, eyes: 1, moustache: 0, mouth: 1, beard: 0, hair: 0 },
    friendly: { brow: -1.8, eyes: 1.02, moustache: -0.45, mouth: 1.12, beard: -0.25, hair: 0.15 },
    attentive:{ brow: 2.4, eyes: 0.93, moustache: 0.2, mouth: 0.9, beard: 0, hair: 0 }
  };
  function attach(svgDocument) {
    if (!svgDocument || typeof svgDocument.getElementById !== 'function') throw new Error('SVG-документ головы не передан');
    const layers = new Map();
    for (const id of REQUIRED) {
      const node = svgDocument.getElementById(id);
      if (!node) throw new Error('Не найден слой лица: ' + id);
      layers.set(id, node);
    }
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
      setLayerTransform('brows', 'rotate(' + current.brow.toFixed(4) + ' 383 107)');
      setLayerTransform('eyes', 'translate(383 117) scale(1 ' + current.eyes.toFixed(4) + ') translate(-383 -117)');
      setLayerTransform('moustache', 'rotate(' + current.moustache.toFixed(4) + ' 388 157)');
      setLayerTransform('mouth', 'translate(387 167) scale(1 ' + current.mouth.toFixed(4) + ') translate(-387 -167)');
      setLayerTransform('beard', 'rotate(' + current.beard.toFixed(4) + ' 387 187)');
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
      getState() { return { ...current, disposed, layers: layers.size }; }
    };
  }
  window.GurnovFaceExpression = { expressions: EXPRESSIONS, attach };
})();
