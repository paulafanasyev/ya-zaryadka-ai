'use strict';
const { cors,send,requireParent,query,method }=require('../_lib/common');
const {checkTbank,checkAlfa}=require('../_lib/payments');
module.exports=async function handler(req,res) {
  cors(req,res); if(!method(req,res,['GET'])) return;
  try {
    const parent=await requireParent(req,res); if(!parent) return;
    const id=String(req.query?.id||'');
    const rows=await query(
      `SELECT o.id,o.provider,o.provider_order_id,o.amount_kopeks,o.status,o.payment_url,o.created_at,o.paid_at,
       p.title AS plan_title FROM payment_orders o JOIN payment_plans p ON p.id=o.plan_id
       WHERE o.id=$1 AND o.parent_id=$2 LIMIT 1`,[id,parent.id]);
    const order=rows[0]; if(!order) return send(res,404,{error:'order_not_found'});
    if(order.status==='pending') {
      try { if(order.provider==='tbank') await checkTbank(order); else if(order.provider==='alfa') await checkAlfa(order); }
      catch(error) { console.error('[payments/status/provider]',error.message); }
    }
    const updated=await query('SELECT status,paid_at FROM payment_orders WHERE id=$1',[id]);
    return send(res,200,{id,status:updated[0].status,paidAt:updated[0].paid_at,amountKopeks:order.amount_kopeks,planTitle:order.plan_title});
  } catch(error) { console.error('[payments/status]',error.message); return send(res,500,{error:'payment_status_unavailable'}); }
};
