#!/usr/bin/env node
// Copies the exact Three.js package build into the offline app assets.
// The library is pinned in package.json; its MIT license is shipped alongside it.
import { copyFile, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PKG = join(ROOT, "node_modules", "three");
const OUT = join(ROOT, "vendor", "three");
const EXPECTED_VERSION = "0.187.0";
const strict = !!process.env.CI && !process.env.YZ_THREE_OPTIONAL;

function bail(message) {
  if (strict) {
    console.error("✗ Three.js: " + message);
    process.exit(1);
  }
  console.warn("! Three.js: " + message + ". 3D mode will use the original-video fallback.");
  process.exit(0);
}

if (!existsSync(join(PKG, "package.json"))) bail("npm package three is missing; run npm install");
const manifest = JSON.parse(await readFile(join(PKG, "package.json"), "utf8"));
if (manifest.version !== EXPECTED_VERSION) {
  bail("expected three@" + EXPECTED_VERSION + ", received " + manifest.version);
}
const source = join(PKG, "build", "three.module.js");
const license = join(PKG, "LICENSE");
if (!existsSync(source) || !existsSync(license)) bail("package build or MIT LICENSE is missing");
const size = (await stat(source)).size;
if (size < 500_000) bail("three.module.js is unexpectedly small (" + size + " bytes)");

await mkdir(OUT, { recursive: true });
await copyFile(source, join(OUT, "three.module.js"));
await copyFile(license, join(OUT, "LICENSE"));
await writeFile(join(OUT, "SOURCE.txt"), [
  "three@" + manifest.version,
  "Source: npm package three",
  "Build: build/three.module.js",
  "License: MIT (LICENSE file in this directory)",
  "Copied by web-app/scripts/vendor-three.mjs",
  ""
].join("\n"));

console.log("Three.js " + manifest.version + " embedded for offline use (" + size + " bytes, MIT license included).");
