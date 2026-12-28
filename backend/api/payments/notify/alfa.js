'use strict';
const {cors,send,body,query,method}=require('../../_lib/common');
const {checkAlfa}=require('../../_lib/payments');
module.exports=async function handler(req,res) {
  cors(req,res); if(!method(req,res,['POST'])) return;
  try {
    const input=body(req), external=String(input.orderId||input.orderNumber||input.order||'');
    if(!external) return send(res,400,{error:'order_reference_missing'});
    const rows=await query('SELECT id,provider,provider_order_id,status FROM payment_orders WHERE provider=\'alfa\' AND (provider_order_id=$1 OR id::text=$1) LIMIT 1',[external]);
    if(!rows[0]) return send(res,404,{error:'order_not_found'});
    await checkAlfa(rows[0]);
    return res.status(200).send('OK');
  } catch(error) { console.error('[payments/notify/alfa]',error.message); return send(res,500,{error:'notification_processing_failed'}); }
};
