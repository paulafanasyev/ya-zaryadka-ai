'use strict';
const { cors, send, requireAdmin, query, method } = require('../_lib/common');
module.exports = async function handler(req,res) {
  cors(req,res); if(!method(req,res,['GET'])) return;
  try {
    const admin=await requireAdmin(req,res); if(!admin) return;
    const [parents,children,workouts,streams,payments,activity,attendance] = await Promise.all([
      query('SELECT count(*)::int AS total FROM parents'),
      query('SELECT count(*)::int AS total FROM children WHERE archived_at IS NULL'),
      query(`SELECT count(*)::int AS total, count(*) FILTER(WHERE occurred_at>=date_trunc('day',now()))::int AS today, coalesce(sum(repetitions),0)::int AS repetitions FROM workout_sessions`),
      query(`SELECT count(*)::int AS total, count(*) FILTER(WHERE status='live')::int AS live, count(*) FILTER(WHERE status='scheduled')::int AS scheduled FROM streams`),
      query(`SELECT count(*)::int AS total, count(*) FILTER(WHERE status='paid')::int AS paid, coalesce(sum(amount_kopeks) FILTER(WHERE status='paid'),0)::bigint AS revenue_kopeks FROM payment_orders`),
      query(`SELECT to_char(date_trunc('day',occurred_at),'YYYY-MM-DD') AS day,count(*)::int AS sessions,count(DISTINCT child_id)::int AS active_children FROM workout_sessions WHERE occurred_at>=now()-interval '14 days' GROUP BY 1 ORDER BY 1`),
      query(`SELECT count(*)::int AS joins,count(DISTINCT child_id)::int AS unique_children,count(DISTINCT stream_id)::int AS streams_with_attendance FROM stream_attendance`)
    ]);
    const latest=await query(
      `SELECT w.occurred_at,w.program,w.repetitions,w.accuracy,c.display_name AS child_name,p.email AS parent_email
       FROM workout_sessions w JOIN children c ON c.id=w.child_id JOIN parents p ON p.id=c.parent_id
       ORDER BY w.occurred_at DESC LIMIT 25`
    );
    return send(res,200,{parents:parents[0],children:children[0],workouts:workouts[0],streams:streams[0],payments:payments[0],activity,attendance:attendance[0],latest});
  } catch(error) { console.error('[admin/summary]',error.message); return send(res,500,{error:'admin_stats_unavailable'}); }
};
