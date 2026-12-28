'use strict';
const crypto = require('node:crypto');
const { cors, send, body, requireParent, query, hash, method } = require('../_lib/common');
module.exports = async function handler(req, res) {
  cors(req, res); if (!method(req, res, ['POST'])) return;
  try {
    const parent = await requireParent(req, res); if (!parent) return;
    const input = body(req), childId = String(input.childId || '');
    const child = await query('SELECT id FROM children WHERE id=$1 AND parent_id=$2 AND archived_at IS NULL LIMIT 1', [childId, parent.id]);
    if (!child[0]) return send(res, 404, { error: 'child_not_found' });
    for (let i=0;i<5;i++) {
      const code = String(crypto.randomInt(0, 1000000)).padStart(6,'0');
      const inserted = await query('INSERT INTO device_pair_codes(child_id,code_hash,expires_at) VALUES($1,$2,now()+interval \'30 minutes\') ON CONFLICT(code_hash) DO NOTHING RETURNING id', [childId, hash(code)]);
      if (inserted[0]) return send(res, 201, { code, expiresInSeconds: 1800 });
    }
    return send(res, 503, { error: 'pair_code_unavailable' });
  } catch (error) { console.error('[parent/pair-code]', error.message); return send(res, 500, { error: 'request_failed' }); }
};
