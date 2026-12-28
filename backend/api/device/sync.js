'use strict';
const { cors, send, body, childFromDevice, query, method } = require('../_lib/common');
module.exports = async function handler(req, res) {
  cors(req, res); if (!method(req, res, ['POST'])) return;
  try {
    const device = await childFromDevice(req);
    if (!device) return send(res, 401, { error: 'device_not_paired' });
    const input = body(req);
    const sessions = (Array.isArray(input.sessions) ? input.sessions : []).slice(0,100).map(s => ({
      client_session_id: String(s.id || '').slice(0,80),
      occurred_at: Number.isFinite(Number(s.at)) && Number(s.at) > 0 ? new Date(Number(s.at)).toISOString() : '',
      program: String(s.program || 'Зарядка').slice(0,60),
      repetitions: Math.max(0,Math.min(10000,Math.round(Number(s.reps)||0))),
      accuracy: Math.max(0,Math.min(100,Math.round(Number(s.accuracy)||0))),
      precision_score: Math.max(0,Math.min(100,Math.round(Number(s.precision)||0))),
      consistency: Math.max(0,Math.min(100,Math.round(Number(s.consistency)||0))),
      hearts: Math.max(0,Math.min(100,Math.round(Number(s.hearts)||0)))
    })).filter(s => s.client_session_id && Number.isFinite(Date.parse(s.occurred_at)));
    if (sessions.length) {
      await query(
        `INSERT INTO workout_sessions(child_id,client_session_id,occurred_at,program,repetitions,accuracy,precision_score,consistency,hearts)
         SELECT $1,x.client_session_id,x.occurred_at,x.program,x.repetitions,x.accuracy,x.precision_score,x.consistency,x.hearts
         FROM jsonb_to_recordset($2::jsonb) AS x(client_session_id text,occurred_at timestamptz,program text,repetitions integer,accuracy integer,precision_score integer,consistency integer,hearts integer)
         ON CONFLICT(child_id,client_session_id) DO NOTHING`,
        [device.child_id, JSON.stringify(sessions)]
      );
    }
    const counts = await query('SELECT count(*)::int AS stored_sessions FROM workout_sessions WHERE child_id=$1', [device.child_id]);
    return send(res, 200, { ok: true, received: sessions.length, storedSessions: counts[0].stored_sessions });
  } catch (error) {
    if (error instanceof RangeError) return send(res, 400, { error: 'invalid_session_timestamp' });
    console.error('[device/sync]', error.message); return send(res, 500, { error: 'sync_failed' });
  }
};
