import { build } from 'esbuild';

await build({
  entryPoints: ['assets/pico/pico-offline-ai-entry.mjs'],
  outfile: 'assets/pico/pico-offline-ai.bundle.js',
  bundle: true,
  platform: 'browser',
  format: 'iife',
  target: ['es2020'],
  minify: true,
  external: ['@mediapipe/tasks-genai'],
  logLevel: 'info',
});
console.log('Pico offline AI bundle: generated');
