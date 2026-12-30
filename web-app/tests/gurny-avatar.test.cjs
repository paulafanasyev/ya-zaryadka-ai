/**
 * Проверки ассетов и конфигурации цифрового аватара Владимира Гурного.
 *
 * Запуск: node --test web-app/tests/gurny-avatar.test.mjs
 * Не требует браузера и зависимостей: читает файлы и проверяет инварианты,
 * которые легко сломать при обновлении аватара.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const WEB_APP = path.resolve(__dirname, "..");
const GURNY = path.join(WEB_APP, "assets", "champions", "gurny");

function pngSize(file) {
  const buf = fs.readFileSync(file);
  assert.equal(buf.toString("ascii", 12, 16), "IHDR", `${file}: не PNG`);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

function read(file) {
  return fs.readFileSync(file, "utf8");
}

test("ассеты аватара на месте и ожидаемого размера", () => {
  const decal = pngSize(path.join(GURNY, "face-decal.png"));
  assert.ok(decal.width >= 300 && decal.width <= 600, "декаль лица: ширина 300–600 px");
  const ratio = decal.width / decal.height;
  assert.ok(ratio > 0.6 && ratio < 0.85, `пропорции лица (${ratio.toFixed(3)}) в диапазоне 0.6–0.85`);

  const small = pngSize(path.join(GURNY, "face-decal-320.png"));
  assert.equal(small.width, 320, "мобильная декаль 320 px");

  const emblem = pngSize(path.join(GURNY, "emblem.png"));
  assert.equal(emblem.width, emblem.height, "эмблема квадратная");

  assert.ok(fs.statSync(path.join(GURNY, "portrait.jpg")).size > 20_000, "портрет для витрины");
  assert.ok(fs.statSync(path.join(GURNY, "portrait-320.jpg")).size > 5_000, "портрет 320");
});

test("палитра аватара: обязательные цвета в hex", () => {
  const palette = JSON.parse(read(path.join(GURNY, "palette.json")));
  for (const key of ["skin", "skinShadow", "hair", "hairLight", "beard", "beardLight", "jacket", "jacketShade", "jacketLight", "trim", "trouser", "emblem", "emblemGold"]) {
    assert.match(palette[key], /^#[0-9a-f]{6}$/, `${key}: hex-цвет`);
  }
  assert.ok(palette.jacket.toLowerCase() !== "#e8e6df", "куртка синяя, а не светлая");
});

test("модуль аватара: фото-декаль вместо встроенного base64 и версия профиля", () => {
  const src = read(path.join(WEB_APP, "assets", "champions", "avatar-stage.js"));
  assert.match(src, /gurny-photo-reference-v12/, "профиль v12");
  assert.match(src, /face-decal/, "используется фото-декаль из ассетов");
  assert.doesNotMatch(src, /PHOTO_FACE_DATA_URI/, "нет встроенного base64-лица");
  assert.doesNotMatch(src, /PHOTO_FACE_CROP/, "нет старого кропа всего фото");
  assert.match(src, /function addChestEmblem/, "эмблема на груди");
  assert.match(src, /setTalking/, "API речи для синхронизации с подсказками");
  assert.match(src, /prefers-reduced-motion/, "уважение reduced motion");
  assert.match(src, /avatarFailed/, "флаг ошибки для фото-фолбэка");
});

test("Three.js лежит локально: офлайн и APK без CDN", () => {
  const three = path.join(WEB_APP, "vendor", "three", "three.module.js");
  const core = path.join(WEB_APP, "vendor", "three", "three.core.js");
  assert.ok(fs.statSync(three).size > 300_000, "three.module.js > 300 КБ");
  assert.ok(fs.statSync(core).size > 500_000, "three.core.js > 500 КБ");
  assert.ok(fs.existsSync(path.join(WEB_APP, "vendor", "three", "LICENSE")), "лицензия Three.js");
  const pkg = JSON.parse(read(path.join(WEB_APP, "package.json")));
  assert.ok(pkg.devDependencies && pkg.devDependencies.three, "three в devDependencies");
  assert.match(pkg.scripts.postinstall, /vendor-three/);
});

test("аватар подключён к экрану «Зарядка чемпионов» и кэшу PWA", () => {
  const app = read(path.join(WEB_APP, "app.js"));
  assert.match(app, /data-champion-avatar/, "canvas в разметке чемпиона");
  assert.match(app, /championAvatarStatus/, "статус загрузки для скринридера");
  assert.match(app, /ensureAvatarModule/, "ленивая загрузка модуля");
  assert.match(app, /champion-avatar-photo/, "фото-фолбэк");
  assert.match(app, /setAvatarPose/, "позы аватара в комплексе");

  const sw = read(path.join(WEB_APP, "sw.js"));
  assert.match(sw, /assets\/champions\/avatar-stage\.js/, "avatar-stage в оболочке кэша");
  assert.match(sw, /yz-v24/, "версия кэша обновлена для финансового модуля и офлайн-ресурсов");

  const css = read(path.join(WEB_APP, "style.css"));
  assert.match(css, /\.champion-avatar-stage/, "стили сцены аватара");
});

test("декаль лица не содержит фона по краям (альфа-канал)", () => {
  const png = fs.readFileSync(path.join(GURNY, "face-decal.png"));
  assert.equal(png[25], 6, "RGBA (color type 6) — альфа есть");
  const src = read(path.join(GURNY, "..", "avatar-stage.js"));
  assert.match(src, /alphaTest/, "прозрачные края не рисуются как прямоугольник");
});
