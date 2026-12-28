'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../core.js');
const Detector = require('../detector.js');

test('каталог не содержит дублирующее упражнение «Пружинка»', () => {
  assert.equal(C.EXERCISES.spring, undefined);
  assert.equal(Detector.createDetector('spring').supported, false);
});

test('новое упражнение «Повороты корпуса» имеет детектор и инструкцию', () => {
  assert.equal(C.EXERCISES.twist.name, 'Повороты корпуса');
  assert.equal(Detector.createDetector('twist').supported, true);
});

test('все программы ссылаются только на существующие упражнения', () => {
  for (const program of C.PROGRAMS) {
    for (const id of program.exercises) assert.ok(C.EXERCISES[id], program.id + ' -> ' + id);
  }
});

test('обновлённые комплексы включают повороты корпуса вместо пружинки', () => {
  const easy = C.PROGRAMS.find((p) => p.id === 'easy');
  const all = C.PROGRAMS.find((p) => p.id === 'all');
  assert.ok(easy.exercises.includes('twist'));
  assert.ok(easy.exercises.includes('trunk'));
  assert.ok(all.exercises.includes('twist'));
  assert.ok(all.exercises.includes('trunk'));
  assert.ok(!easy.exercises.includes('spring'));
  assert.ok(!all.exercises.includes('spring'));
});

test('отжимания от стены доступны и распознаются отдельным детектором', () => {
  assert.equal(C.exerciseForAge('pushup', 6).name, 'Отжимания от стены');
  assert.equal(C.exerciseForAge('pushup', 9).name, 'Отжимания с колен');
  assert.equal(C.exerciseForAge('pushup', 14).name, 'Классические отжимания');
  assert.equal(Detector.createDetector('pushup').supported, true);
  assert.ok(C.PROGRAMS.find((p) => p.id === 'power').exercises.includes('pushup'));
  assert.ok(C.PROGRAMS.find((p) => p.id === 'all').exercises.includes('pushup'));
});

test('вариант отжиманий выбирается по возрасту', () => {
  assert.match(C.exerciseForAge('pushup', 7).description, /стене/);
  assert.match(C.exerciseForAge('pushup', 8).description, /колени/);
  assert.match(C.exerciseForAge('pushup', 12).description, /пяток/);
});
test('нормы отжиманий различаются по возрастным уровням', () => {
  assert.deepEqual(C.exerciseForAge('pushup', 6).norms, [4, 6, 8]);
  assert.deepEqual(C.exerciseForAge('pushup', 14).norms, [3, 5, 8]);
});

test('библиотека творчества выдаёт 100 заданий и возрастные категории', () => {
  const lib = require('../assets/pico/coloring-library.js').YZColoring;
  const young = lib.bandForAge(7), older = lib.bandForAge(8);
  assert.equal(lib.items(young, 0).length, 100);
  assert.ok(young.cats.includes('Алфавит'));
  assert.ok(!older.cats.includes('Алфавит'));
  assert.ok(older.cats.includes('Лабиринты'));
  assert.ok(older.cats.includes('Логика'));
  assert.ok(older.cats.includes('Контуры'));
});
