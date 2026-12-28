'use strict';
const crypto = require('node:crypto');
const { query } = require('./common');

function tbankToken(params, password) {
  const values = { ...params, Password: password };
  const joined = Object.keys(values).filter(key => key !== 'Token' && values[key] !== undefined && values[key] !== null && typeof values[key] !== 'object')
    .sort().map(key => String(values[key])).join('');
  return crypto.createHash('sha256').update(joined, 'utf8').digest('hex');
}
function timingSafeHex(a,b) {
  const x=Buffer.from(String(a||''),'hex'), y=Buffer.from(String(b||''),'hex');
  return x.length===y.length && x.length>0 && crypto.timingSafeEqual(x,y);
}
function alfaBase() {
  const value=String(process.env.ALFA_API_BASE||'').trim();
  if(!value) throw new Error('alfa_api_base_missing');
  const u=new URL(value);
  const allowed=['pay.alfabank.ru','alfa.rbsuat.com','tws.egopay.ru'];
  if(u.protocol!=='https:' || !allowed.includes(u.hostname)) throw new Error('alfa_api_base_invalid');
  return u.href.endsWith('/')?u.href:u.href+'/';
}
async function postJson(url, payload, headers={}) {
  const response=await fetch(url,{method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(payload),signal:AbortSignal.timeout(15000)});
  const data=await response.json().catch(()=>({}));
  if(!response.ok) throw new Error('provider_http_'+response.status);
  return data;
}
async function postForm(url, payload) {
  const response=await fetch(url,{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams(payload),signal:AbortSignal.timeout(15000)});
  const data=await response.json().catch(()=>({}));
  if(!response.ok) throw new Error('provider_http_'+response.status);
  return data;
}
async function markPaid(orderId, provider, eventType, providerEventId, payload={}) {
  const changed=await query(
    `UPDATE payment_orders SET status='paid',paid_at=coalesce(paid_at,now()),updated_at=now()
     WHERE id=$1 AND provider=$2 AND status<>'paid' RETURNING id,child_id`,
    [orderId,provider]
  );
  await query(
    `INSERT INTO payment_events(order_id,provider,event_type,provider_event_id,payload)
     VALUES($1,$2,$3,$4,$5::jsonb) ON CONFLICT(provider,provider_event_id) DO NOTHING`,
    [orderId,provider,eventType,providerEventId||null,JSON.stringify(payload).slice(0,10000)]
  );
  if(changed[0] && changed[0].child_id) {
    await query(
      `INSERT INTO child_entitlements(child_id,order_id,starts_at,ends_at)
       SELECT o.child_id,o.id,
         greatest(now(),coalesce((SELECT max(e.ends_at) FROM child_entitlements e WHERE e.child_id=o.child_id),now())),
         greatest(now(),coalesce((SELECT max(e.ends_at) FROM child_entitlements e WHERE e.child_id=o.child_id),now())) + make_interval(days=>p.period_days)
       FROM payment_orders o JOIN payment_plans p ON p.id=o.plan_id WHERE o.id=$1
       ON CONFLICT(order_id) DO NOTHING`,
      [orderId]
    );
  }
  return !!changed[0];
}
async function updateOrderStatus(orderId, status, provider, payload={}) {
  const mapping = { FAILED:'failed', REJECTED:'failed', CANCELED:'cancelled', CANCELLED:'cancelled', REFUNDED:'refunded' };
  const next = mapping[status];
  if(next) {
    await query('UPDATE payment_orders SET status=$2,updated_at=now() WHERE id=$1 AND status NOT IN (\'paid\',\'refunded\')',[orderId,next]);
  }
  await query(
    `INSERT INTO payment_events(order_id,provider,event_type,payload)
     VALUES($1,$2,$3,$4::jsonb)`,
    [orderId,provider,String(status).slice(0,40),JSON.stringify(payload).slice(0,10000)]
  );
}
async function checkTbank(order) {
  if(!process.env.TBANK_TERMINAL_KEY || !process.env.TBANK_API_TOKEN || !process.env.TBANK_PASSWORD || !order.provider_order_id) return;
  const payload={TerminalKey:process.env.TBANK_TERMINAL_KEY,PaymentId:String(order.provider_order_id)};
  payload.Token=tbankToken(payload,process.env.TBANK_PASSWORD);
  const data=await postJson('https://securepay.tinkoff.ru/v2/GetState',payload,{Authorization:'Bearer '+process.env.TBANK_API_TOKEN});
  if(data.Status==='CONFIRMED') await markPaid(order.id,'tbank','CONFIRMED',String(data.PaymentId||order.provider_order_id),data);
  else if(['REJECTED','CANCELED'].includes(data.Status)) await updateOrderStatus(order.id,data.Status,'tbank',data);
}
async function checkAlfa(order) {
  if(!process.env.ALFA_MERCHANT_LOGIN || !process.env.ALFA_MERCHANT_PASSWORD || !order.provider_order_id) return;
  const base=alfaBase();
  const data=await postForm(base+'getOrderStatusExtended.do',{
    userName:process.env.ALFA_MERCHANT_LOGIN,
    password:process.env.ALFA_MERCHANT_PASSWORD,
    orderId:String(order.provider_order_id)
  });
  const status=Number(data.orderStatus);
  if(status===2) await markPaid(order.id,'alfa','ORDER_STATUS_2',String(order.provider_order_id),data);
  else if(status===3) await updateOrderStatus(order.id,'CANCELED','alfa',data);
  else if(status===6) await updateOrderStatus(order.id,'FAILED','alfa',data);
}
module.exports={tbankToken,timingSafeHex,alfaBase,postJson,postForm,markPaid,updateOrderStatus,checkTbank,checkAlfa};
