'use strict';
const crypto = require('node:crypto');
const { cors,send,body,requireParent,query,method }=require('../_lib/common');
const {tbankToken,alfaBase,postJson,postForm}=require('../_lib/payments');
const APP=()=>String(process.env.YZ_PUBLIC_APP_URL||'https://paulafanasyev.github.io/ya-zaryadka-ai').replace(/\/$/,'');
const API=()=>{
  const value=String(process.env.YZ_API_PUBLIC_URL||'').trim();
  if(!value) throw new Error('payment_callback_api_url_missing');
  const url=new URL(value);
  if(url.protocol!=='https:' || url.pathname!=='/' || url.search || url.hash) throw new Error('payment_callback_api_url_invalid');
  return url.origin;
};
module.exports=async function handler(req,res) {
  cors(req,res); if(!method(req,res,['POST'])) return;
  try {
    const parent=await requireParent(req,res); if(!parent) return;
    if(process.env.YZ_PAYMENTS_ENABLED!=='true' || process.env.YZ_FISCALIZATION_CONFIRMED!=='true') return send(res,503,{error:'payments_disabled',message:'Приём платежей будет включён после тестов, договора и подтверждения фискализации.'});
    const input=body(req),provider=String(input.provider||''),planCode=String(input.planCode||''),childId=String(input.childId||'');
    if(!['tbank','alfa'].includes(provider)) return send(res,400,{error:'provider_invalid'});
    const child=await query('SELECT id FROM children WHERE id=$1 AND parent_id=$2 AND archived_at IS NULL LIMIT 1',[childId,parent.id]);
    if(!child[0]) return send(res,404,{error:'child_not_found'});
    const plans=await query('SELECT id,code,title,amount_kopeks,period_days FROM payment_plans WHERE code=$1 AND active=true LIMIT 1',[planCode]);
    if(!plans[0]) return send(res,404,{error:'plan_not_found'});
    const plan=plans[0];
    const orderId=crypto.randomUUID();
    await query(
      `INSERT INTO payment_orders(id,parent_id,child_id,plan_id,provider,provider_order_id,amount_kopeks,status)
       VALUES($1,$2,$3,$4,$5,$1,$6,'created')`,
      [orderId,parent.id,childId,plan.id,provider,plan.amount_kopeks]
    );
    const returnUrl=APP()+'/parent.html?payment='+encodeURIComponent(orderId);
    let paymentUrl='';
    if(provider==='tbank') {
      const terminal=process.env.TBANK_TERMINAL_KEY, password=process.env.TBANK_PASSWORD, apiToken=process.env.TBANK_API_TOKEN;
      if(!terminal||!password||!apiToken) return send(res,503,{error:'tbank_not_configured'});
      const payload={TerminalKey:terminal,Amount:plan.amount_kopeks,OrderId:orderId,Description:String(plan.title).slice(0,140),PayType:'O',
        NotificationURL:API()+'/api/payments/notify/tbank',
        SuccessURL:returnUrl,FailURL:returnUrl};
      payload.Token=tbankToken(payload,password);
      const data=await postJson('https://securepay.tinkoff.ru/v2/Init',payload,{Authorization:'Bearer '+apiToken});
      if(!data.Success||!data.PaymentURL) throw new Error('tbank_init_failed');
      paymentUrl=data.PaymentURL;
      await query(`UPDATE payment_orders SET status='pending',provider_order_id=$2,payment_url=$3,updated_at=now() WHERE id=$1`,[orderId,String(data.PaymentId||orderId),paymentUrl]);
    } else {
      const base=alfaBase();
      const userName=process.env.ALFA_MERCHANT_LOGIN,password=process.env.ALFA_MERCHANT_PASSWORD;
      if(!userName||!password) return send(res,503,{error:'alfa_not_configured'});
      const data=await postForm(base+'register.do',{
        userName,password,orderNumber:orderId,amount:String(plan.amount_kopeks),
        returnUrl,description:String(plan.title).slice(0,100),language:'ru'
      });
      if(String(data.errorCode)!=='0'||!data.formUrl||!data.orderId) throw new Error('alfa_register_failed');
      paymentUrl=data.formUrl;
      await query(`UPDATE payment_orders SET status='pending',provider_order_id=$2,payment_url=$3,updated_at=now() WHERE id=$1`,[orderId,String(data.orderId),paymentUrl]);
    }
    return send(res,201,{orderId,paymentUrl,provider,amountKopeks:plan.amount_kopeks});
  } catch(error) {
    console.error('[payments/checkout]',error.message);
    return send(res,502,{error:'checkout_failed',message:'Банк не создал платёж. Проверьте конфигурацию терминала.'});
  }
};
