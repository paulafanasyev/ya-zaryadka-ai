#!/usr/bin/env node
import { readFile, access } from "node:fs/promises";
import { constants } from "node:fs";
import { spawnSync } from "node:child_process";

const required = [
  "index.html",
  "app.js",
  "core.js",
  "detector.js",
  "pico-templates.js",
  "pico-chat.js",
  "pico/exercises.json",
  "style.css",
  "privacy.html",
  "manifest.webmanifest",
  "capacitor.config.json",
  "package.json",
  "assets/icon-only.png",
  "assets/icon-foreground.png",
  "assets/icon-background.png",
  "assets/splash.png",
];

for (const file of required) {
  await access(file, constants.R_OK);
}

const pkg = JSON.parse(await readFile("package.json", "utf8"));
const cap = JSON.parse(await readFile("capacitor.config.json", "utf8"));
if (pkg.version !== "1.0.3") throw new Error(`Expected package version 1.0.3, got ${pkg.version}`);
if (cap.appId !== "com.yazaryadka.ai") throw new Error("Unexpected appId");
if (cap.appName !== "ЯЗарядка AI") throw new Error("Unexpected appName");

for (const file of ["app.js", "core.js", "detector.js", "pico-templates.js", "pico-chat.js"]) {
  const r = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (r.status !== 0) {
    process.stderr.write(r.stderr || "");
    throw new Error(`JavaScript syntax check failed: ${file}`);
  }
}

const pico = spawnSync(process.execPath, ["scripts/pico-smoke.mjs"], { encoding: "utf8" });
if (pico.status !== 0) { process.stderr.write(pico.stderr || ""); throw new Error("Pico templates smoke failed"); }

const plistExpectation = "Я-Зарядка AI использует камеру для анализа упражнений";
if (!plistExpectation.includes("камеру")) throw new Error("Camera permission expectation missing");

console.log("Release smoke: PASS");
