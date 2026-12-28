'use strict';
const { cors, send, body, hash, newToken, query, method } = require('../_lib/common');
const attempts = new Map();
function limited(req) {
  const ip=String(req.headers['x-forwarded-for']||'unknown').split(',')[0].trim();
  const now=Date.now(), item=attempts.get(ip)||{count:0,at:now};
  if(now-item.at>60_000){item.count=0;item.at=now;}
  item.count++;attempts.set(ip,item);
  if(attempts.size>5000){for(const [key,value] of attempts) if(now-value.at>60_000) attempts.delete(key);}
  return item.count>8;
}
module.exports = async function handler(req, res) {
  cors(req, res); if (!method(req, res, ['POST'])) return;
  if (limited(req)) return send(res, 429, { error: 'pair_rate_limited' });
  const input = body(req), code = String(input.code || '').replace(/\D/g,'').slice(0,6), label = String(input.deviceLabel || 'Android').slice(0,60);
  if (!/^\d{6}$/.test(code)) return send(res, 400, { error: 'pair_code_invalid' });
  try {
    const claimed = await query('UPDATE device_pair_codes SET used_at=now() WHERE code_hash=$1 AND used_at IS NULL AND expires_at>now() RETURNING child_id', [hash(code)]);
    if (!claimed[0]) return send(res, 400, { error: 'pair_code_expired_or_used' });
    const token = newToken();
    await query('INSERT INTO child_devices(child_id,token_hash,device_label) VALUES($1,$2,$3)', [claimed[0].child_id, hash(token), label]);
    return send(res, 200, { deviceToken: token, childId: claimed[0].child_id });
  } catch (error) { console.error('[device/pair]', error.message); return send(res, 500, { error: 'pair_failed' }); }
};
