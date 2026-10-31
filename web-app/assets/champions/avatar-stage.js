import("../../vendor/three/three.module.js").then(function (THREE) {
(function () {
  "use strict";

  const mounted = new WeakMap();
  const active = new Map();
  const failed = new WeakSet();
  const TARGET_FPS = 30;
  const AVATAR_PROFILE = "gurny-reference-prototype-v1";
  const FRAME_MS = 1000 / TARGET_FPS;
  const POSE_LABELS = {
    neck: "наклоны головы",
    twist: "повороты корпуса",
    trunk: "наклоны корпуса",
    squat: "приседания",
    toes: "наклоны к носкам"
  };

  function setStatus(canvas, message) {
    const id = canvas && canvas.dataset ? canvas.dataset.status : "";
    const target = id ? document.getElementById(id) : null;
    if (target) target.textContent = message;
  }

  function buildMannequin(scene) {
    const rig = {};
    const mat = {
      skin: new THREE.MeshStandardMaterial({ color: 0xc18d73, roughness: 0.82 }),
      skinShade: new THREE.MeshStandardMaterial({ color: 0x9d6d5d, roughness: 0.9 }),
      hair: new THREE.MeshStandardMaterial({ color: 0xaaa9a3, roughness: 0.94 }),
      hairLight: new THREE.MeshStandardMaterial({ color: 0xd0cdc4, roughness: 0.92 }),
      beard: new THREE.MeshStandardMaterial({ color: 0xb8b7b0, roughness: 0.96 }),
      beardLight: new THREE.MeshStandardMaterial({ color: 0xd1cec5, roughness: 0.96 }),
      eyeWhite: new THREE.MeshStandardMaterial({ color: 0xf2eee6, roughness: 0.5 }),
      iris: new THREE.MeshStandardMaterial({ color: 0x59483b, roughness: 0.42 }),
      pupil: new THREE.MeshStandardMaterial({ color: 0x211d19, roughness: 0.35 }),
      brow: new THREE.MeshStandardMaterial({ color: 0x96948d, roughness: 0.95 }),
      wrinkle: new THREE.MeshStandardMaterial({ color: 0x9d7869, roughness: 1 }),
      jacket: new THREE.MeshStandardMaterial({ color: 0xe8e6df, roughness: 0.78 }),
      jacketLight: new THREE.MeshStandardMaterial({ color: 0xf7f5ee, roughness: 0.76 }),
      jacketShade: new THREE.MeshStandardMaterial({ color: 0xc9cbc7, roughness: 0.86 }),
      red: new THREE.MeshStandardMaterial({ color: 0xc93432, roughness: 0.74 }),
      blue: new THREE.MeshStandardMaterial({ color: 0x244a72, roughness: 0.86 }),
      blueLight: new THREE.MeshStandardMaterial({ color: 0x42698d, roughness: 0.84 }),
      shoe: new THREE.MeshStandardMaterial({ color: 0xd8d9d4, roughness: 0.9 }),
      sole: new THREE.MeshStandardMaterial({ color: 0x777b78, roughness: 0.96 }),
      zipper: new THREE.MeshStandardMaterial({ color: 0x989b98, metalness: 0.45, roughness: 0.5 }),
      floor: new THREE.MeshBasicMaterial({ color: 0x77917d, transparent: true, opacity: 0.13 })
    };
    function mesh(parent, geometry, material, pos, scale, rot) {
      const m = new THREE.Mesh(geometry, material);
      if (pos) m.position.set(pos[0], pos[1], pos[2]);
      if (scale) m.scale.set(scale[0], scale[1], scale[2]);
      if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
      m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
    }
    function ball(parent, material, pos, scale, rot) {
      return mesh(parent, new THREE.SphereGeometry(1, 28, 20), material, pos, scale, rot);
    }
    function capsule(parent, material, pos, radius, length, rot) {
      return mesh(parent, new THREE.CapsuleGeometry(radius, length, 5, 16), material, pos, null, rot);
    }
    function line(parent, points, radius, material) {
      const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p[0], p[1], p[2])));
      return mesh(parent, new THREE.TubeGeometry(curve, Math.max(8, points.length * 5), radius, 7, false), material);
    }
    function arm(side) {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.355, 0.73, 0);
      rig.body.add(shoulder);
      capsule(shoulder, mat.jacket, [0, -0.18, 0], 0.105, 0.27);
      ball(shoulder, mat.jacketLight, [0, -0.33, 0], [0.105, 0.12, 0.105]);
      const elbow = new THREE.Group(); elbow.position.y = -0.36; shoulder.add(elbow);
      capsule(elbow, mat.jacketLight, [0, -0.18, 0], 0.082, 0.27);
      ball(elbow, mat.jacket, [0, -0.36, 0], [0.083, 0.1, 0.086]);
      line(shoulder, [[side * 0.075, -0.035, 0.035], [side * 0.092, -0.17, 0.036], [side * 0.083, -0.31, 0.045]], 0.014, mat.red);
      line(elbow, [[side * 0.055, -0.04, 0.043], [side * 0.065, -0.19, 0.043], [side * 0.055, -0.32, 0.045]], 0.011, mat.red);
      const palm = new THREE.Group(); palm.position.set(0, -0.46, 0.012); elbow.add(palm);
      ball(palm, mat.skin, [0, -0.015, 0.015], [0.068, 0.085, 0.045]);
      for (let i = 0; i < 4; i++) capsule(palm, mat.skin, [(i - 1.5) * 0.027, -0.092, 0.017], 0.012, 0.047, [0, 0, (i - 1.5) * 0.045]);
      capsule(palm, mat.skin, [side * 0.067, -0.035, 0.02], 0.013, 0.05, [0, 0, side * -0.72]);
      rig[side < 0 ? "leftArm" : "rightArm"] = shoulder;
      rig[side < 0 ? "leftElbow" : "rightElbow"] = elbow;
      rig[side < 0 ? "leftHand" : "rightHand"] = palm;
    }
    function leg(side) {
      const hip = new THREE.Group(); hip.position.set(side * 0.15, 0.96, 0); rig.root.add(hip);
      capsule(hip, mat.blue, [0, -0.2, 0], 0.12, 0.36);
      ball(hip, mat.blue, [0, -0.39, 0], [0.115, 0.1, 0.11]);
      const knee = new THREE.Group(); knee.position.y = -0.4; hip.add(knee);
      capsule(knee, mat.blue, [0, -0.19, 0], 0.091, 0.35);
      line(knee, [[-0.066, -0.09, 0.064], [0, -0.1, 0.085], [0.066, -0.09, 0.064]], 0.006, mat.blueLight);
      const ankle = new THREE.Group(); ankle.position.y = -0.39; knee.add(ankle);
      ball(ankle, mat.shoe, [0, -0.04, 0.095], [0.105, 0.075, 0.19]);
      ball(ankle, mat.sole, [0, -0.093, 0.105], [0.108, 0.025, 0.19]);
      rig[side < 0 ? "leftLeg" : "rightLeg"] = hip;
      rig[side < 0 ? "leftKnee" : "rightKnee"] = knee;
      rig[side < 0 ? "leftAnkle" : "rightAnkle"] = ankle;
    }
    rig.root = new THREE.Group(); scene.add(rig.root);
    rig.body = new THREE.Group(); rig.body.position.y = 0.96; rig.root.add(rig.body);

    // Lean elderly instructor proportions; outfit colors follow the confirmed IMG_9844.MOV scene.
    capsule(rig.body, mat.blue, [0, 0.08, 0], 0.19, 0.13);
    capsule(rig.body, mat.jacket, [0, 0.43, 0], 0.267, 0.53);
    ball(rig.body, mat.jacketLight, [0, 0.67, -0.005], [0.34, 0.19, 0.235]);
    ball(rig.body, mat.jacket, [-0.205, 0.43, 0.014], [0.095, 0.34, 0.22]);
    ball(rig.body, mat.jacket, [0.205, 0.43, 0.014], [0.095, 0.34, 0.22]);
    capsule(rig.body, mat.skin, [0, 0.91, 0], 0.075, 0.16);
    line(rig.body, [[0, 0.08, 0.259], [0, 0.34, 0.272], [0, 0.62, 0.255], [0, 0.77, 0.18]], 0.008, mat.zipper);
    line(rig.body, [[-0.27, 0.69, 0.13], [-0.19, 0.76, 0.18], [-0.11, 0.78, 0.2]], 0.018, mat.red);
    line(rig.body, [[0.27, 0.69, 0.13], [0.19, 0.76, 0.18], [0.11, 0.78, 0.2]], 0.018, mat.red);
    line(rig.body, [[-0.245, 0.62, 0.19], [-0.25, 0.38, 0.225], [-0.22, 0.16, 0.21]], 0.018, mat.red);
    line(rig.body, [[0.245, 0.62, 0.19], [0.25, 0.38, 0.225], [0.22, 0.16, 0.21]], 0.018, mat.red);
    line(rig.body, [[-0.105, 0.79, 0.196], [-0.075, 0.71, 0.251], [0, 0.65, 0.272]], 0.009, mat.jacketShade);
    line(rig.body, [[0.105, 0.79, 0.196], [0.075, 0.71, 0.251], [0, 0.65, 0.272]], 0.009, mat.jacketShade);

    rig.head = new THREE.Group(); rig.head.position.set(0, 1.1, 0); rig.body.add(rig.head);
    ball(rig.head, mat.skin, [0, 0.015, 0], [0.215, 0.27, 0.19]);
    ball(rig.head, mat.skin, [0, -0.105, 0.045], [0.183, 0.155, 0.174]);
    ball(rig.head, mat.skin, [-0.205, -0.005, 0], [0.046, 0.078, 0.055]);
    ball(rig.head, mat.skin, [0.205, -0.005, 0], [0.046, 0.078, 0.055]);
    // Receding grey hairline and silver temples are separated for later grooming detail.
    ball(rig.head, mat.hair, [0, 0.195, -0.005], [0.205, 0.095, 0.178]);
    ball(rig.head, mat.hairLight, [-0.162, 0.11, -0.005], [0.06, 0.13, 0.145]);
    ball(rig.head, mat.hairLight, [0.162, 0.11, -0.005], [0.06, 0.13, 0.145]);
    for (let i = 0; i < 5; i++) {
      const x = -0.12 + i * 0.06;
      line(rig.head, [[x, 0.245, -0.02], [x + 0.012, 0.27, 0.035], [x + 0.02, 0.255, 0.105]], 0.004, mat.hairLight);
    }
    rig.eyeLeft = ball(rig.head, mat.eyeWhite, [-0.077, 0.045, 0.174], [0.043, 0.023, 0.018]);
    rig.eyeRight = ball(rig.head, mat.eyeWhite, [0.077, 0.045, 0.174], [0.043, 0.023, 0.018]);
    ball(rig.head, mat.iris, [-0.077, 0.044, 0.192], [0.013, 0.015, 0.008]);
    ball(rig.head, mat.iris, [0.077, 0.044, 0.192], [0.013, 0.015, 0.008]);
    ball(rig.head, mat.pupil, [-0.077, 0.044, 0.199], [0.006, 0.009, 0.004]);
    ball(rig.head, mat.pupil, [0.077, 0.044, 0.199], [0.006, 0.009, 0.004]);
    line(rig.head, [[-0.125, 0.085, 0.175], [-0.08, 0.103, 0.184], [-0.035, 0.087, 0.176]], 0.009, mat.brow);
    line(rig.head, [[0.035, 0.087, 0.176], [0.08, 0.103, 0.184], [0.125, 0.085, 0.175]], 0.009, mat.brow);
    ball(rig.head, mat.skinShade, [0, -0.005, 0.184], [0.026, 0.061, 0.035]);
    ball(rig.head, mat.skin, [0, -0.047, 0.21], [0.036, 0.025, 0.03]);
    ball(rig.head, mat.skinShade, [-0.014, -0.067, 0.202], [0.007, 0.008, 0.01]);
    ball(rig.head, mat.skinShade, [0.014, -0.067, 0.202], [0.007, 0.008, 0.01]);
    // Grey moustache and short beard form an editable facial blockout, not a final likeness.
    ball(rig.head, mat.beard, [0, -0.12, 0.16], [0.13, 0.105, 0.085]);
    ball(rig.head, mat.beardLight, [0, -0.18, 0.12], [0.105, 0.105, 0.08]);
    ball(rig.head, mat.beardLight, [-0.052, -0.099, 0.208], [0.064, 0.026, 0.032], [0, 0, -0.15]);
    ball(rig.head, mat.beardLight, [0.052, -0.099, 0.208], [0.064, 0.026, 0.032], [0, 0, 0.15]);
    for (let i = 0; i < 7; i++) {
      const x = -0.075 + i * 0.025;
      line(rig.head, [[x, -0.17, 0.195], [x * 0.8, -0.225, 0.17], [x * 0.45, -0.26, 0.12]], 0.0035, mat.beardLight);
    }
    for (let i = 0; i < 3; i++) {
      const y = 0.133 - i * 0.018;
      line(rig.head, [[-0.085, y, 0.15], [0, y - 0.006, 0.174], [0.085, y, 0.15]], 0.0028, mat.wrinkle);
    }
    line(rig.head, [[-0.12, 0.015, 0.151], [-0.14, -0.02, 0.144], [-0.13, -0.052, 0.14]], 0.003, mat.wrinkle);
    line(rig.head, [[0.12, 0.015, 0.151], [0.14, -0.02, 0.144], [0.13, -0.052, 0.14]], 0.003, mat.wrinkle);

    arm(-1); arm(1); leg(-1); leg(1);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(0.68, 48), mat.floor);
    floor.rotation.x = -Math.PI / 2; floor.position.y = 0.012; rig.root.add(floor);
    return rig;
  }
  function create(canvas) {
    if (!canvas || mounted.has(canvas) || failed.has(canvas)) return mounted.get(canvas);
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: canvas, alpha: true, antialias: false,
        powerPreference: "low-power", stencil: false, depth: true
      });
    } catch (error) {
      failed.add(canvas);
      setStatus(canvas, "3D-графика недоступна в этом браузере. Можно включить оригинальное видео.");
      return null;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 0.75, 0.1, 30);
    camera.position.set(0, 1.45, 4.85);
    camera.lookAt(0, 1.18, 0);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x52685b, 2.15));
    const key = new THREE.DirectionalLight(0xffffff, 2.1);
    key.position.set(-3, 5, 4);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xc5f0d0, 0.75);
    fill.position.set(3, 2, -2);
    scene.add(fill);

    const rig = buildMannequin(scene);
    let pose = "idle";
    let paused = false;
    let requestedVisible = !canvas.hidden;
    let inViewport = typeof IntersectionObserver === "undefined";
    let frame = 0;
    let lastFrameAt = 0;
    let disposed = false;
    const clock = new THREE.Clock();
    const resizeObserver = typeof ResizeObserver !== "undefined" ? new ResizeObserver(syncRender) : null;
    const intersectionObserver = typeof IntersectionObserver !== "undefined" ? new IntersectionObserver(function (entries) {
      inViewport = !!(entries[0] && entries[0].isIntersecting);
      syncRender();
    }, { threshold: 0.01 }) : null;

    function shouldRender() {
      if (disposed || paused || document.hidden || !requestedVisible || canvas.hidden || !canvas.isConnected) return false;
      if (intersectionObserver && !inViewport) return false;
      if (!intersectionObserver) {
        const rect = canvas.getBoundingClientRect();
        if (rect.width <= 2 || rect.height <= 2 || rect.bottom <= 0 || rect.top >= window.innerHeight ||
            rect.right <= 0 || rect.left >= window.innerWidth) return false;
      }
      return canvas.clientWidth > 2 && canvas.clientHeight > 2;
    }
    function syncRender() {
      if (disposed) return;
      if (!canvas.isConnected) {
        dispose();
        return;
      }
      if (shouldRender()) {
        if (!frame) frame = requestAnimationFrame(animate);
      } else if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    }
    function animate(now) {
      frame = 0;
      if (disposed || !canvas.isConnected) {
        dispose();
        return;
      }
      if (!shouldRender()) return;
      if (now - lastFrameAt < FRAME_MS - 1) {
        frame = requestAnimationFrame(animate);
        return;
      }
      lastFrameAt = now;
      const width = Math.max(1, canvas.clientWidth);
      const height = Math.max(1, canvas.clientHeight);
      if (canvas.width !== Math.round(width * renderer.getPixelRatio()) ||
          canvas.height !== Math.round(height * renderer.getPixelRatio())) {
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      }
      const t = clock.getElapsedTime();
      // Это не портрет Владимира Борисовича, а ранний 3D-прототип по референсам.
      const blinkPhase = t % 4.8;
      const blink = blinkPhase > 0.08 && blinkPhase < 0.18 ? 0.18 : 1;
      rig.eyeLeft.scale.y = 0.023 * blink;
      rig.eyeRight.scale.y = 0.023 * blink;
      if (!paused) {
        const wave = Math.sin(t * 1.55);
        const bend = 0.5 + 0.5 * Math.sin(t * 1.3);
        rig.root.position.y = pose === "squat" ? -0.13 * bend : 0.008 * Math.sin(t * 1.8);
        rig.body.rotation.x = pose === "trunk" ? 0.20 * wave : pose === "toes" ? 0.43 + 0.045 * wave : 0.012 * wave;
        rig.body.rotation.y = pose === "twist" ? 0.30 * wave : 0.015 * wave;
        rig.head.rotation.z = pose === "neck" ? 0.22 * wave : 0.012 * Math.sin(t);
        rig.head.rotation.x = pose === "neck" ? 0.035 * Math.sin(t * 1.55) : 0;
        rig.leftLeg.rotation.x = pose === "squat" ? -0.20 * bend : 0.008 * wave;
        rig.rightLeg.rotation.x = rig.leftLeg.rotation.x;
        rig.leftKnee.rotation.x = pose === "squat" ? 0.82 * bend : 0.008;
        rig.rightKnee.rotation.x = rig.leftKnee.rotation.x;
        rig.leftAnkle.rotation.x = pose === "squat" ? -0.15 * bend : 0;
        rig.rightAnkle.rotation.x = rig.leftAnkle.rotation.x;
        rig.leftArm.rotation.x = pose === "toes" ? -0.48 : pose === "squat" ? -0.32 * bend : 0.025 * wave;
        rig.rightArm.rotation.x = rig.leftArm.rotation.x;
        rig.leftArm.rotation.z = pose === "neck" ? -0.06 : 0;
        rig.rightArm.rotation.z = pose === "neck" ? 0.06 : 0;
        rig.leftElbow.rotation.x = pose === "toes" ? -0.36 : pose === "squat" ? -0.20 : 0;
        rig.rightElbow.rotation.x = rig.leftElbow.rotation.x;
      }
      renderer.render(scene, camera);
      frame = requestAnimationFrame(animate);
    }

    function disposeObject(object) {
      const geometries = new Set();
      const materials = new Set();
      object.traverse(function (child) {
        if (!child.isMesh) return;
        if (child.geometry) geometries.add(child.geometry);
        const list = Array.isArray(child.material) ? child.material : [child.material];
        list.forEach(function (material) { if (material) materials.add(material); });
      });
      geometries.forEach(function (geometry) { geometry.dispose(); });
      materials.forEach(function (material) { if (material.dispose) material.dispose(); });
    }
    function onContextLost(event) {
      event.preventDefault();
      paused = true;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      setStatus(canvas, "3D-контекст потерян. Переключись на оригинальное видео.");
    }
    function onContextRestored() {
      setStatus(canvas, "3D-контекст восстановлен. Чтобы продолжить, повторно включи 3D-режим.");
      syncRender();
    }
    canvas.addEventListener("webglcontextlost", onContextLost, false);
    canvas.addEventListener("webglcontextrestored", onContextRestored, false);

    function dispose() {
      if (disposed) return;
      disposed = true;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      if (resizeObserver) resizeObserver.disconnect();
      if (intersectionObserver) intersectionObserver.disconnect();
      document.removeEventListener("visibilitychange", syncRender);
      window.removeEventListener("scroll", syncRender, true);
      window.removeEventListener("resize", syncRender);
      canvas.removeEventListener("webglcontextlost", onContextLost, false);
      canvas.removeEventListener("webglcontextrestored", onContextRestored, false);
      disposeObject(scene);
      renderer.dispose();
      try { renderer.forceContextLoss(); } catch (error) {}
      mounted.delete(canvas);
      active.delete(canvas);
    }

    if (resizeObserver) resizeObserver.observe(canvas);
    if (intersectionObserver) intersectionObserver.observe(canvas);
    else {
      window.addEventListener("scroll", syncRender, true);
      window.addEventListener("resize", syncRender);
    }
    document.addEventListener("visibilitychange", syncRender);
    const api = {
      setPose: function (kind) {
        pose = Object.prototype.hasOwnProperty.call(POSE_LABELS, kind) ? kind : "idle";
        setStatus(canvas, "Персональный 3D-прототип по видеореференсам · " +
          (POSE_LABELS[pose] || "исходное положение") + ". Требует дальнейшей визуальной приёмки.");
        syncRender();
      },
      setPaused: function (value) {
        paused = !!value;
        syncRender();
      },
      setVisible: function (value) {
        requestedVisible = !!value;
        syncRender();
      },
      dispose: dispose
    };
    mounted.set(canvas, api);
    active.set(canvas, api);
    setStatus(canvas, "Загружается персональный 3D-прототип по материалам Гурного.");
    syncRender();
    return api;
  }

  function scan() {
    active.forEach(function (api, canvas) {
      if (!canvas.isConnected) api.dispose();
    });
    document.querySelectorAll("canvas[data-champion-avatar]").forEach(function (canvas) { create(canvas); });
  }
  function getApi(canvasOrId) {
    const canvas = typeof canvasOrId === "string" ? document.getElementById(canvasOrId) : canvasOrId;
    return canvas && mounted.get(canvas);
  }
  window.YZChampionAvatar = {
    profile: AVATAR_PROFILE,
    setPose: function (canvasOrId, kind) { const api = getApi(canvasOrId); if (api) api.setPose(kind); },
    setPaused: function (canvasOrId, value) { const api = getApi(canvasOrId); if (api) api.setPaused(value); },
    setVisible: function (canvasOrId, value) { const api = getApi(canvasOrId); if (api) api.setVisible(value); },
    refresh: scan
  };

  const root = document.getElementById("main") || document.body;
  new MutationObserver(scan).observe(root, { childList: true, subtree: true });
  scan();
})();
}).catch(function () {
  document.querySelectorAll("canvas[data-champion-avatar]").forEach(function (canvas) {
    const id = canvas.dataset ? canvas.dataset.status : "";
    const status = id ? document.getElementById(id) : null;
    if (status) status.textContent = "Не удалось загрузить 3D-модуль. Переключись на оригинальное видео."; 
  });
});
