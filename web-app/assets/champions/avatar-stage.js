import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";

(function () {
  "use strict";
  const mounted = new WeakMap();

  function setStatus(canvas, message) {
    const id = canvas && canvas.dataset ? canvas.dataset.status : "";
    const target = id ? document.getElementById(id) : null;
    if (target) target.textContent = message;
  }

  function buildMannequin(scene) {
    const rig = {};
    const skin = new THREE.MeshStandardMaterial({ color: 0xc99573, roughness: 0.82 });
    const shirt = new THREE.MeshStandardMaterial({ color: 0x2f8b4a, roughness: 0.76 });
    const shirtLight = new THREE.MeshStandardMaterial({ color: 0x54b66a, roughness: 0.74 });
    const trousers = new THREE.MeshStandardMaterial({ color: 0x283b33, roughness: 0.88 });
    const shoes = new THREE.MeshStandardMaterial({ color: 0xd7ded4, roughness: 0.9 });
    const hair = new THREE.MeshStandardMaterial({ color: 0x55483d, roughness: 0.92 });

    function capsule(parent, radius, length, material, x, y, z) {
      const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 4, 10), material);
      mesh.position.set(x || 0, y || 0, z || 0);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }
    function sphere(parent, radius, material, x, y, z, sx, sy, sz) {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 18, 14), material);
      mesh.position.set(x || 0, y || 0, z || 0);
      mesh.scale.set(sx || 1, sy || 1, sz || 1);
      mesh.castShadow = true;
      parent.add(mesh);
      return mesh;
    }
    function arm(side) {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.37, 1.73, 0);
      rig.body.add(shoulder);
      capsule(shoulder, 0.095, 0.25, shirt, 0, -0.19, 0);
      sphere(shoulder, 0.10, shirt, 0, -0.37, 0);
      const elbow = new THREE.Group();
      elbow.position.y = -0.39;
      shoulder.add(elbow);
      capsule(elbow, 0.075, 0.25, skin, 0, -0.18, 0);
      sphere(elbow, 0.065, skin, 0, -0.36, 0);
      rig[side < 0 ? "leftArm" : "rightArm"] = shoulder;
      rig[side < 0 ? "leftElbow" : "rightElbow"] = elbow;
    }
    function leg(side) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.15, 0.96, 0);
      rig.root.add(hip);
      capsule(hip, 0.115, 0.38, trousers, 0, -0.21, 0);
      sphere(hip, 0.105, trousers, 0, -0.42, 0);
      const knee = new THREE.Group();
      knee.position.y = -0.42;
      hip.add(knee);
      capsule(knee, 0.09, 0.37, trousers, 0, -0.20, 0);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.11, 0.34), shoes);
      foot.position.set(0, -0.41, 0.09);
      foot.castShadow = true;
      knee.add(foot);
      rig[side < 0 ? "leftLeg" : "rightLeg"] = hip;
      rig[side < 0 ? "leftKnee" : "rightKnee"] = knee;
    }

    rig.root = new THREE.Group();
    scene.add(rig.root);
    rig.body = new THREE.Group();
    rig.root.add(rig.body);
    capsule(rig.body, 0.28, 0.55, shirt, 0, 1.38, 0);
    const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 14), shirt);
    shoulders.scale.set(1.12, 0.55, 0.76);
    shoulders.position.set(0, 1.66, 0);
    rig.body.add(shoulders);
    capsule(rig.body, 0.23, 0.13, trousers, 0, 0.99, 0);

    rig.head = new THREE.Group();
    rig.head.position.set(0, 2.06, 0);
    rig.body.add(rig.head);
    sphere(rig.head, 0.245, skin, 0, 0, 0, 0.92, 1.10, 0.94);
    sphere(rig.head, 0.25, hair, 0, 0.13, -0.025, 0.98, 0.48, 0.96);
    arm(-1);
    arm(1);
    leg(-1);
    leg(1);

    const badge = new THREE.Mesh(new THREE.CircleGeometry(0.045, 18), shirtLight);
    badge.position.set(0.12, 1.47, 0.275);
    rig.body.add(badge);
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(0.62, 40),
      new THREE.MeshBasicMaterial({ color: 0x6f9479, transparent: true, opacity: 0.19 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.012;
    rig.root.add(floor);
    return rig;
  }

  function create(canvas) {
    if (!canvas || mounted.has(canvas)) return mounted.get(canvas);
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true, powerPreference: "low-power" });
    } catch (error) {
      setStatus(canvas, "3D-графика недоступна в этом браузере. Можно включить оригинальное видео.");
      return null;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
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
    let frame = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    function animate() {
      if (disposed || !canvas.isConnected) {
        dispose();
        return;
      }
      frame = requestAnimationFrame(animate);
      const width = Math.max(1, canvas.clientWidth || 150);
      const height = Math.max(1, canvas.clientHeight || 190);
      if (canvas.width !== Math.round(width * renderer.getPixelRatio()) ||
          canvas.height !== Math.round(height * renderer.getPixelRatio())) {
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      }
      const t = clock.getElapsedTime();
      if (!paused) {
        const wave = Math.sin(t * 1.55);
        rig.root.position.y = 0.025 * Math.sin(t * 1.8);
        rig.body.rotation.x = pose === "trunk" ? 0.25 * wave : pose === "toes" ? 0.48 + 0.10 * wave : 0.018 * wave;
        rig.body.rotation.y = pose === "twist" ? 0.34 * wave : 0.025 * wave;
        rig.head.rotation.z = pose === "neck" ? 0.22 * wave : 0.025 * Math.sin(t);
        rig.head.rotation.x = pose === "neck" ? 0.04 * Math.sin(t * 1.55) : 0;
        rig.leftLeg.rotation.x = pose === "squat" ? 0.34 + 0.27 * Math.max(0, wave) : 0.015 * wave;
        rig.rightLeg.rotation.x = rig.leftLeg.rotation.x;
        rig.leftKnee.rotation.x = pose === "squat" ? 0.55 + 0.35 * Math.max(0, wave) : 0.015;
        rig.rightKnee.rotation.x = rig.leftKnee.rotation.x;
        rig.leftArm.rotation.x = pose === "toes" ? 0.72 : pose === "squat" ? -0.28 : 0.035 * wave;
        rig.rightArm.rotation.x = rig.leftArm.rotation.x;
        rig.leftArm.rotation.z = pose === "neck" ? -0.12 : 0;
        rig.rightArm.rotation.z = pose === "neck" ? 0.12 : 0;
      }
      renderer.render(scene, camera);
    }

    function dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(frame);
      if (resizeObserver) resizeObserver.disconnect();
      renderer.dispose();
      mounted.delete(canvas);
    }

    const resizeObserver = typeof ResizeObserver !== "undefined" ? new ResizeObserver(function () {
      if (!disposed) renderer.setSize(Math.max(1, canvas.clientWidth), Math.max(1, canvas.clientHeight), false);
    }) : null;
    if (resizeObserver) resizeObserver.observe(canvas);
    const api = {
      setPose: function (kind) {
        pose = kind || "idle";
        setStatus(canvas, "Нейтральный 3D-прототип · демонстрация движения: " + pose + ". Это не портрет Владимира Борисовича.");
      },
      setPaused: function (value) { paused = !!value; },
      dispose: dispose
    };
    mounted.set(canvas, api);
    setStatus(canvas, "Нейтральный 3D-прототип загружается. Это не портрет Гурного.");
    animate();
    return api;
  }

  function scan() {
    document.querySelectorAll("canvas[data-champion-avatar]").forEach(function (canvas) { create(canvas); });
  }
  window.YZChampionAvatar = {
    setPose: function (canvasOrId, kind) {
      const canvas = typeof canvasOrId === "string" ? document.getElementById(canvasOrId) : canvasOrId;
      const api = canvas && mounted.get(canvas);
      if (api) api.setPose(kind);
    },
    setPaused: function (canvasOrId, value) {
      const canvas = typeof canvasOrId === "string" ? document.getElementById(canvasOrId) : canvasOrId;
      const api = canvas && mounted.get(canvas);
      if (api) api.setPaused(value);
    },
    refresh: scan
  };
  const root = document.getElementById("main") || document.body;
  new MutationObserver(scan).observe(root, { childList: true, subtree: true });
  scan();
})();
