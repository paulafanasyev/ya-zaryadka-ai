'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../assets/pico/tutor.js');

function path(points) {
  return { er: false, p: points };
}
function line(y, x0 = 0.1, x1 = 0.9, n = 100) {
  const points = [];
  for (let i = 0; i <= n; i++) points.push([x0 + (x1 - x0) * i / n, y]);
  return path(points);
}

test('точная обводка линии проходит проверку', () => {
  const step = { g: [{ l: [[0.1, 0.5], [0.9, 0.5]] }] };
  const result = T.evaluateDrawingStep(step, [line(0.5)]);
  assert.equal(result.pass, true, JSON.stringify(result));
  assert.ok(result.coverage >= 62);
  assert.ok(result.precision >= 32);
});

test('произвольная линия не проходит проверку образца', () => {
  const step = { g: [{ l: [[0.1, 0.5], [0.9, 0.5]] }] };
  const result = T.evaluateDrawingStep(step, [line(0.15)]);
  assert.equal(result.pass, false, JSON.stringify(result));
});

test('нельзя пропустить вторую часть составного рисунка', () => {
  const step = { g: [
    { l: [[0.1, 0.2], [0.9, 0.2]] },
    { l: [[0.1, 0.8], [0.9, 0.8]] }
  ] };
  const result = T.evaluateDrawingStep(step, [line(0.2)]);
  assert.equal(result.pass, false, JSON.stringify(result));
});

test('обводка всех частей составного рисунка проходит проверку', () => {
  const step = { g: [
    { l: [[0.1, 0.2], [0.9, 0.2]] },
    { l: [[0.1, 0.8], [0.9, 0.8]] }
  ] };
  const result = T.evaluateDrawingStep(step, [line(0.2), line(0.8)]);
  assert.equal(result.pass, true, JSON.stringify(result));
});

test('ластик не считается нарисованной линией', () => {
  const step = { g: [{ l: [[0.1, 0.5], [0.9, 0.5]] }] };
  const result = T.evaluateDrawingStep(step, [{ er: true, p: [[0.1, 0.5], [0.9, 0.5]] }]);
  assert.equal(result.pass, false);
});

test('рисунок из точек можно выполнить касаниями', () => {
  const step = { g: [{ f: [0.3, 0.3, 0.02] }, { f: [0.7, 0.7, 0.02] }] };
  const result = T.evaluateDrawingStep(step, [
    path([[0.3, 0.3]]),
    path([[0.7, 0.7]])
  ]);
  assert.equal(result.pass, true, JSON.stringify(result));
});
