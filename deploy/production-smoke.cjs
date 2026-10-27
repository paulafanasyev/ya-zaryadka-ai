'use strict';

const assert = require('node:assert/strict');
const { app } = require('../server.js');

(async () => {
  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });
    const address = server.address();
    const base = 'http://127.0.0.1:' + address.port;

    const home = await fetch(base + '/');
    assert.equal(home.status, 200, 'homepage must load');
    assert.match(home.headers.get('content-type') || '', /text\/html/);
    const html = await home.text();
    assert.match(html, /Я-Зарядка AI/);
    assert.doesNotMatch(html, /href="download\/Ya-Zaryadka-AI\.apk"/, 'no broken self-hosted APK CTA');

    const health = await fetch(base + '/api/health');
    assert.equal(health.status, 200);
    assert.match(health.headers.get('x-content-type-options') || '', /nosniff/);
    const healthBody = await health.json();
    assert.equal(healthBody.ok, true);
    assert.equal(typeof healthBody.aiConfigured, 'boolean');
    assert.equal('apiKey' in healthBody, false);

    const chatStatus = await fetch(base + '/api/pico/chat');
    assert.equal(chatStatus.status, 200);
    const chatBody = await chatStatus.json();
    assert.equal(typeof chatBody.configured, 'boolean');
    assert.equal('key' in chatBody, false);

    const emptyChat = await fetch(base + '/api/pico/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: '' }),
    });
    assert.equal(emptyChat.status, 400, 'empty prompt must be rejected before model access');

    const badVideo = await fetch(base + '/api/champion-video?file=../../server.js');
    assert.equal(badVideo.status, 404, 'video proxy must reject non-allowlisted file names');

    const hiddenDependency = await fetch(base + '/node_modules/express/package.json');
    assert.equal(hiddenDependency.status, 404, 'server dependencies must not be exposed as public files');

    console.log('Production HTTP smoke: PASS (homepage, health, chat status/validation, video allowlist, dependency isolation).');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
