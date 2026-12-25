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
const { PICO_SYSTEM, OFF_TOPIC, enforcePicoScope, enforceExerciseSafety, redactPersonal, firstMathStep } = require('../_pico/scope.js');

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
  if (origin && (ALLOWED_ORIGINS.includes(origin) || /^https:\/\/ya-zaryadka[a-z0-9-]*\.vercel\.app$/.test(origin))) {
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

async function askModel(messages) {
  async function request(maxTokens) {
    const key = process.env.AI_API_KEY;
    const base = (process.env.AI_BASE_URL || '').replace(/\/+$/, '');
    if (!key || !base) { const e = new Error('ai_not_configured'); e.code = 503; throw e; }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), Number(process.env.AI_TIMEOUT_MS) || 14000);
    try {
      const r = await fetch(base + '/chat/completions', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
        body: JSON.stringify({ model: process.env.AI_MODEL || 'am/free', messages, temperature: 0.3, max_tokens: maxTokens }),
        signal: ctrl.signal,
      });
      if (!r.ok) { const e = new Error('ai_http_' + r.status); e.code = 502; throw e; }
      const j = await r.json();
      const message = j?.choices?.[0]?.message;
      const content = message?.content;
      console.info('pico_provider_reply', {
        status: r.status,
        model: j?.model || process.env.AI_MODEL || 'am/free',
        contentType: typeof content,
        contentIsArray: Array.isArray(content),
        contentLength: typeof content === 'string' ? content.length : null,
        finishReason: j?.choices?.[0]?.finish_reason || null,
        maxTokens,
        hasUsage: !!j?.usage,
      });
      const text = typeof content === 'string' ? content :
        Array.isArray(content) ? content.map((part) => typeof part === 'string' ? part : (part && typeof part.text === 'string' ? part.text : '')).filter(Boolean).join('\\n') :
        (content && typeof content === 'object' && typeof content.text === 'string' ? content.text : '');
      return { text, finishReason: j?.choices?.[0]?.finish_reason || null };
    } finally {
      clearTimeout(timer);
    }
  }

  const first = await request(400);
  if (first.text.trim()) return first.text;
  if (first.finishReason === 'length' || !first.text.trim()) {
    console.warn('pico_provider_empty_retry', { finishReason: first.finishReason || null });
    const retry = await request(800);
    if (retry.text.trim()) return retry.text;
  }
  const e = new Error('ai_empty_response'); e.code = 502; throw e;
}

async function handler(req, res) {
  cors(req, res);
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  // GET — проверка из браузера: видит ли сервер ключи (сами ключи не показываются).
  if (req.method === 'GET') return res.status(200).json({ ok: true, configured: !!(process.env.AI_API_KEY && process.env.AI_BASE_URL), model: process.env.AI_MODEL || 'am/free' });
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
  if (!text) return res.status(400).json({ error: 'empty' });
  const history = (Array.isArray(body.history) ? body.history : [])
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .slice(-8)
    .map((m) => ({ role: m.role, content: redactPersonal(m.content.slice(0, 600)) }));

  // Арифметические выражения обрабатываются детерминированно: модель не получает запрос с примером и не может выдать готовый ответ.
  const guidedMath = firstMathStep(text);
  if (guidedMath) {
    const conversationId = typeof body.conversationId === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(body.conversationId) ? body.conversationId : randomUUID();
    return res.status(200).json({ answer: guidedMath, conversationId, mode: 'guided-math' });
  }

  try {
    const raw = await askModel([{ role: 'system', content: PICO_SYSTEM }, ...history, { role: 'user', content: text }]);
    const answer = enforceExerciseSafety(enforcePicoScope(raw), text);
    if (answer === OFF_TOPIC) {
      console.warn('pico_scope_fallback', { rawLength: raw.length, empty: !raw.trim() });
    }
    const conversationId = typeof body.conversationId === 'string' && /^[\w-]{8,64}$/.test(body.conversationId) ? body.conversationId : randomUUID();
    return res.status(200).json({ answer, conversationId });
  } catch (err) {
    const code = err.code === 503 ? 503 : 502;
    return res.status(code).json({ error: err.message === 'ai_not_configured' ? 'ai_not_configured' : err.message === 'ai_empty_response' ? 'ai_empty_response' : 'ai_unavailable' });
  }
}

module.exports = handler;
module.exports._test = { rateLimited, hits };
