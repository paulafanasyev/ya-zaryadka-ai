'use strict';
const { cors, send, body, query, requireAdmin, parentFromRequest, method } = require('../_lib/common');
function safeHttps(value) { try { const u=new URL(String(value)); return u.protocol==='https:' && u.toString().length<1500; } catch { return false; } }
module.exports = async function handler(req, res) {
  cors(req, res); if (!method(req, res, ['GET','POST','PATCH'])) return;
  try {
    if (req.method === 'GET') {
      const rows = await query(
        `SELECT id,title,description,stream_url,starts_at,ends_at,status FROM streams
         WHERE status IN ('scheduled','live') AND starts_at > now()-interval '12 hours'
         ORDER BY starts_at ASC LIMIT 50`
      );
      return send(res, 200, { streams: rows });
    }
    const admin = await requireAdmin(req, res); if (!admin) return;
    if(req.method==='PATCH') {
      const input=body(req), id=String(input.id||''), status=String(input.status||'');
      if(!['live','ended','cancelled'].includes(status)) return send(res,400,{error:'stream_status_invalid'});
      const rows=await query('UPDATE streams SET status=$2,ends_at=CASE WHEN $2 IN (\'ended\',\'cancelled\') THEN now() ELSE ends_at END WHERE id=$1 RETURNING id,title,status,starts_at,ends_at',[id,status]);
      return rows[0] ? send(res,200,{stream:rows[0]}) : send(res,404,{error:'stream_not_found'});
    }
    const input=body(req), title=String(input.title||'').trim().slice(0,120), description=String(input.description||'').trim().slice(0,1000), streamUrl=String(input.streamUrl||'').trim();
    const starts = new Date(input.startsAt);
    if (!title || !safeHttps(streamUrl) || !Number.isFinite(starts.getTime())) return send(res,400,{error:'stream_data_invalid'});
    const rows=await query(
      `INSERT INTO streams(title,description,stream_url,starts_at,ends_at,status,created_by)
       VALUES($1,$2,$3,$4,$5,'scheduled',$6)
       RETURNING id,title,description,stream_url,starts_at,ends_at,status`,
      [title,description,streamUrl,starts.toISOString(),input.endsAt?new Date(input.endsAt).toISOString():null,admin.id]
    );
    return send(res,201,{stream:rows[0]});
  } catch(error) { console.error('[streams/index]',error.message); return send(res,500,{error:'streams_unavailable'}); }
};
