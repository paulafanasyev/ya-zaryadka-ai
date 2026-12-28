'use strict';
const crypto = require('node:crypto');
const { cors, send, body, query, newToken, hash, emailValid, method } = require('../_lib/common');
const attempts = new Map();
module.exports = async function handler(req, res) {
  cors(req, res); if (!method(req, res, ['POST'])) return;
  const ip = String(req.headers['x-forwarded-for'] || 'unknown').split(',')[0].trim();
  const now = Date.now(), limit = attempts.get(ip) || { count: 0, at: now };
  if (now - limit.at > 10 * 60_000) { limit.count = 0; limit.at = now; }
  limit.count++; attempts.set(ip, limit);
  if (limit.count > 8) return send(res, 429, { error: 'rate_limited' });
  const input = body(req), email = String(input.email || '').trim().toLowerCase(), password = String(input.password || '');
  if (!emailValid(email) || password.length < 10 || password.length > 200) return send(res, 400, { error: 'email_or_password_invalid', message: 'Укажите корректный email и пароль не короче 10 символов.' });
  if (input.termsAccepted !== true || input.termsVersion !== '2026-12-28-v1') return send(res, 400, { error: 'terms_consent_required', message: 'Для регистрации подтвердите согласие с условиями и политикой конфиденциальности.' });
  try {
    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = crypto.scryptSync(password, salt, 64).toString('hex');
    const rows = await query('INSERT INTO parents(email,password_salt,password_hash,terms_accepted_at,terms_version) VALUES($1,$2,$3,now(),$4) ON CONFLICT(email) DO NOTHING RETURNING id,email', [email, salt, passwordHash, input.termsVersion]);
    if (!rows[0]) return send(res, 409, { error: 'email_exists' });
    const token = newToken();
    await query('INSERT INTO parent_sessions(parent_id,token_hash,expires_at) VALUES($1,$2,now()+interval \'30 days\')', [rows[0].id, hash(token)]);
    return send(res, 201, { token, parent: rows[0] });
  } catch (error) {
    if (error.statusCode === 503) return send(res, 503, { error: 'database_not_configured' });
    console.error('[auth/register]', error.message);
    return send(res, 500, { error: 'registration_failed' });
  }
};
