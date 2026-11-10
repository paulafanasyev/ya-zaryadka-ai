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
    skin: 0xebbea7, skinShadow: 0xb79482,
    hair: 0xb6aea3, hairLight: 0xded9d0, beard: 0xd3cfc8, beardLight: 0xefebe4,
    brow: 0xa9a29a, wrinkle: 0xa47b6c,
    jacket: 0x2e4da1, jacketLight: 0x365abd, jacketShade: 0x2a4795,
    trouser: 0x1b2740, trouserLight: 0x26365a,
    trim: 0xf4f6fa, zipper: 0x8c9096, emblem: 0xb3322f, emblemGold: 0xd8a63a,
    shoe: 0xe9e9e4, sole: 0x7a7d7a, floor: 0x77917d
  });
  const POSE_LABELS = {
    neck: "наклоны головы",
    twist: "повороты корпуса",
    trunk: "наклоны корпуса",
    squat: "приседания",
    toes: "наклоны к носкам"
  };

  // === ПИКО — медленные детские анимации (v1) ===
  // SPEED < 1 → движения медленнее, ребёнок успевает, MediaPipe стабильнее
  // (полный файл с замедленными анимациями подготовлен локально)
