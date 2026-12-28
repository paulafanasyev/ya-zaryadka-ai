'use strict';
const { cors, send, body, requireAdmin, query, method } = require('../_lib/common');
module.exports = async function handler(req,res) {
  cors(req,res); if(!method(req,res,['GET','POST'])) return;
  try {
    const admin=await requireAdmin(req,res); if(!admin) return;
    if(req.method==='GET') {
      const plans=await query('SELECT id,code,title,description,amount_kopeks,currency,period_days,active FROM payment_plans ORDER BY created_at DESC');
      return send(res,200,{plans});
    }
    const input=body(req), code=String(input.code||'').trim().toLowerCase(), title=String(input.title||'').trim().slice(0,120), description=String(input.description||'').trim().slice(0,500);
    const amount=Math.round(Number(input.amountRub)*100), days=Math.round(Number(input.periodDays)||30);
    if(!/^[a-z0-9][a-z0-9_-]{1,39}$/.test(code)||!title||!Number.isSafeInteger(amount)||amount<100||amount>100000000||days<1||days>3660) return send(res,400,{error:'plan_data_invalid'});
    const rows=await query(
      `INSERT INTO payment_plans(code,title,description,amount_kopeks,period_days,active)
       VALUES($1,$2,$3,$4,$5,$6) RETURNING id,code,title,description,amount_kopeks,currency,period_days,active`,
      [code,title,description,amount,days,input.active===true]
    );
    return send(res,201,{plan:rows[0]});
  } catch(error) {
    if(error.code==='23505') return send(res,409,{error:'plan_code_exists'});
    console.error('[admin/plans]',error.message); return send(res,500,{error:'plans_unavailable'});
  }
};
