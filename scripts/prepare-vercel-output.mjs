'use strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const output = path.join(root, '.vercel-output');
const excludedDirs = new Set([
  '.git', '.github', '.vercel', '.vercel-output',
  'backend', 'migrations', 'deploy', 'tests', 'node_modules',
  'coverage', 'dist', 'build', 'android', 'ios', 'docs', 'scripts'
]);
const excludedFiles = new Set([
  'package.json', 'package-lock.json', 'Dockerfile', 'docker-compose.yml',
  '.env', '.env.example', 'server.js'
]);
fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output, { recursive: true });

function copyTree(from, to) {
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const name = entry.name;
    if (entry.isSymbolicLink()) continue;
    if (entry.isDirectory()) {
      if (excludedDirs.has(name)) continue;
      const target = path.join(to, name);
      fs.mkdirSync(target, { recursive: true });
      copyTree(path.join(from, name), target);
      continue;
    }
    if (!entry.isFile() || excludedFiles.has(name) || name.startsWith('.env.')) continue;
    const source = path.join(from, name);
    const target = path.join(to, name);
    fs.copyFileSync(source, target);
  }
}
copyTree(root, output);
for (const required of ['index.html', 'web-app/index.html', 'web-app/parent-account.js', 'web-app/assets/pico/coloring-library.js', 'web-app/assets/pico/ai-settings.js', 'api/pico/chat.js', 'api/champion-video.js']) {
  if (!fs.existsSync(path.join(output, required))) throw new Error('Vercel static output missing ' + required);
}
for (const forbidden of ['backend', 'migrations', 'Dockerfile', 'docker-compose.yml', '.env.example', 'package.json', 'server.js']) {
  if (fs.existsSync(path.join(output, forbidden))) throw new Error('Private backend file leaked into Vercel output: ' + forbidden);
}
console.log('Prepared Vercel static output; backend source and database migrations excluded.');
