// Базовый путь к ассетам аватара вычисляется один раз на этапе загрузки
// скрипта: он работает и из /web-app/, и со статической страницы сайта, где
// путь к аватару другой. document.currentScript недоступен внутри .then().
const AIKO_AVATAR_SCRIPT_SRC =
  (typeof document !== "undefined" && document.currentScript && document.currentScript.src) || "";

import("../../vendor/three/three.module.js").catch(function () {
  // Vercel static previews may not run the npm postinstall asset-vendoring step.
  // Fall back to the pinned CDN build; CSP already allows cdn.jsdelivr.net.
  return import("https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js");
}).then(function (THREE) {
(function () {
  "use strict";

  const mounted = new WeakMap();
  const active = new Map();
  const failed = new WeakSet();
  const TARGET_FPS = 30;
  const AVATAR_PROFILE = "gurny-photo-reference-v12";
  // Фото-декаль и палитра собраны скриптом web-app/scripts/gurny-avatar.py
  // из набора референсных фото (см. docs/CHAMPION_AVATAR.md).
  const ASSET_BASE = (function () {
    if (typeof window !== "undefined" && window.__YZ_AVATAR_BASE) return window.__YZ_AVATAR_BASE;
    const src = AIKO_AVATAR_SCRIPT_SRC;
    if (!src) return "assets/champions/gurny/";
    return src.replace(/avatar-stage\.js(?:\?.*)?$/, "") + "gurny/";
  })();
  // Фото проецируется не на всю голову, а на её лицевую часть: глаза декали
  // попадают на уровень глаз модели (±0.078, 0.045).
  const FACE_UV = Object.freeze({ u0: 0.16, u1: 0.84, v0: 0.22, v1: 0.84 });
  const PALETTE = Object.freeze({
    skin: 0xe2b6a1, skinShadow: 0xc08a7c,
    hair: 0xb6aea3, hairLight: 0xded9d0, beard: 0xd3cfc8, beardLight: 0xefebe4,
    brow: 0xa9a29a, wrinkle: 0xa47b6c,
    jacket: 0x2c4ca2, jacketLight: 0x3358bb, jacketShade: 0x162d72,
    trouser: 0x1b2740, trouserLight: 0x26365a,
    trim: 0xf4f6fa, zipper: 0x8c9096, emblem: 0xb3322f, emblemGold: 0xd8a63a,
    shoe: 0xe9e9e4, sole: 0x7a7d7a, floor: 0x77917d
  });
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
      skin: new THREE.MeshStandardMaterial({ color: PALETTE.skin, roughness: 0.72 }),
      skinShade: new THREE.MeshStandardMaterial({ color: PALETTE.skinShadow, roughness: 0.9 }),
      hair: new THREE.MeshStandardMaterial({ color: PALETTE.hair, roughness: 0.94 }),
      hairLight: new THREE.MeshStandardMaterial({ color: PALETTE.hairLight, roughness: 0.92 }),
      beard: new THREE.MeshStandardMaterial({ color: PALETTE.beard, roughness: 0.96 }),
      beardLight: new THREE.MeshStandardMaterial({ color: PALETTE.beardLight, roughness: 0.96 }),
      eyeWhite: new THREE.MeshStandardMaterial({ color: 0xf2eee6, roughness: 0.5 }),
      iris: new THREE.MeshStandardMaterial({ color: 0x59483b, roughness: 0.42 }),
      pupil: new THREE.MeshStandardMaterial({ color: 0x211d19, roughness: 0.35 }),
      brow: new THREE.MeshStandardMaterial({ color: PALETTE.brow, roughness: 0.95 }),
      wrinkle: new THREE.MeshStandardMaterial({ color: PALETTE.wrinkle, roughness: 1 }),
      blinkLid: new THREE.MeshStandardMaterial({ color: 0xc18d73, roughness: 0.82, transparent: true, opacity: 0.995, depthWrite: false }),
      jacket: new THREE.MeshStandardMaterial({ color: PALETTE.jacket, roughness: 0.68 }),
      jacketLight: new THREE.MeshStandardMaterial({ color: PALETTE.jacketLight, roughness: 0.78 }),
      jacketShade: new THREE.MeshStandardMaterial({ color: PALETTE.jacketShade, roughness: 0.88 }),
      red: new THREE.MeshStandardMaterial({ color: PALETTE.emblem, roughness: 0.74 }),
      trim: new THREE.MeshStandardMaterial({ color: PALETTE.trim, roughness: 0.62 }),
      blue: new THREE.MeshStandardMaterial({ color: PALETTE.trouser, roughness: 0.9 }),
      blueLight: new THREE.MeshStandardMaterial({ color: PALETTE.trouserLight, roughness: 0.86 }),
      shoe: new THREE.MeshStandardMaterial({ color: PALETTE.shoe, roughness: 0.9 }),
      sole: new THREE.MeshStandardMaterial({ color: PALETTE.sole, roughness: 0.96 }),
      zipper: new THREE.MeshStandardMaterial({ color: PALETTE.zipper, metalness: 0.45, roughness: 0.5 }),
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
    function addPhotoFace(parent, fallbackDetails) {
      // Полусфера-лицо с фото-декаллью: UV сжимаются до лицевой части сферы,
      // поэтому фото не растягивается на всю голову и не «плывёт» на висках.
      const geometry = new THREE.SphereGeometry(1, 56, 64, 0, Math.PI, 0, Math.PI);
      geometry.scale(0.186, 0.270, 0.184);
      const uv = geometry.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i,
          FACE_UV.u0 + uv.getX(i) * (FACE_UV.u1 - FACE_UV.u0),
          FACE_UV.v0 + uv.getY(i) * (FACE_UV.v1 - FACE_UV.v0));
      }
      uv.needsUpdate = true;
      // Фото уже содержит светотень, поэтому рельеф только намечает объём:
      // амплитуды в 2.5 раза ниже, чем у «слепой» головы, иначе получается
      // двойной нос и двойные скулы.
      const position = geometry.attributes.position;
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i);
        const y = position.getY(i);
        const gaussian = (cx, cy, sx, sy) =>
          Math.exp(-Math.pow((x - cx) / sx, 2) - Math.pow((y - cy) / sy, 2));
        const noseBridge = 0.012 * gaussian(0, -0.03, 0.027, 0.09);
        const noseTip = 0.017 * gaussian(0, -0.082, 0.033, 0.032);
        const cheekRelief =
          0.009 * gaussian(-0.105, -0.035, 0.064, 0.055) +
          0.009 * gaussian(0.105, -0.035, 0.064, 0.055);
        const browRelief =
          0.004 * gaussian(-0.077, 0.088, 0.045, 0.022) +
          0.004 * gaussian(0.077, 0.088, 0.045, 0.022);
        const eyeSocket =
          0.003 * gaussian(-0.077, 0.045, 0.042, 0.024) +
          0.003 * gaussian(0.077, 0.045, 0.042, 0.024);
        const chinRelief = 0.006 * gaussian(0, -0.185, 0.082, 0.035);
        position.setZ(i, position.getZ(i) + noseBridge + noseTip + cheekRelief + browRelief + chinRelief - eyeSocket + 0.003);
      }
      position.needsUpdate = true;
      geometry.computeVertexNormals();
      const material = new THREE.MeshStandardMaterial({
        transparent: true, alphaTest: 0.02, depthWrite: false,
        side: THREE.DoubleSide, roughness: 0.92, metalness: 0.0
      });
      const small = (window.innerWidth || 1024) * (window.innerHeight || 768) < 480 * 900;
      const texture = new THREE.TextureLoader().load(
        ASSET_BASE + (small ? "face-decal-320.png" : "face-decal.png"),
        function (loaded) {
          loaded.colorSpace = THREE.SRGBColorSpace;
          loaded.anisotropy = 4;
          loaded.generateMipmaps = true;
          loaded.minFilter = THREE.LinearMipmapLinearFilter;
          if (fallbackDetails) fallbackDetails.visible = false;
        },
        undefined,
        function () {
          if (fallbackDetails) fallbackDetails.visible = true;
        }
      );
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      material.map = texture;
      const photo = new THREE.Mesh(geometry, material);
      photo.position.set(0, 0.015, 0);
      photo.renderOrder = 4;
      parent.add(photo);
      return photo;
    }
    function addProfileSilhouette(parent) {
      // Retain a continuous skull under the frontal photo texture: the photo-load fallback
      // hides only the procedural face blockout, not the head volume.
      const skull = ball(parent, mat.skin, [0, 0.015, -0.006], [0.19, 0.275, 0.188]);
      skull.castShadow = true; skull.receiveShadow = true;

      // Short silver hair remains visible from the side and rear when the frontal texture is active.
      const rearHairGeometry = new THREE.SphereGeometry(1, 32, 24, Math.PI, Math.PI, 0, 2.02);
      const rearHair = new THREE.Mesh(rearHairGeometry, mat.hair);
      rearHair.position.set(0, 0.005, -0.008);
      rearHair.scale.set(0.19, 0.273, 0.187);
      rearHair.castShadow = true; rearHair.receiveShadow = true;
      parent.add(rearHair);

      const upperHairGeometry = new THREE.SphereGeometry(1, 36, 22, 0, Math.PI * 2, 0, 1.52);
      const upperHair = new THREE.Mesh(upperHairGeometry, mat.hair);
      upperHair.position.set(0, 0.018, -0.006);
      upperHair.scale.set(0.19, 0.23, 0.19);
      upperHair.castShadow = true; upperHair.receiveShadow = true;
      parent.add(upperHair);

      // Subtle combed strands on the rear crown, matching the short swept silver hair in the reference.
      for (let i = -2; i <= 2; i++) {
        const x = i * 0.045;
        line(parent, [[x * 0.7, 0.215, -0.045], [x, 0.247, -0.085], [x * 1.08, 0.226, -0.13]], 0.0026, mat.hairLight);
      }

      // Depth cues from the confirmed near-profile view around 02:45 in IMG_9844.MOV.
      // Keep these forms behind the frontal photo surface so the face reads in 3D from oblique views.
      const beardShape = new THREE.Shape();
      beardShape.moveTo(-0.116, -0.092);
      beardShape.bezierCurveTo(-0.15, -0.12, -0.142, -0.205, -0.102, -0.238);
      beardShape.bezierCurveTo(-0.065, -0.27, -0.022, -0.286, 0, -0.292);
      beardShape.bezierCurveTo(0.035, -0.286, 0.083, -0.263, 0.11, -0.232);
      beardShape.bezierCurveTo(0.144, -0.192, 0.147, -0.123, 0.116, -0.092);
      beardShape.bezierCurveTo(0.07, -0.112, -0.07, -0.112, -0.116, -0.092);
      const beardGeometry = new THREE.ExtrudeGeometry(beardShape, {
        depth: 0.075, bevelEnabled: true, bevelSegments: 3,
        steps: 1, bevelSize: 0.018, bevelThickness: 0.018, curveSegments: 16
      });
      const beard = new THREE.Mesh(beardGeometry, mat.beard);
      beard.position.set(0, 0.005, 0.025);
      beard.castShadow = true; beard.receiveShadow = true;
      parent.add(beard);
      const profile = [];
      for (const side of [-1, 1]) {
        const ear = ball(parent, mat.skin, [side * 0.181, -0.004, 0.008], [0.024, 0.046, 0.032]);
        ear.castShadow = true;
        const temple = ball(parent, mat.hairLight, [side * 0.166, 0.075, -0.008], [0.025, 0.095, 0.09]);
        temple.castShadow = true;
        profile.push(ear, temple);
      }
      return { skull: skull, rearHair: rearHair, upperHair: upperHair, beard: beard, earsAndTemples: profile };
    }
    function addSovietChestMark(parent, y, z, rotationY) {
      const canvas = document.createElement("canvas");
      canvas.width = 512; canvas.height = 160;
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = "bold 74px Arial, sans-serif";
      ctx.shadowColor = "rgba(30, 12, 8, 0.22)"; ctx.shadowBlur = 5; ctx.shadowOffsetY = 3;
      ctx.lineJoin = "round"; ctx.lineWidth = 18; ctx.strokeStyle = "#d8b66f";
      ctx.strokeText("СССР", 256, 79);
      ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      ctx.lineWidth = 8; ctx.strokeStyle = "#8e2026"; ctx.strokeText("СССР", 256, 79);
      ctx.fillStyle = "#e8cda8"; ctx.fillText("СССР", 256, 79);
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      const geometry = new THREE.PlaneGeometry(0.44, 0.13, 32, 8);
      const position = geometry.attributes.position;
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i);
        position.setZ(i, Math.sqrt(Math.max(0.012, 0.218 * 0.218 - x * x)) + 0.006);
      }
      position.needsUpdate = true;
      geometry.computeVertexNormals();
      const material = new THREE.MeshBasicMaterial({
        map: texture, transparent: true, depthWrite: false,
        side: THREE.DoubleSide, toneMapped: false
      });
      const mark = new THREE.Mesh(geometry, material);
      mark.position.set(0, y, z);
      mark.rotation.y = rotationY;
      mark.renderOrder = 3;
      parent.add(mark);
      return mark;
    }
    function addChestEmblem(parent) {
      // Значок вырезан из фото и лежит на груди как небольшая фото-декаль:
      // сохраняет реальный вид эмблемы, но не тянется на всю куртку.
      const material = new THREE.MeshStandardMaterial({
        transparent: true, alphaTest: 0.02, depthWrite: false,
        roughness: 0.72, metalness: 0.04
      });
      const texture = new THREE.TextureLoader().load(ASSET_BASE + "emblem.png", undefined, undefined,
        function () { material.visible = false; });
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      material.map = texture;
      const geometry = new THREE.PlaneGeometry(0.13, 0.13, 8, 8);
      const position = geometry.attributes.position;
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i);
        position.setZ(i, 0.84 * Math.sqrt(Math.max(0.012, 0.265 * 0.265 - Math.pow(x + 0.14, 2))) + 0.006);
      }
      position.needsUpdate = true;
      geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(0.14, 0.68, -0.02);
      mesh.renderOrder = 3;
      parent.add(mesh);
      return mesh;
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
      line(shoulder, [[side * 0.075, -0.035, 0.035], [side * 0.092, -0.17, 0.036], [side * 0.083, -0.31, 0.045]], 0.018, mat.trim);
      line(elbow, [[side * 0.055, -0.04, 0.043], [side * 0.065, -0.19, 0.043], [side * 0.055, -0.32, 0.045]], 0.014, mat.red);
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

    // Continuous tailored torso with a defined shoulder line and a gently tapered waist.
    // The surface remains a single smooth shell instead of stacked capsule-shaped blocks.
    capsule(rig.body, mat.blue, [0, 0.08, 0], 0.19, 0.13);
    const jacketProfile = [
      new THREE.Vector2(0.145, 0.09),
      new THREE.Vector2(0.185, 0.13),
      new THREE.Vector2(0.215, 0.23),
      new THREE.Vector2(0.245, 0.43),
      new THREE.Vector2(0.27, 0.62),
      new THREE.Vector2(0.305, 0.77),
      new THREE.Vector2(0.302, 0.84),
      new THREE.Vector2(0.255, 0.91),
      new THREE.Vector2(0.13, 0.95)
    ];
    const jacketGeometry = new THREE.LatheGeometry(jacketProfile, 56);
    jacketGeometry.scale(1, 1, 0.84);
    mesh(rig.body, jacketGeometry, mat.jacketLight, [0, 0, 0]);
    ball(rig.body, mat.jacket, [-0.25, 0.75, 0], [0.105, 0.15, 0.2]);
    ball(rig.body, mat.jacket, [0.25, 0.75, 0], [0.105, 0.15, 0.2]);
    capsule(rig.body, mat.skin, [0, 0.90, 0], 0.062, 0.20);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.017, 10, 36), mat.jacket);
    collar.rotation.x = Math.PI / 2; collar.position.set(0, 0.885, 0); collar.castShadow = true;
    rig.body.add(collar);
    [-0.012, 0.014].forEach(function (dy) {
      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.005, 8, 36), mat.trim);
      trim.rotation.x = Math.PI / 2; trim.position.set(0, 0.885 + dy, 0);
      rig.body.add(trim);
    });

    // Zipper, collar folds and side piping follow the new torso's curved surface.
    line(rig.body, [[0, 0.12, 0.145], [0, 0.31, 0.195], [0, 0.54, 0.21], [0, 0.76, 0.195], [0, 0.86, 0.15]], 0.008, mat.zipper);
    line(rig.body, [[-0.27, 0.75, 0.13], [-0.19, 0.83, 0.16], [-0.11, 0.82, 0.19]], 0.018, mat.trim);
    line(rig.body, [[0.27, 0.75, 0.13], [0.19, 0.83, 0.16], [0.11, 0.82, 0.19]], 0.018, mat.trim);
    line(rig.body, [[-0.26, 0.7, 0.12], [-0.245, 0.48, 0.085], [-0.18, 0.18, 0.06]], 0.018, mat.trim);
    line(rig.body, [[0.26, 0.7, 0.12], [0.245, 0.48, 0.085], [0.18, 0.18, 0.06]], 0.018, mat.trim);
    line(rig.body, [[-0.105, 0.84, 0.15], [-0.075, 0.76, 0.195], [0, 0.69, 0.21]], 0.009, mat.jacketShade);
    line(rig.body, [[0.105, 0.84, 0.15], [0.075, 0.76, 0.195], [0, 0.69, 0.21]], 0.009, mat.jacketShade);

    rig.head = new THREE.Group(); rig.head.position.set(0, 1.1, 0); rig.head.scale.setScalar(0.85); rig.body.add(rig.head);
    rig.faceDetails = new THREE.Group(); rig.head.add(rig.faceDetails);
    ball(rig.faceDetails, mat.skin, [0, 0.015, 0], [0.2, 0.275, 0.19]);
    ball(rig.faceDetails, mat.skin, [0, -0.105, 0.045], [0.16, 0.155, 0.15]);
    ball(rig.faceDetails, mat.skin, [-0.205, -0.005, 0], [0.046, 0.078, 0.055]);
    ball(rig.faceDetails, mat.skin, [0.205, -0.005, 0], [0.046, 0.078, 0.055]);
    // Receding grey hairline and silver temples are separated for later grooming detail.
    ball(rig.faceDetails, mat.hair, [0, 0.195, -0.005], [0.205, 0.095, 0.178]);
    ball(rig.faceDetails, mat.hairLight, [-0.162, 0.11, -0.005], [0.06, 0.13, 0.145]);
    ball(rig.faceDetails, mat.hairLight, [0.162, 0.11, -0.005], [0.06, 0.13, 0.145]);
    for (let i = 0; i < 5; i++) {
      const x = -0.12 + i * 0.06;
      line(rig.faceDetails, [[x, 0.245, -0.02], [x + 0.012, 0.27, 0.035], [x + 0.02, 0.255, 0.105]], 0.004, mat.hairLight);
    }
    rig.eyeLeft = ball(rig.faceDetails, mat.eyeWhite, [-0.077, 0.045, 0.174], [0.043, 0.023, 0.018]);
    rig.eyeRight = ball(rig.faceDetails, mat.eyeWhite, [0.077, 0.045, 0.174], [0.043, 0.023, 0.018]);
    ball(rig.faceDetails, mat.iris, [-0.077, 0.044, 0.192], [0.013, 0.015, 0.008]);
    ball(rig.faceDetails, mat.iris, [0.077, 0.044, 0.192], [0.013, 0.015, 0.008]);
    ball(rig.faceDetails, mat.pupil, [-0.077, 0.044, 0.199], [0.006, 0.009, 0.004]);
    ball(rig.faceDetails, mat.pupil, [0.077, 0.044, 0.199], [0.006, 0.009, 0.004]);
    line(rig.faceDetails, [[-0.125, 0.085, 0.175], [-0.08, 0.103, 0.184], [-0.035, 0.087, 0.176]], 0.009, mat.brow);
    line(rig.faceDetails, [[0.035, 0.087, 0.176], [0.08, 0.103, 0.184], [0.125, 0.085, 0.175]], 0.009, mat.brow);
    ball(rig.faceDetails, mat.skinShade, [0, -0.005, 0.184], [0.026, 0.061, 0.035]);
    ball(rig.faceDetails, mat.skin, [0, -0.047, 0.21], [0.036, 0.025, 0.03]);
    ball(rig.faceDetails, mat.skinShade, [-0.014, -0.067, 0.202], [0.007, 0.008, 0.01]);
    ball(rig.faceDetails, mat.skinShade, [0.014, -0.067, 0.202], [0.007, 0.008, 0.01]);
    // Grey moustache and short beard form an editable facial blockout, not a final likeness.
    ball(rig.faceDetails, mat.beard, [0, -0.12, 0.16], [0.13, 0.105, 0.085]);
    ball(rig.faceDetails, mat.beardLight, [0, -0.18, 0.12], [0.105, 0.105, 0.08]);
    ball(rig.faceDetails, mat.beardLight, [-0.052, -0.099, 0.208], [0.064, 0.026, 0.032], [0, 0, -0.15]);
    ball(rig.faceDetails, mat.beardLight, [0.052, -0.099, 0.208], [0.064, 0.026, 0.032], [0, 0, 0.15]);
    for (let i = 0; i < 7; i++) {
      const x = -0.075 + i * 0.025;
      line(rig.faceDetails, [[x, -0.17, 0.195], [x * 0.8, -0.225, 0.17], [x * 0.45, -0.26, 0.12]], 0.0035, mat.beardLight);
    }
    for (let i = 0; i < 3; i++) {
      const y = 0.133 - i * 0.018;
      line(rig.faceDetails, [[-0.085, y, 0.15], [0, y - 0.006, 0.174], [0.085, y, 0.15]], 0.0028, mat.wrinkle);
    }
    line(rig.faceDetails, [[-0.12, 0.015, 0.151], [-0.14, -0.02, 0.144], [-0.13, -0.052, 0.14]], 0.003, mat.wrinkle);
    line(rig.faceDetails, [[0.12, 0.015, 0.151], [0.14, -0.02, 0.144], [0.13, -0.052, 0.14]], 0.003, mat.wrinkle);
    rig.facePhoto = addPhotoFace(rig.head, rig.faceDetails);
    // Small translucent skin lids sit just above the photo texture and animate real blinks.
    rig.photoBlinkLeft = ball(rig.head, mat.blinkLid, [-0.076, 0.089, 0.176], [0.041, 0.001, 0.015]);
    rig.photoBlinkRight = ball(rig.head, mat.blinkLid, [0.076, 0.089, 0.176], [0.041, 0.001, 0.015]);
    rig.photoBlinkLeft.renderOrder = 5;
    rig.photoBlinkRight.renderOrder = 5;
    // Веки анимируются поверх фото-декали: закрывают глаза на время моргания,
    // но не перекрывают текстуру постоянно.
    rig.photoBlinkLeft.visible = false;
    rig.photoBlinkRight.visible = false;
    rig.sovietInsignia = addSovietChestMark(rig.body, 0.56, -0.02, Math.PI);
    rig.chestEmblem = addChestEmblem(rig.body);
    rig.profileSilhouette = addProfileSilhouette(rig.head);

    arm(-1); arm(1); leg(-1); leg(1);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(0.68, 48), mat.floor);
    floor.rotation.x = -Math.PI / 2; floor.position.y = 0.012; rig.root.add(floor);
    return rig;
  }
  function create(canvas) {
    if (!canvas || mounted.has(canvas) || failed.has(canvas)) return mounted.get(canvas);
    canvas.dataset.avatarReady = "false";
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: canvas, alpha: true, antialias: false,
        powerPreference: "low-power", stencil: false, depth: true
      });
    } catch (error) {
      failed.add(canvas);
      canvas.dataset.avatarReady = "false";
      canvas.dataset.avatarFailed = "true";
      setStatus(canvas, "3D-графика недоступна в этом браузере или устройстве. Нужен включённый WebGL 2.");
      return null;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    const scene = new THREE.Scene();
    const avatarView = canvas.dataset.avatarView === "portrait" ? "portrait" : "full";
    const portraitView = avatarView === "portrait";
    const camera = new THREE.PerspectiveCamera(portraitView ? 24 : 34, 0.75, 0.1, 30);
    if (portraitView) {
      // A dedicated close-up lets the face be judged at useful mobile pixel size.
      // The full-body view remains unchanged for exercise form and joint inspection.
      camera.position.set(0, 2.06, 1.70);
      camera.lookAt(0, 2.06, 0);
    } else {
      camera.position.set(0, 1.45, 4.85);
      camera.lookAt(0, 1.18, 0);
    }
    scene.add(new THREE.HemisphereLight(0xffffff, 0x52685b, 2.15));
    const key = new THREE.DirectionalLight(0xffffff, 2.1);
    key.position.set(-3, 5, 4);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xc5f0d0, 0.75);
    fill.position.set(3, 2, -2);
    scene.add(fill);

    const rig = buildMannequin(scene);
    let pose = "idle";
    let orbitPointer = null;
    let lastPointerX = 0;
    let orbitYaw = 0;
    const canInspect = canvas.dataset.avatarInteractive === "true";
    function updateProfileView() {
      const details = rig.profileSilhouette;
      const showSideDetails = Math.abs(Math.sin(orbitYaw)) > 0.75;
      if (details && details.beard) details.beard.visible = showSideDetails;
      if (details && details.earsAndTemples) {
        details.earsAndTemples.forEach(function (part) { part.visible = showSideDetails; });
      }
      canvas.dataset.avatarYaw = orbitYaw.toFixed(3);
    }
    updateProfileView();
    function onPointerDown(event) {
      if (!canInspect || (typeof event.button === "number" && event.button !== 0)) return;
      orbitPointer = event.pointerId;
      lastPointerX = event.clientX;
      try { canvas.setPointerCapture(event.pointerId); } catch (error) {}
      canvas.classList.add("is-dragging");
      event.preventDefault();
    }
    function onPointerMove(event) {
      if (orbitPointer === null || event.pointerId !== orbitPointer) return;
      const deltaX = event.clientX - lastPointerX;
      lastPointerX = event.clientX;
      const nextYaw = orbitYaw + deltaX * 0.009;
      orbitYaw = portraitView
        ? Math.max(-0.62, Math.min(0.62, nextYaw))
        : ((nextYaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      rig.root.rotation.y = orbitYaw;
      updateProfileView();
    }
    function onPointerUp(event) {
      if (orbitPointer === null || event.pointerId !== orbitPointer) return;
      orbitPointer = null;
      canvas.classList.remove("is-dragging");
      try { canvas.releasePointerCapture(event.pointerId); } catch (error) {}
    }
    function onDoubleClick() {
      orbitYaw = 0;
      rig.root.rotation.y = 0;
      updateProfileView();
    }
    const reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    let paused = false;
    let talking = false;
    let requestedVisible = !canvas.hidden;
    let inViewport = typeof IntersectionObserver === "undefined";
    let frame = 0;
    let lastFrameAt = 0;
    let renderedOnce = false;
    let disposed = false;
    const clock = new THREE.Clock();
    function easeRotation(object, axis, target, factor) {
      object.rotation[axis] += (target - object.rotation[axis]) * factor;
    }
    function easePositionY(object, target, factor) {
      object.position.y += (target - object.position.y) * factor;
    }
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
      const delta = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      const poseEase = 1 - Math.exp(-delta * 10);
      // Лицевая фототекстура взята из подтверждённого исходного видео IMG_9844.MOV.
      const blinkPhase = reduceMotion ? 0.5 : t % 4.8;
      const blink = 1 - 0.96 * Math.exp(-Math.pow((blinkPhase - 0.13) / 0.045, 2));
      rig.eyeLeft.scale.y = 0.023 * blink;
      rig.eyeRight.scale.y = 0.023 * blink;
      const photoBlink = 0.001 + 0.026 * (1 - blink);
      rig.photoBlinkLeft.scale.y = photoBlink;
      rig.photoBlinkRight.scale.y = photoBlink;
      if (!paused && !reduceMotion) {
        const wave = Math.sin(t * 1.55);
        const bend = 0.5 + 0.5 * Math.sin(t * 1.3);
        const squat = pose === "squat";
        const twist = pose === "twist";
        const trunk = pose === "trunk";
        const toes = pose === "toes";
        const neck = pose === "neck";

        easePositionY(rig.root, squat ? -0.26 * bend : 0.008 * Math.sin(t * 1.8), poseEase);
        easePositionY(rig.body, 0.96 + 0.006 * Math.sin(t * 1.05), poseEase);

        // Each exercise has a distinct target pose; damped joint interpolation prevents
        // abrupt snapping when the coach switches to the next movement.
        easeRotation(rig.body, "x", trunk ? 0.55 * wave : toes ? 0.95 + 0.045 * wave : squat ? -0.025 * bend : 0.012 * wave, poseEase);
        easeRotation(rig.body, "y", twist ? 0.30 * wave : 0.015 * wave, poseEase);
        easeRotation(rig.body, "z", trunk ? 0.12 * Math.sin(t * 1.1) : 0.006 * wave, poseEase);

        easeRotation(rig.head, "z", neck ? 0.12 * wave : 0.012 * Math.sin(t), poseEase);
        easeRotation(rig.head, "x", neck ? 0.28 * Math.sin(t * 1.55) : -0.006 * Math.sin(t * 0.55), poseEase);
        easeRotation(rig.head, "y", twist ? -0.13 * wave : 0.014 * Math.sin(t * 0.62), poseEase);

        const legX = squat ? -0.20 * bend : 0.008 * wave;
        const kneeX = squat ? 1.10 * bend : 0.008;
        const ankleX = squat ? -0.15 * bend : 0;
        easeRotation(rig.leftLeg, "x", legX, poseEase);
        easeRotation(rig.rightLeg, "x", legX, poseEase);
        easeRotation(rig.leftKnee, "x", kneeX, poseEase);
        easeRotation(rig.rightKnee, "x", kneeX, poseEase);
        easeRotation(rig.leftAnkle, "x", ankleX, poseEase);
        easeRotation(rig.rightAnkle, "x", ankleX, poseEase);

        const armX = twist ? -0.68 : toes ? -0.85 : squat ? -0.85 * bend : 0.025 * wave;
        const armZ = twist ? 0.52 : neck ? 0.12 : squat ? 0.20 * bend : 0.018 * wave;
        const elbowX = twist ? -0.92 : toes ? -0.36 : squat ? -0.20 : neck ? -0.08 : 0;
        easeRotation(rig.leftArm, "x", armX, poseEase);
        easeRotation(rig.rightArm, "x", twist || toes || squat ? armX : -0.025 * wave, poseEase);
        easeRotation(rig.leftArm, "z", -armZ, poseEase);
        easeRotation(rig.rightArm, "z", armZ, poseEase);
        easeRotation(rig.leftElbow, "x", elbowX, poseEase);
        easeRotation(rig.rightElbow, "x", elbowX, poseEase);

        if (talking && pose === "idle") {
          // Речь показывается мягким кивком и наклоном головы: фото-декаль уже
          // имеет открытый рот, поэтому не рисуем поверх него синтетические губы.
          easeRotation(rig.head, "x", -0.012 - 0.02 * Math.abs(Math.sin(t * 7.5)), poseEase);
          easeRotation(rig.head, "z", 0.015 * Math.sin(t * 3.1), poseEase);
        }
      }
            renderer.render(scene, camera);
      if (!renderedOnce) {
        renderedOnce = true;
        canvas.dataset.avatarReady = "true";
        setStatus(canvas, "Цифровой аватар готов: стилизованная 3D-модель по фотографиям.");
      }
      frame = requestAnimationFrame(animate);
    }

    function disposeObject(object) {
      const geometries = new Set();
      const materials = new Set();
      const textures = new Set();
      object.traverse(function (child) {
        if (!child.isMesh) return;
        if (child.geometry) geometries.add(child.geometry);
        const list = Array.isArray(child.material) ? child.material : [child.material];
        list.forEach(function (material) {
          if (!material) return;
          materials.add(material);
          Object.keys(material).forEach(function (key) {
            const value = material[key];
            if (value && value.isTexture) textures.add(value);
          });
        });
      });
      geometries.forEach(function (geometry) { geometry.dispose(); });
      materials.forEach(function (material) { if (material.dispose) material.dispose(); });
      textures.forEach(function (texture) { texture.dispose(); });
    }
    function onContextLost(event) {
      event.preventDefault();
      paused = true;
      renderedOnce = false;
      canvas.dataset.avatarReady = "false";
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      setStatus(canvas, "3D-контекст потерян. Обнови страницу, чтобы восстановить аватар.");
    }
    function onContextRestored() {
      paused = false;
      renderedOnce = false;
      canvas.dataset.avatarReady = "false";
      setStatus(canvas, "3D-контекст восстановлен. Аватар снова готов к отображению.");
      syncRender();
    }
    canvas.addEventListener("webglcontextlost", onContextLost, false);
    canvas.addEventListener("webglcontextrestored", onContextRestored, false);
    if (canInspect) {
      canvas.addEventListener("pointerdown", onPointerDown);
      canvas.addEventListener("pointermove", onPointerMove);
      canvas.addEventListener("pointerup", onPointerUp);
      canvas.addEventListener("pointercancel", onPointerUp);
      canvas.addEventListener("dblclick", onDoubleClick);
    }

    function dispose() {
      if (disposed) return;
      disposed = true;
      canvas.dataset.avatarReady = "false";
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      if (resizeObserver) resizeObserver.disconnect();
      if (intersectionObserver) intersectionObserver.disconnect();
      document.removeEventListener("visibilitychange", syncRender);
      window.removeEventListener("scroll", syncRender, true);
      window.removeEventListener("resize", syncRender);
      canvas.removeEventListener("webglcontextlost", onContextLost, false);
      canvas.removeEventListener("webglcontextrestored", onContextRestored, false);
      if (canInspect) {
        canvas.removeEventListener("pointerdown", onPointerDown);
        canvas.removeEventListener("pointermove", onPointerMove);
        canvas.removeEventListener("pointerup", onPointerUp);
        canvas.removeEventListener("pointercancel", onPointerUp);
        canvas.removeEventListener("dblclick", onDoubleClick);
      }
      canvas.classList.remove("is-dragging");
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
        setStatus(canvas, "Цифровой аватар · " + (POSE_LABELS[pose] || "исходное положение") +
        ". Стилизованная 3D-модель по фотографиям.");
        syncRender();
      },
      setPaused: function (value) {
        paused = !!value;
        syncRender();
      },
      setTalking: function (value) {
        talking = !!value;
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
    setStatus(canvas, "Загружаем цифровой аватар по фотографиям Владимира Гурного.");
    setTimeout(function () {
      if (!renderedOnce && !disposed && canvas.isConnected) {
        canvas.dataset.avatarFailed = "true";
        setStatus(canvas, "3D-аватар не загрузился. Показываем фотографию чемпиона.");
      }
    }, 15000);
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
    let canvas = typeof canvasOrId === "string" ? document.getElementById(canvasOrId) : canvasOrId;
    if (!canvas) canvas = document.querySelector("canvas[data-champion-avatar]");
    return canvas && mounted.get(canvas);
  }
  window.YZChampionAvatar = {
    profile: AVATAR_PROFILE,
    setPose: function (canvasOrId, kind) { const api = getApi(canvasOrId); if (api) api.setPose(kind); },
    setPaused: function (canvasOrId, value) { const api = getApi(canvasOrId); if (api) api.setPaused(value); },
    setTalking: function (canvasOrId, value) { const api = getApi(canvasOrId); if (api) api.setTalking(value); },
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
    if (status) status.textContent = "Не удалось загрузить 3D-модуль. Проверь соединение и поддержку WebGL."; 
  });
});
