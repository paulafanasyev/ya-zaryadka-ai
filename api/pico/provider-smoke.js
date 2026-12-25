'use strict';
const { PICO_SYSTEM, enforcePicoScope, OFF_TOPIC } = require('../_pico/scope.js');
module.exports = async function providerSmoke(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ error: 'method_not_allowed' });
  const key = process.env.AI_API_KEY;
  const base = (process.env.AI_BASE_URL || '').replace(/\\/+$/, '');
  if (!key || !base) return res.status(503).json({ error: 'ai_not_configured' });
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const response = await fetch(base + '/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
      body: JSON.stringify({
        model: process.env.AI_MODEL || 'am/free',
        messages: [
          { role: 'system', content: PICO_SYSTEM },
          { role: 'user', content: 'Подскажи один безопасный шаг, чтобы правильно начать приседание, и задай мне вопрос.' }
        ],
        temperature: 0.4,
        max_tokens: 180
      }),
      signal: ctrl.signal
    });
    const data = await response.json();
    const raw = data?.choices?.[0]?.message?.content;
    const text = typeof raw === 'string' ? raw :
      Array.isArray(raw) ? raw.map(x => typeof x === 'string' ? x : (x && typeof x.text === 'string' ? x.text : '')).filter(Boolean).join('\\n') :
      (raw && typeof raw === 'object' && typeof raw.text === 'string' ? raw.text : '');
    const answer = enforcePicoScope(text);
    return res.status(200).json({
      providerStatus: response.status,
      providerModel: data?.model || process.env.AI_MODEL || 'am/free',
      contentType: typeof raw,
      contentIsArray: Array.isArray(raw),
      contentLength: text.length,
      finishReason: data?.choices?.[0]?.finish_reason || null,
      filteredByChildScope: answer === OFF_TOPIC,
      answer
    });
  } catch (error) {
    return res.status(502).json({ error: 'provider_unavailable', errorType: error.name });
  } finally {
    clearTimeout(timer);
  }
};
