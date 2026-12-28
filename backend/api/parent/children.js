'use strict';
const { cors, send, body, requireParent, query, method } = require('../_lib/common');
module.exports = async function handler(req, res) {
  cors(req, res); if (!method(req, res, ['GET','POST'])) return;
  try {
    const parent = await requireParent(req, res); if (!parent) return;
    if (req.method === 'GET') {
      const rows = await query('SELECT id,display_name,age,created_at FROM children WHERE parent_id=$1 AND archived_at IS NULL ORDER BY created_at', [parent.id]);
      return send(res, 200, { children: rows });
    }
    const input = body(req), name = String(input.name || '').trim().slice(0, 40), age = Number(input.age);
    if (!name || !Number.isInteger(age) || age < 4 || age > 17 || input.consent !== true || input.consentVersion !== '2026-12-28-v1') return send(res, 400, { error: 'child_data_or_consent_invalid', message: 'Для добавления ребёнка нужны имя, возраст и подтверждение родителя.' });
    const rows = await query('INSERT INTO children(parent_id,display_name,age,consent_at,consent_version) VALUES($1,$2,$3,now(),$4) RETURNING id,display_name,age,created_at', [parent.id, name, age, input.consentVersion]);
    return send(res, 201, { child: rows[0] });
  } catch (error) { console.error('[parent/children]', error.message); return send(res, 500, { error: 'request_failed' }); }
};
