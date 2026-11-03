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
  const AVATAR_PROFILE = "gurny-video-multiview-2026-v13";
  const PHOTO_FACE_CROP = Object.freeze({ x: 0, y: 0, width: 1, height: 1 });
  const PHOTO_FACE_DATA_URI = "data:image/jpeg;base64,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";
  const PHOTO_PROFILE_DATA_URI = "data:image/jpeg;base64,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";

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
      blinkLid: new THREE.MeshStandardMaterial({ color: 0xc18d73, roughness: 0.82, transparent: true, opacity: 0.995, depthWrite: false }),
      jacket: new THREE.MeshStandardMaterial({ color: 0x18385e, roughness: 0.82 }),
      jacketLight: new THREE.MeshStandardMaterial({ color: 0x254a70, roughness: 0.82 }),
      jacketShade: new THREE.MeshStandardMaterial({ color: 0x102b4a, roughness: 0.9 }),
      red: new THREE.MeshStandardMaterial({ color: 0xb52b32, roughness: 0.82 }),
      piping: new THREE.MeshStandardMaterial({ color: 0xe6e3d9, roughness: 0.82 }),
      blue: new THREE.MeshStandardMaterial({ color: 0x244a72, roughness: 0.86 }),
      blueLight: new THREE.MeshStandardMaterial({ color: 0x42698d, roughness: 0.84 }),
      shoe: new THREE.MeshStandardMaterial({ color: 0xf1f0ea, roughness: 0.96 }),
      sole: new THREE.MeshStandardMaterial({ color: 0xd1d1cb, roughness: 0.96 }),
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
    function addPhotoFace(parent, fallbackDetails) {
      // 4K source: IMG_0073.MOV, 00:02:54. The image was cropped from the portrait-rotated
      // frame to preserve Gurny's hairline, facial proportions and goatee. The silhouette
      // mask below removes the surrounding gym/background before mapping onto the face.
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 676;
      const context = canvas.getContext("2d");
      const material = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        transparent: true, alphaTest: 0.001,
        depthWrite: false, side: THREE.DoubleSide,
        roughness: 0.86, metalness: 0.0
      });
      const sourceTexture = new THREE.TextureLoader().load(PHOTO_FACE_DATA_URI, function (loaded) {
        const image = loaded.image;
        if (!image || !image.width || !image.height || !context) {
          if (fallbackDetails) fallbackDetails.visible = true;
          return;
        }
        const sx = Math.round(image.width * PHOTO_FACE_CROP.x);
        const sy = Math.round(image.height * PHOTO_FACE_CROP.y);
        const sw = Math.round(image.width * PHOTO_FACE_CROP.width);
        const sh = Math.round(image.height * PHOTO_FACE_CROP.height);
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = "high";
        context.save();
        const kx = canvas.width / 190;
        const ky = canvas.height / 250;
        function traceFaceSilhouette(target) {
          target.beginPath();
          target.moveTo(94 * kx, 13 * ky);
          target.bezierCurveTo(65 * kx, 14 * ky, 45 * kx, 32 * ky, 37 * kx, 58 * ky);
          target.bezierCurveTo(28 * kx, 84 * ky, 31 * kx, 110 * ky, 35 * kx, 133 * ky);
          target.bezierCurveTo(39 * kx, 160 * ky, 47 * kx, 187 * ky, 65 * kx, 213 * ky);
          target.bezierCurveTo(78 * kx, 235 * ky, 95 * kx, 245 * ky, 112 * kx, 244 * ky);
          target.bezierCurveTo(135 * kx, 243 * ky, 154 * kx, 225 * ky, 166 * kx, 198 * ky);
          target.bezierCurveTo(178 * kx, 171 * ky, 181 * kx, 139 * ky, 179 * kx, 111 * ky);
          target.bezierCurveTo(177 * kx, 75 * ky, 164 * kx, 40 * ky, 143 * kx, 23 * ky);
          target.bezierCurveTo(127 * kx, 12 * ky, 109 * kx, 9 * ky, 94 * kx, 13 * ky);
          target.closePath();
        }
        traceFaceSilhouette(context);
        context.clip();
        context.drawImage(image, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
        context.restore();
        // Feather the silhouette edge by a few pixels so it blends into the 3D skull
        // at oblique angles instead of ending as a hard sticker boundary.
        const maskCanvas = document.createElement("canvas");
        maskCanvas.width = canvas.width;
        maskCanvas.height = canvas.height;
        const maskContext = maskCanvas.getContext("2d");
        if (maskContext) {
          maskContext.filter = "blur(18px)";
          maskContext.fillStyle = "#fff";
          traceFaceSilhouette(maskContext);
          maskContext.fill();
          context.globalCompositeOperation = "destination-in";
          context.drawImage(maskCanvas, 0, 0);
          context.globalCompositeOperation = "source-over";
        }
        const croppedTexture = new THREE.CanvasTexture(canvas);
        croppedTexture.colorSpace = THREE.SRGBColorSpace;
        croppedTexture.anisotropy = 4;
        croppedTexture.generateMipmaps = true;
        croppedTexture.minFilter = THREE.LinearMipmapLinearFilter;
        material.map = croppedTexture;
        material.needsUpdate = true;
        loaded.dispose();
        if (fallbackDetails) fallbackDetails.visible = false;
      }, undefined, function () {
        if (fallbackDetails) fallbackDetails.visible = true;
      });
      sourceTexture.colorSpace = THREE.SRGBColorSpace;
      sourceTexture.anisotropy = 4;

      // A smoothly subdivided front hemisphere follows the real skull silhouette;
      // subtle vertex relief keeps the bridge and tip of the nose from reading flat.
      const geometry = new THREE.SphereGeometry(1, 96, 112, 0, Math.PI, 0, Math.PI);
      geometry.scale(0.19, 0.275, 0.19);
      const position = geometry.attributes.position;
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i);
        const y = position.getY(i);
        const gaussian = (cx, cy, sx, sy) =>
          Math.exp(-Math.pow((x - cx) / sx, 2) - Math.pow((y - cy) / sy, 2));
        const noseBridge = 0.036 * gaussian(0, -0.03, 0.027, 0.09);
        const noseTip = 0.044 * gaussian(0, -0.082, 0.033, 0.032);
        // Low-amplitude facial relief makes the photographed face follow a lit 3D surface:
        // cheek planes, brow ridges, eye sockets and chin are shaped independently of texture.
        const cheekRelief =
          0.018 * gaussian(-0.105, -0.035, 0.064, 0.055) +
          0.018 * gaussian(0.105, -0.035, 0.064, 0.055);
        const browRelief =
          0.008 * gaussian(-0.077, 0.088, 0.045, 0.022) +
          0.008 * gaussian(0.077, 0.088, 0.045, 0.022);
        const eyeSocket =
          0.005 * gaussian(-0.077, 0.045, 0.042, 0.024) +
          0.005 * gaussian(0.077, 0.045, 0.042, 0.024);
        const chinRelief = 0.010 * gaussian(0, -0.185, 0.082, 0.035);
        const jawTaper = 1 - 0.11 * Math.pow(Math.max(0, (-y - 0.055) / 0.22), 1.25);
        position.setX(i, x * jawTaper);
        position.setZ(i, position.getZ(i) + noseBridge + noseTip + cheekRelief + browRelief + chinRelief - eyeSocket + 0.006);
      }
      position.needsUpdate = true;
      geometry.computeVertexNormals();
      const photo = new THREE.Mesh(geometry, material);
      photo.position.set(0, 0.015, 0);
      photo.renderOrder = 4;
      parent.add(photo);
      return photo;
    }

    function addProfilePhoto(parent, side, mirror) {
      const material = new THREE.MeshStandardMaterial({
        color: 0xffffff, transparent: true, alphaTest: 0.035,
        depthWrite: false, side: THREE.DoubleSide, roughness: 0.88
      });
      const geometry = new THREE.PlaneGeometry(0.285, 0.515, 24, 36);
      const pos = geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        pos.setZ(i, 0.018 * (1 - Math.pow(x / 0.1425, 2)));
      }
      pos.needsUpdate = true;
      geometry.computeVertexNormals();
      const photo = new THREE.Mesh(geometry, material);
      photo.position.set(side * 0.158, 0.002, 0);
      photo.rotation.y = side * Math.PI / 2;
      photo.visible = false;
      photo.renderOrder = 5;
      parent.add(photo);
      new THREE.TextureLoader().load(PHOTO_PROFILE_DATA_URI, function (loaded) {
        const canvas = document.createElement("canvas");
        canvas.width = 256; canvas.height = 311;
        const ctx = canvas.getContext("2d");
        if (!ctx || !loaded.image) return;
        ctx.save();
        ctx.beginPath();
        // Silhouette mask follows the real silver hair, forehead, nose, goatee and neck.
        ctx.moveTo(112, 20);
        ctx.bezierCurveTo(151, 7, 207, 22, 224, 70);
        ctx.bezierCurveTo(238, 102, 232, 139, 219, 160);
        ctx.lineTo(203, 174);
        ctx.lineTo(210, 193);
        ctx.bezierCurveTo(217, 212, 204, 236, 182, 252);
        ctx.bezierCurveTo(162, 268, 139, 278, 128, 289);
        ctx.lineTo(94, 303);
        ctx.lineTo(72, 283);
        ctx.bezierCurveTo(67, 255, 58, 224, 51, 197);
        ctx.bezierCurveTo(37, 169, 34, 130, 44, 91);
        ctx.bezierCurveTo(55, 49, 78, 27, 112, 20);
        ctx.closePath();
        ctx.clip();
        if (mirror) {
          ctx.translate(canvas.width, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(loaded.image, 0, 0, canvas.width, canvas.height);
        ctx.restore();
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 4;
        material.map = texture;
        material.needsUpdate = true;
        loaded.dispose();
        photo.userData.profileLoaded = true;
      }, undefined, function () {
        photo.userData.profileLoaded = false;
      });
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

    function makeTextTexture(text, width, height, color, font) {
      const canvas = document.createElement("canvas");
      canvas.width = width; canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, width, height);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = font;
      ctx.fillStyle = color;
      ctx.fillText(text, width / 2, height / 2);
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      return texture;
    }
    function addSovietChestMark(parent) {
      const canvas = document.createElement("canvas");
      canvas.width = 256; canvas.height = 256;
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, 256, 256);
      ctx.beginPath(); ctx.arc(128, 128, 116, 0, Math.PI * 2);
      ctx.fillStyle = "#d9b86e"; ctx.fill();
      ctx.beginPath(); ctx.arc(128, 128, 99, 0, Math.PI * 2);
      ctx.fillStyle = "#8b2028"; ctx.fill();
      ctx.beginPath(); ctx.arc(128, 128, 83, 0, Math.PI * 2);
      ctx.fillStyle = "#244a72"; ctx.fill();
      ctx.strokeStyle = "#f2d88e"; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.arc(128, 128, 92, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "#e8d18e";
      ctx.font = "bold 96px Georgia, serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("★", 128, 132);
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      const mark = new THREE.Mesh(new THREE.PlaneGeometry(0.118, 0.118), new THREE.MeshBasicMaterial({
        map: texture, transparent: true, side: THREE.DoubleSide, toneMapped: false
      }));
      mark.position.set(0.166, 0.68, 0.194);
      mark.renderOrder = 4;
      parent.add(mark);
      return mark;
    }
    function addSovietBackMark(parent) {
      const texture = makeTextTexture("СССР", 512, 160, "#f5f3ed", "bold 118px Arial, sans-serif");
      const geometry = new THREE.PlaneGeometry(0.49, 0.145, 24, 8);
      const p = geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i);
        p.setZ(i, -0.018 * (1 - Math.pow(x / 0.245, 2)));
      }
      p.needsUpdate = true;
      geometry.computeVertexNormals();
      const mark = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
        map: texture, transparent: true, side: THREE.DoubleSide, toneMapped: false
      }));
      mark.position.set(0, 0.62, -0.185);
      mark.rotation.y = Math.PI;
      mark.renderOrder = 4;
      parent.add(mark);
      return mark;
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
      line(shoulder, [[side * 0.075, -0.035, 0.035], [side * 0.092, -0.17, 0.036], [side * 0.083, -0.31, 0.045]], 0.018, mat.piping);
      line(elbow, [[side * 0.055, -0.04, 0.043], [side * 0.065, -0.19, 0.043], [side * 0.055, -0.32, 0.045]], 0.014, mat.piping);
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
    capsule(rig.body, mat.skin, [0, 0.91, 0], 0.075, 0.16);

    // Zipper, collar folds and side piping follow the new torso's curved surface.
    line(rig.body, [[0, 0.12, 0.145], [0, 0.31, 0.195], [0, 0.54, 0.21], [0, 0.76, 0.195], [0, 0.86, 0.15]], 0.008, mat.zipper);
    line(rig.body, [[-0.27, 0.75, 0.13], [-0.19, 0.83, 0.16], [-0.11, 0.82, 0.19]], 0.018, mat.piping);
    line(rig.body, [[0.27, 0.75, 0.13], [0.19, 0.83, 0.16], [0.11, 0.82, 0.19]], 0.018, mat.piping);
    line(rig.body, [[-0.26, 0.7, 0.12], [-0.245, 0.48, 0.085], [-0.18, 0.18, 0.06]], 0.018, mat.piping);
    line(rig.body, [[0.26, 0.7, 0.12], [0.245, 0.48, 0.085], [0.18, 0.18, 0.06]], 0.018, mat.piping);
    line(rig.body, [[-0.105, 0.84, 0.15], [-0.075, 0.76, 0.195], [0, 0.69, 0.21]], 0.009, mat.jacketShade);
    line(rig.body, [[0.105, 0.84, 0.15], [0.075, 0.76, 0.195], [0, 0.69, 0.21]], 0.009, mat.jacketShade);

    rig.head = new THREE.Group(); rig.head.position.set(0, 1.1, 0); rig.head.scale.setScalar(0.90); rig.body.add(rig.head);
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
    rig.photoBlinkLeft = ball(rig.head, mat.blinkLid, [-0.069, 0.02, 0.188], [0.043, 0.001, 0.007]);
    rig.photoBlinkRight = ball(rig.head, mat.blinkLid, [0.069, 0.02, 0.188], [0.043, 0.001, 0.007]);
    rig.photoBlinkLeft.renderOrder = 5;
    rig.photoBlinkRight.renderOrder = 5;
    // The photograph already contains real eyes. Synthetic eyelid overlays distort the
    // captured eyelids, so keep them disabled until a tracked facial rig is available.
    rig.photoBlinkLeft.visible = false;
    rig.photoBlinkRight.visible = false;
    rig.sovietInsignia = addSovietChestMark(rig.body);
    rig.sovietBackMark = addSovietBackMark(rig.body);
    rig.profileSilhouette = addProfileSilhouette(rig.head);
    rig.profilePhotoLeft = addProfilePhoto(rig.head, -1, false);
    rig.profilePhotoRight = addProfilePhoto(rig.head, 1, true);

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
      setStatus(canvas, "3D-графика недоступна в этом браузере или устройстве. Нужен включённый WebGL 2.");
      return null;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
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
    let pose = Object.prototype.hasOwnProperty.call(POSE_LABELS, canvas.dataset.avatarPose) ? canvas.dataset.avatarPose : "idle";
    let orbitPointer = null;
    let lastPointerX = 0;
    let orbitYaw = 0;
    const canInspect = canvas.dataset.avatarInteractive === "true";
    function updateProfileView() {
      const details = rig.profileSilhouette;
      const sideAngle = Math.sin(orbitYaw);
      const showSideDetails = Math.abs(sideAngle) > 0.75;
      if (rig.profilePhotoLeft) rig.profilePhotoLeft.visible = sideAngle > 0.75 && !!rig.profilePhotoLeft.userData.profileLoaded;
      if (rig.profilePhotoRight) rig.profilePhotoRight.visible = sideAngle < -0.75 && !!rig.profilePhotoRight.userData.profileLoaded;
      const realProfileVisible = !!((rig.profilePhotoLeft && rig.profilePhotoLeft.visible) ||
        (rig.profilePhotoRight && rig.profilePhotoRight.visible));
      if (details && details.beard) details.beard.visible = showSideDetails && !realProfileVisible;
      if (details && details.earsAndTemples) {
        details.earsAndTemples.forEach(function (part) { part.visible = showSideDetails && !realProfileVisible; });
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
    let paused = canvas.dataset.avatarPaused === "true";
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
      // Фототекстуры лица и профиля построены по исходному IMG_0073.MOV.
      const blinkPhase = t % 4.8;
      const blink = 1 - 0.96 * Math.exp(-Math.pow((blinkPhase - 0.13) / 0.045, 2));
      rig.eyeLeft.scale.y = 0.023 * blink;
      rig.eyeRight.scale.y = 0.023 * blink;
      const photoBlink = 0.001 + 0.022 * (1 - blink);
      rig.photoBlinkLeft.scale.y = photoBlink;
      rig.photoBlinkRight.scale.y = photoBlink;
      if (!paused) {
        const wave = Math.sin(t * 1.55);
        const bend = 0.5 + 0.5 * Math.sin(t * 1.3);
        const squat = pose === "squat";
        const twist = pose === "twist";
        const trunk = pose === "trunk";
        const toes = pose === "toes";
        const neck = pose === "neck";

        easePositionY(rig.root, squat ? -0.13 * bend : 0.008 * Math.sin(t * 1.8), poseEase);
        easePositionY(rig.body, 0.96 + 0.006 * Math.sin(t * 1.05), poseEase);

        // Each exercise has a distinct target pose; damped joint interpolation prevents
        // abrupt snapping when the coach switches to the next movement.
        easeRotation(rig.body, "x", trunk ? 0.20 * wave : toes ? 0.43 + 0.045 * wave : squat ? -0.025 * bend : 0.012 * wave, poseEase);
        easeRotation(rig.body, "y", twist ? 0.30 * wave : 0.015 * wave, poseEase);
        easeRotation(rig.body, "z", trunk ? 0.12 * Math.sin(t * 1.1) : 0.006 * wave, poseEase);

        easeRotation(rig.head, "z", neck ? 0.22 * wave : 0.012 * Math.sin(t), poseEase);
        easeRotation(rig.head, "x", neck ? 0.035 * Math.sin(t * 1.55) : -0.006 * Math.sin(t * 0.55), poseEase);
        easeRotation(rig.head, "y", twist ? -0.13 * wave : 0.014 * Math.sin(t * 0.62), poseEase);

        const legX = squat ? -0.20 * bend : 0.008 * wave;
        const kneeX = squat ? 0.82 * bend : 0.008;
        const ankleX = squat ? -0.15 * bend : 0;
        easeRotation(rig.leftLeg, "x", legX, poseEase);
        easeRotation(rig.rightLeg, "x", legX, poseEase);
        easeRotation(rig.leftKnee, "x", kneeX, poseEase);
        easeRotation(rig.rightKnee, "x", kneeX, poseEase);
        easeRotation(rig.leftAnkle, "x", ankleX, poseEase);
        easeRotation(rig.rightAnkle, "x", ankleX, poseEase);

        const armX = twist ? -0.68 : toes ? -0.48 : squat ? -0.32 * bend : 0.025 * wave;
        const armZ = twist ? 0.52 : neck ? 0.12 : squat ? 0.20 * bend : 0.018 * wave;
        const elbowX = twist ? -0.92 : toes ? -0.36 : squat ? -0.20 : neck ? -0.08 : 0;
        easeRotation(rig.leftArm, "x", armX, poseEase);
        easeRotation(rig.rightArm, "x", twist || toes || squat ? armX : -0.025 * wave, poseEase);
        easeRotation(rig.leftArm, "z", -armZ, poseEase);
        easeRotation(rig.rightArm, "z", armZ, poseEase);
        easeRotation(rig.leftElbow, "x", elbowX, poseEase);
        easeRotation(rig.rightElbow, "x", elbowX, poseEase);
      }
            renderer.render(scene, camera);
      if (!renderedOnce) {
        renderedOnce = true;
        canvas.dataset.avatarReady = "true";
        setStatus(canvas, "3D-прототип Гурного v13 отрисован; анимация запущена.");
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
    if (status) status.textContent = "Не удалось загрузить 3D-модуль. Проверь соединение и поддержку WebGL."; 
  });
});
