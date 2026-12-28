'use strict';
const { cors, send, query, method } = require('../_lib/common');
module.exports = async function handler(req,res) {
  cors(req,res); if(!method(req,res,['GET'])) return;
  try {
    const plans=await query('SELECT code,title,description,amount_kopeks,currency,period_days FROM payment_plans WHERE active=true ORDER BY amount_kopeks');
    const providers={
      tbank:!!(process.env.TBANK_TERMINAL_KEY&&process.env.TBANK_API_TOKEN&&process.env.TBANK_PASSWORD),
      alfa:!!(process.env.ALFA_API_BASE&&process.env.ALFA_MERCHANT_LOGIN&&process.env.ALFA_MERCHANT_PASSWORD)
    };
    return send(res,200,{plans,paymentsEnabled:process.env.YZ_PAYMENTS_ENABLED==='true'&&process.env.YZ_FISCALIZATION_CONFIRMED==='true',providers});
  } catch(error) { console.error('[payments/plans]',error.message); return send(res,500,{error:'plans_unavailable'}); }
};
