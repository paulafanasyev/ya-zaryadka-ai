'use strict';
const { cors, send, body, childFromDevice, query, method } = require('../_lib/common');
module.exports = async function handler(req, res) {
  cors(req, res); if (!method(req, res, ['POST'])) return;
  try {
    const device=await childFromDevice(req); if(!device) return send(res,401,{error:'device_not_paired'});
    const input=body(req), streamId=String(input.streamId||'');
    const stream=await query(`SELECT id FROM streams WHERE id=$1 AND status IN ('scheduled','live') AND starts_at < now()+interval '12 hours'`,[streamId]);
    if(!stream[0]) return send(res,404,{error:'stream_not_available'});
    await query(
      `INSERT INTO stream_attendance(stream_id,child_id) VALUES($1,$2)
       ON CONFLICT(stream_id,child_id) DO UPDATE SET last_seen_at=now(),join_count=stream_attendance.join_count+1`,
      [streamId,device.child_id]
    );
    return send(res,200,{ok:true});
  } catch(error) { console.error('[streams/join]',error.message); return send(res,500,{error:'attendance_failed'}); }
};
