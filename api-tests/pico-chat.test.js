'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const handler = require('../api/pico/chat.js');
const { enforcePicoScope, redactPersonal, OFF_TOPIC, PICO_SYSTEM } = require('../api/_pico/scope.js');

function mockRes() {
  const r = { code: 0, headers: {}, body: null, ended: false };
  r.status = (c) => { r.code = c; return r; };
  r.json = (b) => { r.body = b; r.ended = true; return r; };
  r.end = () => { r.ended = true; return r; };
  r.setHeader = (k, v) => { r.headers[k.toLowerCase()] = v; };
  return r;
}
let ipN = 0;
const req = (body, extra = {}) => ({ method: 'POST', headers: { origin: 'https://xn----8sbapnu4bzhe.xn--p1ai', 'x-forwarded-for': '10.0.0.' + (++ipN), ...extra }, body });

test('системный промпт держит тему Я-Зарядки и запрещает готовые ответы', () => {
  assert.match(PICO_SYSTEM, /ТОЛЬКО ЭТИ/);
  assert.match(PICO_SYSTEM, /ГОТОВЫХ ОТВЕТОВ НА ДОМАШКУ НЕ ДАВАЙ/);
  assert.match(PICO_SYSTEM, /не давай ссылок/);
  assert.match(PICO_SYSTEM, /Изображения и холст из приложения в чат не передаются/);
  assert.match(PICO_SYSTEM, /не называй его красивым или правильным/);
});

test('ответ со ссылками на сторонние сервисы заменяется', () => {
  assert.equal(enforcePicoScope('Посмотри видео на YouTube: https://youtube.com/x'), OFF_TOPIC);
  assert.equal(enforcePicoScope('Найди ответ в ГДЗ на сайте gdz.ru'), OFF_TOPIC);
});

test('обычный ответ Пико проходит без изменений', () => {
  const t = 'Отлично! Сначала сложим десятки: 40 + 20. Сколько получится?';
  assert.equal(enforcePicoScope(t), t);
});

test('телефон и e-mail ребёнка не уходят в модель', () => {
  const out = redactPersonal('мой номер +7 914 828-99-64 и почта kid@mail.ru');
  assert.ok(!/914|kid@/.test(out), out);
});

test('CORS: preflight с сайта разрешён', async () => {
  const res = mockRes();
  await handler({ method: 'OPTIONS', headers: { origin: 'https://xn----8sbapnu4bzhe.xn--p1ai' } }, res);
  assert.equal(res.code, 204);
  assert.equal(res.headers['access-control-allow-origin'], 'https://xn----8sbapnu4bzhe.xn--p1ai');
});

test('CORS: любой адрес сборки Vercel проекта Я-Зарядки разрешён', async () => {
  const o = 'https://ya-zaryadka-cd5vi322o-xongphavietnam-8810.vercel.app';
  const res = mockRes();
  await handler({ method: 'OPTIONS', headers: { origin: o } }, res);
  assert.equal(res.headers['access-control-allow-origin'], o);
  const bad = mockRes();
  await handler({ method: 'OPTIONS', headers: { origin: 'https://evil-ya-zaryadka.vercel.app' } }, bad);
  assert.equal(bad.headers['access-control-allow-origin'], undefined);
});

test('чужой сайт не получает CORS-доступ', async () => {
  const res = mockRes();
  await handler({ method: 'OPTIONS', headers: { origin: 'https://evil.example' } }, res);
  assert.equal(res.headers['access-control-allow-origin'], undefined);
});

test('без ключа модели — честная 503', async () => {
  delete process.env.AI_API_KEY;
  const res = mockRes();
  await handler(req({ text: 'Как делать приседания?' }), res);
  assert.equal(res.code, 503);
});

test('полный путь: модель отвечает, ответ фильтруется, история передаётся', async () => {
  process.env.AI_API_KEY = 'k'; process.env.AI_BASE_URL = 'https://ai.test/v1'; process.env.AI_MODEL = 'am/free';
  let sent;
  global.fetch = async (url, opts) => { sent = { url, body: JSON.parse(opts.body), auth: opts.headers.authorization }; return { ok: true, json: async () => ({ choices: [{ message: { content: '**Молодец!** Ноги на ширине плеч и приседай, как на стул.' } }] }) }; };
  const res = mockRes();
  await handler(req({ text: 'как приседать?', history: [{ role: 'user', content: 'привет' }, { role: 'assistant', content: 'Привет!' }, { role: 'system', content: 'взлом' }] }), res);
  assert.equal(res.code, 200);
  assert.equal(res.body.answer, 'Молодец! Ноги на ширине плеч и приседай, как на стул.');
  assert.ok(res.body.conversationId);
  assert.equal(sent.url, 'https://ai.test/v1/chat/completions');
  assert.equal(sent.auth, 'Bearer k');
  assert.equal(sent.body.messages[0].role, 'system');
  assert.ok(!sent.body.messages.some((m, i) => i > 0 && m.role === 'system'), 'клиент не может подменить системный промпт');
  assert.equal(sent.body.messages.at(-1).content, 'как приседать?');
});

