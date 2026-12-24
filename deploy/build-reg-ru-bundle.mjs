#!/usr/bin/env node
import { access, copyFile, cp, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'dist-reg-ru'));
const BUNDLE = path.join(OUT, 'ya-zaryadka-ai');
const PUBLIC = path.join(BUNDLE, 'public');
const RUSTORE = 'https://www.rustore.ru/catalog/app/app.vercel.yazaryadka';
const DOMAIN = 'https://xn----8sbapnu4bzhe.xn--p1ai';

async function exists(p) {
  try { await access(p); return true; } catch { return false; }
}

async function copyPublicTree(src, dest, rel = '') {
  const entries = await readdir(src, { withFileTypes: true });
  await mkdir(dest, { recursive: true });
  for (const entry of entries) {
    const name = entry.name;
    const relative = path.posix.join(rel.split(path.sep).join('/'), name);
    if (name === '.git' || name === '.github' || name === 'node_modules' ||
        name === 'android' || name === 'ios' || name === '.gradle' ||
        name === 'scripts' || name === 'www' || name === '.DS_Store' ||
        name.startsWith('.')) continue;
    if (rel === '' && ['package.json', 'package-lock.json', 'capacitor.config.json', 'README.md'].includes(name)) continue;
    if (entry.isDirectory()) {
      await copyPublicTree(path.join(src, name), path.join(dest, name), relative);
    } else if (entry.isFile()) {
      await copyFile(path.join(src, name), path.join(dest, name));
    }
  }
}

await rm(OUT, { recursive: true, force: true });
await mkdir(PUBLIC, { recursive: true });

for (const name of ['index.html', 'privacy.html', 'terms.html', 'pavel-afanasev-logo.svg', 'favicon.ico', 'robots.txt', 'sitemap.xml']) {
  const from = path.join(ROOT, name);
  if (await exists(from)) await copyFile(from, path.join(PUBLIC, name));
}

for (const dir of ['assets', 'download', 'web-app']) {
  const from = path.join(ROOT, dir);
  if (await exists(from)) await copyPublicTree(from, path.join(PUBLIC, dir));
}

for (const name of ['server.js', 'package.json', '.env.example', 'LICENSE', 'THIRD_PARTY_NOTICES.md']) {
  const from = path.join(ROOT, name);
  if (await exists(from)) await copyFile(from, path.join(BUNDLE, name));
}

await cp(path.join(ROOT, 'api'), path.join(BUNDLE, 'api'), {
  recursive: true,
  filter: (source) => !source.split(path.sep).some((part) => ['node_modules', '.git'].includes(part)),
});
await cp(path.join(ROOT, 'db'), path.join(BUNDLE, 'db'), { recursive: true });
await cp(path.join(ROOT, 'deploy'), path.join(BUNDLE, 'deploy'), {
  recursive: true,
  filter: (source) => {
    const rel = path.relative(path.join(ROOT, 'deploy'), source);
    if (!rel || rel === '.') return true;
    return !rel.split(path.sep).some((part) => ['build-reg-ru-bundle.mjs', '.git'].includes(part));
  },
});

const indexPath = path.join(PUBLIC, 'index.html');
let html = await readFile(indexPath, 'utf8');
html = html.replaceAll('https://ya-zaryadka-ai.vercel.app', DOMAIN);

const apkPath = path.join(PUBLIC, 'download', 'Ya-Zaryadka-AI.apk');
const apkIncluded = await exists(apkPath);
if (!apkIncluded) {
  html = html.replace(/href="download\\/Ya-Zaryadka-AI\\.apk"\\s+download/g, `href="${RUSTORE}" target="_blank" rel="noopener noreferrer"`);
  html = html.replaceAll('Скачать APK для Android', 'Скачать в RuStore');
  html = html.replace(/<p class="apk-note[^>]*>[\\s\\S]*?<\\/p>/, '<p class="apk-note rv" style="--i:3">Прямая ссылка на APK появится после добавления подписанного файла релиза. Пока приложение можно установить через RuStore.</p>');
  if (html.includes('download/Ya-Zaryadka-AI.apk')) throw new Error('В HTML осталась ссылка на отсутствующий APK');
}
await writeFile(indexPath, html, 'utf8');

async function verifyHtml(file, documentRoot) {
  const source = await readFile(file, 'utf8');
  const attr = /\\b(?:src|href|poster)\\s*=\\s*["']([^"']+)["']/gi;
  for (const match of source.matchAll(attr)) {
    const ref = match[1].trim();
    if (!ref || ref.startsWith('#') || /^(?:[a-z][a-z0-9+.-]*:|\\/\\/)/i.test(ref)) continue;
    const local = ref.split(/[?#]/, 1)[0];
    if (!local || local.startsWith('api/') || local.startsWith('/api/')) continue;
    if (local.startsWith('assets/presentation/')) continue;
    const target = local.startsWith('/') ? path.join(documentRoot, local.slice(1)) : path.resolve(path.dirname(file), local);
    if (!(await exists(target))) throw new Error(`Missing local web asset: ${path.relative(documentRoot, file)} -> ${ref}`);
    const info = await stat(target);
    if (info.isDirectory() && !(await exists(path.join(target, 'index.html')))) throw new Error(`Directory link has no index.html: ${ref}`);
  }
}

await verifyHtml(indexPath, PUBLIC);
await verifyHtml(path.join(PUBLIC, 'privacy.html'), PUBLIC);
await verifyHtml(path.join(PUBLIC, 'terms.html'), PUBLIC);
await verifyHtml(path.join(PUBLIC, 'web-app', 'index.html'), PUBLIC);

const expected = [
  'web-app/index.html','web-app/app.js','web-app/core.js','web-app/detector.js',
  'api/pico/chat.js','api/_pico/scope.js','api/champion-video.js',
  'deploy/install.sh','deploy/nginx-location.conf',
  'db/migrations/001_family_account_foundation.sql',
  'db/tests/family-schema-contract.test.cjs'
];
for (const rel of expected) {
  const target = rel.startsWith('web-app/') ? path.join(PUBLIC, rel) : path.join(BUNDLE, rel);
  if (!(await exists(target))) throw new Error('Bundle missing required file: ' + rel);
}

if (!(await exists(path.join(PUBLIC, 'web-app', 'vendor', 'mediapipe', 'pose_landmarker_lite.task')))) {
  throw new Error('Bundled MediaPipe pose model is missing; do not publish an offline-incomplete web app.');
}
if (!(await exists(path.join(PUBLIC, 'web-app', 'vendor', 'mediapipe', 'vision_bundle.mjs')))) throw new Error('Bundled MediaPipe runtime is missing.');
const finalIndex = await readFile(indexPath, 'utf8');
if (!finalIndex.includes('rel="canonical" href="' + DOMAIN + '/"')) throw new Error('Canonical URL not set to the REG.RU domain.');
if (finalIndex.includes('download/Ya-Zaryadka-AI.apk')) throw new Error('Deployment bundle has a broken direct APK link.');
if (finalIndex.includes('https://ya-zaryadka-ai.vercel.app/')) throw new Error('Vercel canonical/social URL remains in the production copy.');

console.log('REG.RU bundle sources verified.');
console.log('Domain: ' + DOMAIN);
console.log('APK included: ' + (apkIncluded ? 'yes' : 'no — missing APK buttons safely route to RuStore'));
console.log('Bundle directory: ' + BUNDLE);
