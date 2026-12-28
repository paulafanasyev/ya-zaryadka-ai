'use strict';
const {cors,send,body,query,hash,method}=require('../../_lib/common');
const {tbankToken,timingSafeHex,markPaid,updateOrderStatus}=require('../../_lib/payments');
module.exports=async function handler(req,res) {
  cors(req,res); if(!method(req,res,['POST'])) return;
  const payload=body(req), terminal=String(process.env.TBANK_TERMINAL_KEY||''), password=String(process.env.TBANK_PASSWORD||'');
  if(!terminal||!password||String(payload.TerminalKey||'')!==terminal) return send(res,403,{error:'notification_rejected'});
  const expected=tbankToken(payload,password);
  if(!timingSafeHex(expected,payload.Token)) return send(res,403,{error:'invalid_notification_signature'});
  try {
    const orderId=String(payload.OrderId||'');
    const rows=await query('SELECT id,amount_kopeks,provider_order_id,status FROM payment_orders WHERE id=$1 AND provider=\'tbank\' LIMIT 1',[orderId]);
    const order=rows[0]; if(!order) return send(res,404,{error:'order_not_found'});
    if(Number(payload.Amount)!==Number(order.amount_kopeks)) return send(res,409,{error:'amount_mismatch'});
    const status=String(payload.Status||'');
    if(status==='CONFIRMED') await markPaid(order.id,'tbank',status,String(payload.PaymentId||''),payload);
    else if(['REJECTED','CANCELED'].includes(status)) await updateOrderStatus(order.id,status,'tbank',payload);
    return res.status(200).send('OK');
  } catch(error) { console.error('[payments/notify/tbank]',error.message); return send(res,500,{error:'notification_processing_failed'}); }
};
