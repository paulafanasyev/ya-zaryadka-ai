'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { tbankToken, timingSafeHex, alfaBase } = require('../backend/api/_lib/payments');

test('T-Bank token calculation is independent of property order', () => {
  const left = { TerminalKey:'TERMINAL', Amount:100, OrderId:'order-1', Data:{ignored:true} };
  const right = { OrderId:'order-1', Data:{ignored:false}, Amount:100, TerminalKey:'TERMINAL' };
  assert.equal(tbankToken(left,'password'),tbankToken(right,'password'));
});

test('T-Bank signature comparison rejects malformed and mismatched tokens', () => {
  const signature=tbankToken({TerminalKey:'TERMINAL',Amount:100},'password');
  assert.equal(timingSafeHex(signature,signature),true);
  assert.equal(timingSafeHex(signature,'not-a-token'),false);
  assert.equal(timingSafeHex('',''),false);
});

test('Alfa acquiring base accepts documented HTTPS gateways', () => {
  const previous=process.env.ALFA_API_BASE;
  try {
    process.env.ALFA_API_BASE='https://pay.alfabank.ru/payment/rest/';
    assert.equal(alfaBase(),'https://pay.alfabank.ru/payment/rest/');
    process.env.ALFA_API_BASE='https://tws.egopay.ru/api/ab/rest';
    assert.equal(alfaBase(),'https://tws.egopay.ru/api/ab/rest/');
  } finally {
    if(previous===undefined) delete process.env.ALFA_API_BASE;
    else process.env.ALFA_API_BASE=previous;
  }
});

test('Alfa acquiring base rejects HTTP and unapproved hosts', () => {
  const previous=process.env.ALFA_API_BASE;
  try {
    process.env.ALFA_API_BASE='http://pay.alfabank.ru/payment/rest/';
    assert.throws(()=>alfaBase(),/alfa_api_base_invalid/);
    process.env.ALFA_API_BASE='https://bad.example/payment/rest/';
    assert.throws(()=>alfaBase(),/alfa_api_base_invalid/);
  } finally {
    if(previous===undefined) delete process.env.ALFA_API_BASE;
    else process.env.ALFA_API_BASE=previous;
  }
});
