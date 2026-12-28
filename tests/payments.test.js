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

test('Mobile-only navigation CTA stays hidden on desktop and visible in the open mobile menu', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const css = fs.readFileSync(path.join(__dirname, '..', 'assets/site/site.css'), 'utf8');
  assert.match(css, /\.links a\.m-cta\s*\{\s*display:\s*none\s*\}/);
  assert.match(css, /\.links\.open \.m-cta\s*\{[^}]*display:\s*flex/);
});

test('Standalone parent and policy pages wrap consent text and long titles on mobile', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  const parent = read('parent.html');
  const privacy = read('privacy.html');
  const terms = read('terms.html');
  assert.match(parent, /\.check\{display:block;position:relative;padding-left:26px/);
  assert.match(parent, /\.check input\{width:16px;height:16px;position:absolute/);
  for (const page of [privacy, terms]) {
    assert.match(page, /h1\{color:#1e6f31;font-size:clamp\(1\.25rem,5\.4vw,2rem\)/);
    assert.match(page, /overflow-wrap:anywhere/);
  }
});

test('Parent feature cards keep text in a responsive, non-overflowing grid', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const css = fs.readFileSync(path.join(__dirname, '..', 'assets/site/site.css'), 'utf8');
  const page = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.doesNotMatch(css, /\.p-list\s+div\s*\{/);
  assert.match(css, /\.p-list>div\s*\{[\s\S]*?grid-template-columns:\s*48px\s+minmax\(0,\s*1fr\)/);
  assert.match(css, /\.p-list>div>div\s*\{[\s\S]*?display:\s*block/);
  assert.match(css, /\.p-list h3\s*\{[\s\S]*?overflow-wrap:\s*anywhere/);
  assert.match(css, /\.p-list p\s*\{[\s\S]*?line-height:\s*1\.55/);
  assert.match(css, /@media\s*\(max-width:\s*640px\)[\s\S]*?\.parents\s*\{\s*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  assert.match(page, /assets\/site\/site\.css\?v=9/);
  for (const heading of [
    'Камера только для движений',
    'Родительский режим под PIN',
    'Прогресс без сравнений',
    'Без рекламы в приложении'
  ]) assert.ok(page.includes(heading), 'Missing parent feature: ' + heading);
});
