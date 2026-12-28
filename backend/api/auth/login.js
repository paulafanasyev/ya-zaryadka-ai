'use strict';
const crypto = require('node:crypto');
const { cors, send, body, query, newToken, hash, safeEqual, emailValid, method } = require('../_lib/common');
const attempts = new Map();
module.exports = async function handler(req, res) {
  cors(req, res); if (!method(req, res, ['POST'])) return;
  const input = body(req), email = String(input.email || '').trim().toLowerCase(), password = String(input.password || '');
  const ip = String(req.headers['x-forwarded-for'] || 'unknown').split(',')[0].trim();
  const now = Date.now(), entry = attempts.get(ip) || { count: 0, at: now };
  if (now - entry.at > 10 * 60_000) { entry.count = 0; entry.at = now; }
  entry.count++; attempts.set(ip, entry);
  if (entry.count > 20) return send(res, 429, { error: 'rate_limited' });
  if (!emailValid(email) || !password || password.length > 200) return send(res, 400, { error: 'credentials_invalid' });
  try {
    const rows = await query('SELECT id,email,password_salt,password_hash FROM parents WHERE email=$1 LIMIT 1', [email]);
    const parent = rows[0];
    const candidate = parent ? crypto.scryptSync(password, parent.password_salt, 64).toString('hex') : crypto.scryptSync(password, 'yz-invalid-user-salt', 64).toString('hex');
    if (!parent || !safeEqual(candidate, parent.password_hash)) return send(res, 401, { error: 'credentials_invalid' });
    const token = newToken();
    await query('INSERT INTO parent_sessions(parent_id,token_hash,expires_at) VALUES($1,$2,now()+interval \'30 days\')', [parent.id, hash(token)]);
    return send(res, 200, { token, parent: { id: parent.id, email: parent.email } });
  } catch (error) {
    if (error.statusCode === 503) return send(res, 503, { error: 'database_not_configured' });
    console.error('[auth/login]', error.message); return send(res, 500, { error: 'login_failed' });
  }
};
