'use strict';
const { cors, send, requireParent, method, query } = require('../_lib/common');
module.exports = async function handler(req, res) {
  cors(req, res); if (!method(req, res, ['GET'])) return;
  try {
    const parent = await requireParent(req, res); if (!parent) return;
    const children = await query('SELECT id,display_name,age,created_at FROM children WHERE parent_id=$1 AND archived_at IS NULL ORDER BY created_at', [parent.id]);
    return send(res, 200, { parent, children });
  } catch (error) { console.error('[auth/me]', error.message); return send(res, 500, { error: 'request_failed' }); }
};
