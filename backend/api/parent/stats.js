'use strict';
const { cors, send, requireParent, query, method } = require('../_lib/common');
module.exports = async function handler(req, res) {
  cors(req, res); if (!method(req, res, ['GET'])) return;
  try {
    const parent = await requireParent(req, res); if (!parent) return;
    const childId = String(req.query?.childId || '');
    const owned = await query('SELECT id,display_name,age FROM children WHERE parent_id=$1 AND id=$2 AND archived_at IS NULL LIMIT 1', [parent.id, childId]);
    if (!owned[0]) return send(res, 404, { error: 'child_not_found' });
    const summary = await query(
      'SELECT count(*)::int AS sessions, coalesce(sum(repetitions),0)::int AS repetitions, coalesce(round(avg((accuracy+precision_score+consistency)/3.0)),0)::int AS average_score, coalesce(sum(hearts),0)::int AS hearts, count(DISTINCT occurred_at::date)::int AS active_days, max(occurred_at) AS last_workout FROM workout_sessions WHERE child_id=$1',
      [childId]
    );
    const weekly = await query(
      `SELECT to_char(date_trunc('week', occurred_at), 'YYYY-MM-DD') AS week_start, count(*)::int AS sessions, coalesce(sum(repetitions),0)::int AS repetitions, coalesce(round(avg((accuracy+precision_score+consistency)/3.0)),0)::int AS average_score FROM workout_sessions WHERE child_id=$1 AND occurred_at >= now()-interval '12 weeks' GROUP BY 1 ORDER BY 1`,
      [childId]
    );
    const sessions = await query('SELECT client_session_id AS id, occurred_at, program, repetitions, accuracy, precision_score, consistency, hearts FROM workout_sessions WHERE child_id=$1 ORDER BY occurred_at DESC LIMIT 60', [childId]);
    const attendance = await query(
      'SELECT s.id,s.title,s.starts_at,s.status,a.first_joined_at,a.last_seen_at,a.join_count FROM stream_attendance a JOIN streams s ON s.id=a.stream_id WHERE a.child_id=$1 ORDER BY a.last_seen_at DESC LIMIT 30',
      [childId]
    );
    const payments = await query(
      `SELECT o.id,o.amount_kopeks,o.currency,o.status,o.provider,o.created_at,o.paid_at,p.title AS plan_title FROM payment_orders o JOIN payment_plans p ON p.id=o.plan_id WHERE o.parent_id=$1 AND o.child_id=$2 ORDER BY o.created_at DESC LIMIT 20`,
      [parent.id, childId]
    );
    const entitlements = await query('SELECT starts_at,ends_at FROM child_entitlements WHERE child_id=$1 AND ends_at>now() ORDER BY ends_at DESC', [childId]);
    return send(res, 200, { child: owned[0], summary: summary[0], weekly, sessions, attendance, payments, entitlements });
  } catch (error) { console.error('[parent/stats]', error.message); return send(res, 500, { error: 'stats_unavailable' }); }
};
