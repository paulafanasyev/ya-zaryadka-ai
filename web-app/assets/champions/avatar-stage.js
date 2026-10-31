import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";

(function () {
  "use strict";

  const mounted = new WeakMap();
  const TARGET_FPS = 30;
  const FRAME_MS = 1000 / TARGET_FPS;

  function setStatus(canvas, message) {
    const id = canvas && canvas.dataset ? canvas.dataset.status : "";
    const target = id ? document.getElementById(id) : null;
    if (target) target.textContent = message;
  }

  function buildMannequin(scene) {
    const rig = {};
    const materials = {
      skin: new THREE.MeshStandardMaterial({ color: 0xc99573, roughness: 0.78 }),
      shirt: new THREE.MeshStandardMaterial({ color: 0x2f8b4a, roughness: 0.72 }),
      shirtLight: new THREE.MeshStandardMaterial({ color: 0x54b66a, roughness: 0.72 }),
      trousers: new THREE.MeshStandardMaterial({ color: 0x283b33, roughness: 0.86 }),
      shoes: new THREE.MeshStandardMaterial({ color: 0xd7ded4, roughness: 0.88 }),
      hair: new THREE.MeshStandardMaterial({ color: 0x55483d, roughness: 0.9 }),
      eyeWhite: new THREE.MeshStandardMaterial({ color: 0xf4f3ed, roughness: 0.45 }),
      eyeDark: new THREE.MeshStandardMaterial({ color: 0x3c3028, roughness: 0.36 }),
      accent: new THREE.MeshStandardMaterial({ color: 0xe8c35d, metalness: 0.18, roughness: 0.5 })
    };

    function capsule(parent, radius, length, material, x, y, z) {
      const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 4, 12), material);
      mesh.position.set(x || 0, y || 0, z || 0);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }
    function sphere(parent, radius, material, x, y, z, sx, sy, sz) {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 20, 16), material);
      mesh.position.set(x || 0, y || 0, z || 0);
      mesh.scale.set(sx || 1, sy || 1, sz || 1);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }
    function arm(side) {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.37, 1.73, 0);
      rig.body.add(shoulder);
      capsule(shoulder, 0.105, 0.24, materials.shirt, 0, -0.18, 0);
      sphere(shoulder, 0.105, materials.shirt, 0, -0.35, 0);
      const elbow = new THREE.Group();
      elbow.position.y = -0.37;
      shoulder.add(elbow);
      capsule(elbow, 0.078, 0.25, materials.skin, 0, -0.18, 0);
      sphere(elbow, 0.068, materials.skin, 0, -0.35, 0);
      const hand = sphere(elbow, 0.075, materials.skin, 0, -0.44, 0.015, 0.92, 1.08, 0.72);
      rig[side < 0 ? "leftArm" : "rightArm"] = shoulder;
      rig[side < 0 ? "leftElbow" : "rightElbow"] = elbow;
      rig[side < 0 ? "leftHand" : "rightHand"] = hand;
    }
    function leg(side) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.15, 0.96, 0);
      rig.root.add(hip);
      capsule(hip, 0.12, 0.36, materials.trousers, 0, -0.20, 0);
      sphere(hip, 0.11, materials.trousers, 0, -0.40, 0);
      const knee = new THREE.Group();
      knee.position.y = -0.40;
      hip.add(knee);
      capsule(knee, 0.09, 0.36, materials.trousers, 0, -0.19, 0);
      const ankle = new THREE.Group();
      ankle.position.y = -0.39;
      knee.add(ankle);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.34), materials.shoes);
      foot.position.set(0, -0.04, 0.09);
      foot.castShadow = true;
      foot.receiveShadow = true;
      ankle.add(foot);
      sphere(ankle, 0.075, materials.shoes, 0, -0.01, 0.15, 1.05, 0.72, 1.35);
      rig[side < 0 ? "leftLeg" : "rightLeg"] = hip;
      rig[side < 0 ? "leftKnee" : "rightKnee"] = knee;
      rig[side < 0 ? "leftAnkle" : "rightAnkle"] = ankle;
    }

    rig.root = new THREE.Group();
    scene.add(rig.root);
    rig.body = new THREE.Group();
    rig.root.add(rig.body);

    capsule(rig.body, 0.275, 0.53, materials.shirt, 0, 1.37, 0);
    const chest = sphere(rig.body, 0.335, materials.shirt, 0, 1.63, 0, 1.12, 0.58, 0.78);
    chest.scale.x *= 1.0;
    capsule(rig.body, 0.19, 0.15, materials.trousers, 0, 0.96, 0);
    capsule(rig.body, 0.085, 0.18, materials.skin, 0, 1.91, 0);

    rig.head = new THREE.Group();
    rig.head.position.set(0, 2.08, 0);
    rig.body.add(rig.head);
    sphere(rig.head, 0.245, materials.skin, 0, 0, 0, 0.92, 1.10, 0.94);
    // Neutral facial details make the generic demonstrator readable without copying a real person's face.
    sphere(rig.head, 0.052, materials.skin, -0.228, -0.005, 0, 0.75, 1.1, 0.75);
    sphere(rig.head, 0.052, materials.skin, 0.228, -0.005, 0, 0.75, 1.1, 0.75);
    sphere(rig.head, 0.037, materials.eyeWhite, -0.087, 0.044, 0.207, 1.0, 0.72, 0.58);
    sphere(rig.head, 0.037, materials.eyeWhite, 0.087, 0.044, 0.207, 1.0, 0.72, 0.58);
    sphere(rig.head, 0.018, materials.eyeDark, -0.084, 0.043, 0.232);
    sphere(rig.head, 0.018, materials.eyeDark, 0.09, 0.043, 0.232);
    capsule(rig.head, 0.014, 0.045, materials.hair, -0.087, 0.104, 0.198);
    capsule(rig.head, 0.014, 0.045, materials.hair, 0.087, 0.104, 0.198);
    sphere(rig.head, 0.045, materials.skin, 0, -0.035, 0.215, 0.68, 1.12, 0.92);
    capsule(rig.head, 0.014, 0.055, materials.eyeDark, 0, -0.103, 0.208);
    sphere(rig.head, 0.25, materials.hair, 0, 0.13, -0.025, 0.98, 0.48, 0.96);
    sphere(rig.head, 0.09, materials.hair, -0.19, 0.035, -0.015, 0.58, 1.35, 0.85);
    sphere(rig.head, 0.09, materials.hair, 0.19, 0.035, -0.015, 0.58, 1.35, 0.85);

    arm(-1);
    arm(1);
    leg(-1);
    leg(1);

    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.34, 0.012), materials.shirtLight);
    seam.position.set(0, 1.39, 0.275);
    rig.body.add(seam);
    const badge = new THREE.Mesh(new THREE.CircleGeometry(0.047, 20), materials.accent);
    badge.position.set(0.13, 1.53, 0.275);
    rig.body.add(badge);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(0.62, 40),
      new THREE.MeshBasicMaterial({ color: 0x6f9479, transparent: true, opacity: 0.18 })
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
      renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        alpha: true,
        antialias: false,
        powerPreference: "low-power",
        stencil: false,
        depth: true
      });
    } catch (error) {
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
    let visible = !canvas.hidden;
    let frame = 0;
    let lastFrameAt = 0;
    let disposed = false;
    const clock = new THREE.Clock();
    const resizeObserver = typeof ResizeObserver !== "undefined" ? new ResizeObserver(function () {
      syncRender();
    }) : null;
    const intersectionObserver = typeof IntersectionObserver !== "undefined" ? new IntersectionObserver(function (entries) {
      visible = !!(entries[0] && entries[0].isIntersecting);
      syncRender();
    }, { threshold: 0.01 }) : null;

    function shouldRender() {
      if (disposed || paused || document.hidden || canvas.hidden || !canvas.isConnected) return false;
      if (intersectionObserver && !visible) return false;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      return width > 2 && height > 2;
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
        rig.leftElbow.rotation.x = pose === "toes" ? -0.25 : 0;
        rig.rightElbow.rotation.x = pose === "toes" ? -0.25 : 0;
      }
      renderer.render(scene, camera);
      frame = requestAnimationFrame(animate);
    }

    function disposeObject(object) {
      object.traverse(function (child) {
        if (!child.isMesh) return;
        if (child.geometry) child.geometry.dispose();
        const list = Array.isArray(child.material) ? child.material : [child.material];
        list.forEach(function (material) {
          if (material && material.dispose) material.dispose();
        });
      });
    }
    function dispose() {
      if (disposed) return;
      disposed = true;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      if (resizeObserver) resizeObserver.disconnect();
      if (intersectionObserver) intersectionObserver.disconnect();
      document.removeEventListener("visibilitychange", syncRender);
      disposeObject(scene);
      renderer.dispose();
      try { renderer.forceContextLoss(); } catch (error) {}
      mounted.delete(canvas);
    }

    if (resizeObserver) resizeObserver.observe(canvas);
    if (intersectionObserver) intersectionObserver.observe(canvas);
    document.addEventListener("visibilitychange", syncRender);
    const api = {
      setPose: function (kind) {
        pose = kind || "idle";
        setStatus(canvas, "Нейтральный 3D-прототип · демонстрация движения: " + pose + ". Это не портрет Владимира Борисовича.");
        syncRender();
      },
      setPaused: function (value) {
        paused = !!value;
        syncRender();
      },
      setVisible: function (value) {
        visible = !!value;
        syncRender();
      },
      dispose: dispose
    };
    mounted.set(canvas, api);
    setStatus(canvas, "Нейтральный 3D-прототип загружается. Это не портрет Гурного.");
    syncRender();
    return api;
  }

  function scan() {
    document.querySelectorAll("canvas[data-champion-avatar]").forEach(function (canvas) { create(canvas); });
  }
  function getApi(canvasOrId) {
    const canvas = typeof canvasOrId === "string" ? document.getElementById(canvasOrId) : canvasOrId;
    return canvas && mounted.get(canvas);
  }
  window.YZChampionAvatar = {
    setPose: function (canvasOrId, kind) {
      const api = getApi(canvasOrId);
      if (api) api.setPose(kind);
    },
    setPaused: function (canvasOrId, value) {
      const api = getApi(canvasOrId);
      if (api) api.setPaused(value);
    },
    setVisible: function (canvasOrId, value) {
      const api = getApi(canvasOrId);
      if (api) api.setVisible(value);
    },
    refresh: scan
  };

  const root = document.getElementById("main") || document.body;
  new MutationObserver(scan).observe(root, { childList: true, subtree: true });
  scan();
})();
