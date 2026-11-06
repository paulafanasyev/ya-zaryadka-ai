/**
 * Копирует Three.js из node_modules в web-app/vendor/three.
 *
 * Зачем: приложение — офлайн-PWA и Android/iOS-сборка. Импорт с CDN в
 * `avatar-stage.js` остаётся только аварийным фолбэком; основной путь — локальный
 * файл, который кладётся в `vendor/` на `npm install` и коммитится в репозиторий.
 *
 * Запускается из `postinstall` (web-app/package.json) и вручную:
 *   node scripts/vendor-three.mjs
 */
import { access, copyFile, mkdir } from "node:fs/promises";
import { constants } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const webAppDir = join(here, "..");
const srcDir = join(webAppDir, "node_modules", "three");
const dstDir = join(webAppDir, "vendor", "three");
const files = ["build/three.module.js", "build/three.core.js", "LICENSE"];

async function main() {
  try {
    await access(srcDir, constants.R_OK);
  } catch {
    console.warn("[vendor-three] node_modules/three не найден — vendor/three не обновлён.");
    console.warn("[vendor-three] Установите зависимости: cd web-app && npm install");
    return;
  }
  await mkdir(dstDir, { recursive: true });
  for (const file of files) {
    const from = join(srcDir, file);
    const to = join(dstDir, file.replace(/^build\//, ""));
    try {
      await copyFile(from, to);
      console.log(`[vendor-three] ${file} → vendor/three/${file.replace(/^build\//, "")}`);
    } catch (error) {
      console.warn(`[vendor-three] не удалось скопировать ${file}: ${error.message}`);
    }
  }
}

main().catch((error) => {
  console.error("[vendor-three] ошибка:", error);
  process.exitCode = 1;
});
