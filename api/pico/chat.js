/**
 * «Спроси Пико» — POST /api/pico/chat (Vercel Function).
 *
 * Тело: { text, history?: [{ role: 'user'|'assistant', content }], conversationId? }
 * Ответ: { answer, conversationId }
 * GET /api/pico/chat — проверка: { ok, configured, model } (ключи не показываются).
 *
 * Модель — та же, что у Светланы (OpenAI-совместимый API, anymodel):
 *   AI_API_KEY, AI_BASE_URL (https://anymodel.org/v1), AI_MODEL (am/free)
 * Необязательно: PICO_TOKEN — если задан, запрос должен прийти с Authorization: Bearer <PICO_TOKEN>.
 * Ключ модели живёт только на сервере, в браузер не попадает. Переписка не сохраняется.
 */
'use strict';
const { randomUUID } = require('node:crypto');
const { PICO_SYSTEM, enforcePicoScope, redactPersonal } = require('../_pico/scope.js');

const ALLOWED_ORIGINS = [
  'https://xn----8sbapnu4bzhe.xn--p1ai',
  'https://www.xn----8sbapnu4bzhe.xn--p1ai',
  'https://ya-zaryadka-ai.vercel.app',
  'https://paulafanasyev.github.io',
  'capacitor://localhost',
  'https://localhost',
  'http://localhost',
];
const LIMIT_PER_MIN = 12;
const LIMIT_PER_DAY = 150;
const hits = new Map(); // ip -> { m, mAt, d, dAt } (в памяти экземпляра функции)
let gigaAccessToken = '';
let gigaTokenExpiresAt = 0;

function rateLimited(ip, now = Date.now()) {
  let h = hits.get(ip);
  if (!h) { h = { m: 0, mAt: now, d: 0, dAt: now }; hits.set(ip, h); }
  if (now - h.mAt > 60_000) { h.m = 0; h.mAt = now; }
  if (now - h.dAt > 86_400_000) { h.d = 0; h.dAt = now; }
  h.m += 1; h.d += 1;
  if (hits.size > 5000) hits.clear();
  return h.m > LIMIT_PER_MIN || h.d > LIMIT_PER_DAY;
}

function cors(req, res) {
  const origin = req.headers.origin;
  if (origin && (ALLOWED_ORIGINS.includes(origin) || /^https:\/\/ya-zaryadka-[a-z0-9]+-xongphavietnam-8810\.vercel\.app$/.test(origin))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Max-Age', '86400');
}

function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  try { return JSON.parse(req.body || '{}'); } catch { return {}; }
}

