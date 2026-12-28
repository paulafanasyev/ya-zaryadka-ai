'use strict';
const { cors, send, bearer, hash, query, method } = require('../_lib/common');
module.exports = async function handler(req, res) {
  cors(req, res); if (!method(req, res, ['POST'])) return;
  const token = bearer(req); if (token) await query('UPDATE parent_sessions SET revoked_at=now() WHERE token_hash=$1 AND revoked_at IS NULL', [hash(token)]);
  return send(res, 200, { ok: true });
};