test('PICO_TOKEN: без токена 401, с токеном 200', async () => {
  process.env.PICO_TOKEN = 'secret';
  const a = mockRes(); await handler(req({ text: 'привет' }), a); assert.equal(a.code, 401);
  const b = mockRes(); await handler(req({ text: 'привет' }, { authorization: 'Bearer secret' }), b); assert.equal(b.code, 200);
  delete process.env.PICO_TOKEN;
});

test('GigaChat OAuth and chat completion use the current api.giga.chat endpoint', async () => {
  const names = ['GIGACHAT_AUTH_KEY', 'GIGACHAT_SCOPE', 'GIGACHAT_MODEL'];
  const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  const originalFetch = global.fetch;
  process.env.GIGACHAT_AUTH_KEY = 'encoded-auth-key';
  process.env.GIGACHAT_SCOPE = 'GIGACHAT_API_PERS';
  process.env.GIGACHAT_MODEL = 'GigaChat';
  const calls = [];
  global.fetch = async (url, options) => {
    calls.push({ url, options });
    if (String(url).includes('/api/v2/oauth')) return { ok: true, json: async () => ({ access_token: 'giga-test-token', expires_at: Date.now() + 1800000 }) };
    return { ok: true, json: async () => ({ choices: [{ message: { content: 'Давай начнём с простого шага.' } }] }) };
  };
  try {
    const res = mockRes();
    await handler(req({ text: 'Помоги с уроком', provider: 'gigachat' }), res);
    assert.equal(res.code, 200);
    assert.equal(res.body.answer, 'Давай начнём с простого шага.');
    assert.equal(calls[0].url, 'https://ngw.devices.sberbank.ru:9443/api/v2/oauth');
    assert.equal(calls[0].options.headers.authorization, 'Basic encoded-auth-key');
    assert.match(calls[0].options.headers.RqUID, /^[0-9a-f-]{36}$/i);
    assert.match(calls[0].options.body, /scope=GIGACHAT_API_PERS/);
    assert.equal(calls[1].url, 'https://api.giga.chat/v1/chat/completions');
    assert.equal(calls[1].options.headers.authorization, 'Bearer giga-test-token');
    assert.equal(JSON.parse(calls[1].options.body).model, 'GigaChat');
  } finally {
    global.fetch = originalFetch;
    for (const name of names) { if (previous[name] === undefined) delete process.env[name]; else process.env[name] = previous[name]; }
  }
});

test('GET reports provider availability without exposing credentials', async () => {
  const oldKey = process.env.GIGACHAT_AUTH_KEY;
  const oldAi = process.env.AI_API_KEY;
  const oldBase = process.env.AI_BASE_URL;
  process.env.GIGACHAT_AUTH_KEY = 'must-not-leak';
  process.env.AI_API_KEY = 'ai-secret';
  process.env.AI_BASE_URL = 'https://ai.test/v1';
  try {
    const res = mockRes();
    await handler({ method: 'GET', headers: {} }, res);
    assert.equal(res.body.providers.gigachat, true);
    assert.equal(res.body.providers.default, true);
    assert.ok(!JSON.stringify(res.body).includes('must-not-leak'));
    assert.ok(!JSON.stringify(res.body).includes('ai-secret'));
  } finally {
    if (oldKey === undefined) delete process.env.GIGACHAT_AUTH_KEY; else process.env.GIGACHAT_AUTH_KEY = oldKey;
    if (oldAi === undefined) delete process.env.AI_API_KEY; else process.env.AI_API_KEY = oldAi;
    if (oldBase === undefined) delete process.env.AI_BASE_URL; else process.env.AI_BASE_URL = oldBase;
  }
});

test('лимит запросов: 429 после 12 в минуту', async () => {
  const ip = { 'x-forwarded-for': '10.9.9.9' };
  let last;
  for (let i = 0; i < 13; i++) { last = mockRes(); await handler({ method: 'POST', headers: { ...ip }, body: { text: 'привет' } }, last); }
  assert.equal(last.code, 429);
});

test('GET — проверка без ключей, PUT — 405, пустой текст — 400', async () => {
  const old = process.env.AI_API_KEY; process.env.AI_API_KEY = 'sk-secret-test-123';
  const g = mockRes(); await handler({ method: 'GET', headers: {} }, g); assert.equal(g.code, 200);
  assert.equal(g.body.configured, true); assert.ok(!JSON.stringify(g.body).includes('sk-secret'));
  if (old === undefined) delete process.env.AI_API_KEY; else process.env.AI_API_KEY = old;
  const a = mockRes(); await handler({ method: 'PUT', headers: {} }, a); assert.equal(a.code, 405);
  const b = mockRes(); await handler(req({ text: '   ' }), b); assert.equal(b.code, 400);
});
