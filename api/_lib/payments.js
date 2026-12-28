'use strict';
const { query } = require('./common');

function tbankToken(params, password) {
  const values = { ...params, Password: password };
  const joined = Object.keys(values)
    .filter(key => key !== 'Token' && values[key] !== undefined && values[key] !== null && typeof values[key] !== 'object')
    .sort()
    .map(key => String(values[key]))
    .join('');
  return require('node:crypto').createHash('sha256').update(joined, 'utf8').digest('hex');
}
function timingSafeHex(a,b) {
  if (!/^[a-f0-9]{64}$/i.test(String(a || '')) || !/^[a-f0-9]{64}$/i.test(String(b || ''))) return false;
  const x=Buffer.from(a,'hex'), y=Buffer.from(b,'hex');
  return x.length===y.length && require('node:crypto').timingSafeEqual(x,y);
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
function safeEventPayload(payload) {
  const allowed=['Status','PaymentId','OrderId','Amount','Success','ErrorCode','Message','orderStatus','orderNumber','actionCode','actionCodeDescription','currency','date'];
  const output={};
  for(const key of allowed) {
    const value=payload && payload[key];
    if(['string','number','boolean'].includes(typeof value)) output[key]=String(value).slice(0,512);
  }
  return output;
}
async function markPaid(orderId, provider, eventType, providerEventId, payload={}) {
  const eventJson=JSON.stringify(safeEventPayload(payload));
  const rows=await query(
    `WITH changed AS (
       UPDATE payment_orders SET status='paid',paid_at=coalesce(paid_at,now()),updated_at=now()
       WHERE id=$1 AND provider=$2 AND status NOT IN ('paid','refunded')
       RETURNING id,child_id
     ),
     saved_event AS (
       INSERT INTO payment_events(order_id,provider,event_type,provider_event_id,payload)
       SELECT id,$2,$3,$4,$5::jsonb FROM payment_orders WHERE id=$1
       ON CONFLICT(provider,provider_event_id) DO NOTHING
       RETURNING order_id
     ),
     granted AS (
       INSERT INTO child_entitlements(child_id,order_id,starts_at,ends_at)
       SELECT c.child_id,c.id,
         greatest(now(),coalesce((SELECT max(e.ends_at) FROM child_entitlements e WHERE e.child_id=c.child_id),now())),
         greatest(now(),coalesce((SELECT max(e.ends_at) FROM child_entitlements e WHERE e.child_id=c.child_id),now())) + make_interval(days=>p.period_days)
       FROM changed c
       JOIN payment_orders o ON o.id=c.id
       JOIN payment_plans p ON p.id=o.plan_id
       WHERE c.child_id IS NOT NULL
       ON CONFLICT(order_id) DO NOTHING
       RETURNING id
     )
     SELECT id FROM changed`,
    [orderId,provider,eventType,providerEventId||null,eventJson]
  );
  return !!rows[0];
}
async function updateOrderStatus(orderId, status, provider, payload={}) {
  const mapping = { FAILED:'failed', REJECTED:'failed', CANCELED:'cancelled', CANCELLED:'cancelled', REFUNDED:'refunded' };
  const next = mapping[status];
  const eventJson=JSON.stringify(safeEventPayload(payload));
  await query(
    `WITH updated AS (
       UPDATE payment_orders SET status=$2,updated_at=now()
       WHERE id=$1 AND provider=$3 AND status NOT IN ('paid','refunded')
       RETURNING id
     )
     INSERT INTO payment_events(order_id,provider,event_type,payload)
     SELECT id,$3,$4,$5::jsonb FROM payment_orders WHERE id=$1`,
    [orderId,next||'pending',provider,String(status).slice(0,40),eventJson]
  );
}
async function checkTbank(order) {
  if(!process.env.TBANK_TERMINAL_KEY || !process.env.TBANK_API_TOKEN || !process.env.TBANK_PASSWORD || !order.provider_order_id) return;
  const payload={TerminalKey:process.env.TBANK_TERMINAL_KEY,PaymentId:String(order.provider_order_id)};
  payload.Token=tbankToken(payload,process.env.TBANK_PASSWORD);
  const data=await postJson('https://securepay.tinkoff.ru/v2/GetState',payload,{Authorization:'Bearer '+process.env.TBANK_API_TOKEN});
  if(data.Status==='CONFIRMED') {
    if(Number(data.Amount)!==Number(order.amount_kopeks)) throw new Error('tbank_status_amount_mismatch');
    await markPaid(order.id,'tbank','CONFIRMED',String(data.PaymentId||order.provider_order_id),data);
  } else if(['REJECTED','CANCELED'].includes(data.Status)) {
    await updateOrderStatus(order.id,data.Status,'tbank',data);
  }
}
async function checkAlfa(order) {
  if(!process.env.ALFA_MERCHANT_LOGIN || !process.env.ALFA_MERCHANT_PASSWORD || !order.provider_order_id) return;
  const data=await postForm(alfaBase()+'getOrderStatusExtended.do',{
    userName:process.env.ALFA_MERCHANT_LOGIN,
    password:process.env.ALFA_MERCHANT_PASSWORD,
    orderId:String(order.provider_order_id)
  });
  const status=Number(data.orderStatus);
  if(status===2) {
    if(data.amount!==undefined && Number(data.amount)!==Number(order.amount_kopeks)) throw new Error('alfa_status_amount_mismatch');
    await markPaid(order.id,'alfa','ORDER_STATUS_2',String(order.provider_order_id),data);
  } else if(status===3) await updateOrderStatus(order.id,'CANCELED','alfa',data);
  else if(status===4) await updateOrderStatus(order.id,'REFUNDED','alfa',data);
  else if(status===6) await updateOrderStatus(order.id,'FAILED','alfa',data);
}
module.exports={tbankToken,timingSafeHex,alfaBase,postJson,postForm,markPaid,updateOrderStatus,checkTbank,checkAlfa};