function timeoutSignal(ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  return { signal: ctrl.signal, clear: () => clearTimeout(timer) };
}
async function askDefaultModel(messages) {
  const key = process.env.AI_API_KEY;
  const base = (process.env.AI_BASE_URL || '').replace(/\\/+$/, '');
  if (!key || !base) { const e = new Error('ai_not_configured'); e.code = 503; throw e; }
  const timeout = timeoutSignal(Number(process.env.AI_TIMEOUT_MS) || 20000);
  try {
    const r = await fetch(base + '/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
      body: JSON.stringify({ model: process.env.AI_MODEL || 'am/free', messages, temperature: 0.4, max_tokens: 400 }),
      signal: timeout.signal,
    });
    if (!r.ok) { const e = new Error('ai_http_' + r.status); e.code = 502; throw e; }
    const j = await r.json();
    return j?.choices?.[0]?.message?.content || '';
  } finally { timeout.clear(); }
}
async function getGigaToken() {
  const key = process.env.GIGACHAT_AUTH_KEY;
  if (!key) { const e = new Error('gigachat_not_configured'); e.code = 503; throw e; }
  if (gigaAccessToken && gigaTokenExpiresAt > Date.now() + 60000) return gigaAccessToken;
  const timeout = timeoutSignal(Number(process.env.GIGACHAT_TIMEOUT_MS) || 20000);
  try {
    const r = await fetch('https://ngw.devices.sberbank.ru:9443/api/v2/oauth', {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        accept: 'application/json',
        authorization: 'Basic ' + key,
        'RqUID': randomUUID(),
      },
      body: new URLSearchParams({ scope: process.env.GIGACHAT_SCOPE || 'GIGACHAT_API_PERS' }).toString(),
      signal: timeout.signal,
    });
    if (!r.ok) { const e = new Error('gigachat_oauth_' + r.status); e.code = 502; throw e; }
    const data = await r.json();
    if (!data.access_token) { const e = new Error('gigachat_oauth_invalid'); e.code = 502; throw e; }
    gigaAccessToken = data.access_token;
    gigaTokenExpiresAt = Number(data.expires_at) || Date.now() + 29 * 60 * 1000;
    return gigaAccessToken;
  } finally { timeout.clear(); }
}
async function askGigaChat(messages) {
  const token = await getGigaToken();
  const timeout = timeoutSignal(Number(process.env.GIGACHAT_TIMEOUT_MS) || 25000);
  try {
    const r = await fetch('https://api.giga.chat/v1/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token, accept: 'application/json' },
      body: JSON.stringify({
        model: process.env.GIGACHAT_MODEL || 'GigaChat',
        messages,
        temperature: 0.4,
        max_tokens: 400,
      }),
      signal: timeout.signal,
    });
    if (!r.ok) {
      if (r.status === 401) { gigaAccessToken = ''; gigaTokenExpiresAt = 0; }
      const e = new Error('gigachat_http_' + r.status); e.code = 502; throw e;
    }
    const data = await r.json();
    return data?.choices?.[0]?.message?.content || '';
  } finally { timeout.clear(); }
}
async function askModel(messages, provider) {
  return provider === 'gigachat' ? askGigaChat(messages) : askDefaultModel(messages);
}
async function handler(req, res) {
  cors(req, res);
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  // GET — проверка из браузера: видит ли сервер ключи (сами ключи не показываются).
  if (req.method === 'GET') return res.status(200).json({ ok: true, configured: !!(process.env.AI_API_KEY && process.env.AI_BASE_URL), model: process.env.AI_MODEL || 'am/free', providers: { default: !!(process.env.AI_API_KEY && process.env.AI_BASE_URL), gigachat: !!process.env.GIGACHAT_AUTH_KEY } });
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });

  const need = process.env.PICO_TOKEN;
  if (need) {
    const got = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (got !== need) return res.status(401).json({ error: 'unauthorized' });
  }

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (rateLimited(ip)) return res.status(429).json({ error: 'rate_limited' });

  const body = readBody(req);
  const text = redactPersonal(String(body.text || '').trim().slice(0, 500));
  const provider = body.provider === 'gigachat' ? 'gigachat' : 'default';
  if (!text) return res.status(400).json({ error: 'empty' });
  const history = (Array.isArray(body.history) ? body.history : [])
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .slice(-8)
    .map((m) => ({ role: m.role, content: redactPersonal(m.content.slice(0, 600)) }));

  try {
    const raw = await askModel([{ role: 'system', content: PICO_SYSTEM }, ...history, { role: 'user', content: text }], provider);
    const answer = enforcePicoScope(raw);
    const conversationId = typeof body.conversationId === 'string' && /^[\w-]{8,64}$/.test(body.conversationId) ? body.conversationId : randomUUID();
    return res.status(200).json({ answer, conversationId });
  } catch (err) {
    const code = err.code === 503 ? 503 : 502;
    return res.status(code).json({ error: err.message === 'ai_not_configured' ? 'ai_not_configured' : 'ai_unavailable' });
  }
}

module.exports = handler;
module.exports._test = { rateLimited, hits, askGigaChat, askDefaultModel, providerStatus: () => ({ default: !!(process.env.AI_API_KEY && process.env.AI_BASE_URL), gigachat: !!process.env.GIGACHAT_AUTH_KEY }) };
