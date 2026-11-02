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
  const AVATAR_PROFILE = "gurny-photo-reference-v11";
  const PHOTO_FACE_CROP = Object.freeze({ x: 0, y: 0, width: 1, height: 1 });
  const PHOTO_FACE_DATA_URI = "data:image/jpeg;base64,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";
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
    function addPhotoFace(parent, fallbackDetails) {
      // The source frame includes wall and jacket around the face. Crop it to the actual
      // hairline/ears/beard bounds before mapping it, otherwise those areas become a
      // stretched photographic "mask" over the entire head.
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
    function addSovietChestMark(parent) {
      const canvas = document.createElement("canvas");
      canvas.width = 512; canvas.height = 160;
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = "bold 120px Georgia, 'Times New Roman', serif";
      ctx.shadowColor = "rgba(30, 12, 8, 0.22)"; ctx.shadowBlur = 5; ctx.shadowOffsetY = 3;
      ctx.lineJoin = "round"; ctx.lineWidth = 18; ctx.strokeStyle = "#d8b66f";
      ctx.strokeText("СССР", 256, 79);
      ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      ctx.lineWidth = 8; ctx.strokeStyle = "#8e2026"; ctx.strokeText("СССР", 256, 79);
      ctx.fillStyle = "#bd292e"; ctx.fillText("СССР", 256, 79);
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      const geometry = new THREE.PlaneGeometry(0.36, 0.112, 32, 8);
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
      mark.position.set(0, 0.48, 0);
      mark.renderOrder = 3;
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
      line(shoulder, [[side * 0.075, -0.035, 0.035], [side * 0.092, -0.17, 0.036], [side * 0.083, -0.31, 0.045]], 0.018, mat.red);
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
    capsule(rig.body, mat.skin, [0, 0.91, 0], 0.075, 0.16);

    // Zipper, collar folds and side piping follow the new torso's curved surface.
    line(rig.body, [[0, 0.12, 0.145], [0, 0.31, 0.195], [0, 0.54, 0.21], [0, 0.76, 0.195], [0, 0.86, 0.15]], 0.008, mat.zipper);
    line(rig.body, [[-0.27, 0.75, 0.13], [-0.19, 0.83, 0.16], [-0.11, 0.82, 0.19]], 0.018, mat.red);
    line(rig.body, [[0.27, 0.75, 0.13], [0.19, 0.83, 0.16], [0.11, 0.82, 0.19]], 0.018, mat.red);
    line(rig.body, [[-0.26, 0.7, 0.12], [-0.245, 0.48, 0.085], [-0.18, 0.18, 0.06]], 0.018, mat.red);
    line(rig.body, [[0.26, 0.7, 0.12], [0.245, 0.48, 0.085], [0.18, 0.18, 0.06]], 0.018, mat.red);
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
      // Лицевая фототекстура взята из подтверждённого исходного видео IMG_9844.MOV.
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
        setStatus(canvas, "3D-модель v11 отрисована; анимация запущена.");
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
