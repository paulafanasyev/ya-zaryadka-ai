import { build } from 'esbuild';

await build({
  entryPoints: ['assets/pico/pico-offline-ai-entry.mjs'],
  outfile: 'assets/pico/pico-offline-ai.bundle.js',
  bundle: true,
  platform: 'browser',
  format: 'iife',
  target: ['es2020'],
  minify: true,
  logLevel: 'info',
});
await build({
  entryPoints: ['assets/pico/pico-native-tts-entry.mjs'],
  outfile: 'assets/pico/pico-native-tts.bundle.js',
  bundle: true,
  platform: 'browser',
  format: 'iife',
  target: ['es2020'],
  minify: true,
  logLevel: 'info',
});
console.log('Pico offline AI bundle: generated');
console.log('Pico native TTS bridge bundle: generated');
