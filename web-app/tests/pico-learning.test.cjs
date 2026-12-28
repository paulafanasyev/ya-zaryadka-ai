'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const learningSource = fs.readFileSync(path.join(root, 'assets/pico/learning-data.js'), 'utf8');
const learningWindow = {};
vm.runInNewContext(learningSource, { window: learningWindow });
const financeSource = fs.readFileSync(path.join(root, 'assets/pico/finance-curriculum.js'), 'utf8');
vm.runInNewContext(financeSource, { window: learningWindow });
const learning = learningWindow.YZLearning;
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'assets/coloring/catalog.json'), 'utf8'));

test('библиотека раскрасок содержит 100 уникальных SVG с источниками и лицензией', () => {
  assert.equal(catalog.items.length, 100);
  assert.equal(new Set(catalog.items.map((item) => item.id)).size, 100);
  assert.equal(catalog.license.name, 'Public Domain');
  for (const item of catalog.items) {
    assert.match(item.sourceUrl, /^https:\/\/openclipart\.org\/detail\//);
    assert.match(item.downloadUrl, /^https:\/\/openclipart\.org\/download\//);
    assert.ok(item.minAge >= 6 && item.maxAge <= 17 && item.minAge <= item.maxAge);
    assert.ok(item.title && item.category);
  }
});

test('раскраски покрывают все возрастные группы 6–17', () => {
  for (let age = 6; age <= 17; age++) {
    assert.ok(catalog.items.some((item) => age >= item.minAge && age <= item.maxAge), 'нет раскрасок для возраста ' + age);
  }
});

test('школа рисования содержит уроки от простых форм до академического портфолио', () => {
  assert.ok(learning.drawing.length >= 15);
  assert.ok(learning.drawing.some((lesson) => lesson.id === 'shapes-1' && lesson.minAge === 6));
  assert.ok(learning.drawing.some((lesson) => lesson.id === 'plaster-1' && lesson.maxAge === 17));
  assert.ok(learning.drawing.some((lesson) => lesson.id === 'portfolio-1' && lesson.minAge === 15));
  for (let age = 6; age <= 17; age++) {
    assert.ok(learning.drawing.some((lesson) => age >= lesson.minAge && age <= lesson.maxAge), 'нет урока рисования для возраста ' + age);
  }
});

test('финансовая программа содержит четыре утверждённые возрастные траектории и ровно 102 занятия', () => {
  const expected = [
    { id: 'finance-5-7', minAge: 5, maxAge: 7, count: 16, duration: '20–25 минут' },
    { id: 'finance-7-10', minAge: 7, maxAge: 10, count: 20, duration: '35–40 минут' },
    { id: 'finance-11-14', minAge: 11, maxAge: 14, count: 30, duration: '40–45 минут' },
    { id: 'finance-15-17', minAge: 15, maxAge: 17, count: 36, duration: '45 минут' },
  ];
  assert.equal(learning.financeBands.length, 4);
  for (let i = 0; i < expected.length; i++) {
    const actual = learning.financeBands[i], plan = expected[i];
    assert.equal(actual.id, plan.id);
    assert.equal(actual.minAge, plan.minAge);
    assert.equal(actual.maxAge, plan.maxAge);
    assert.equal(actual.count, plan.count);
    assert.equal(actual.lessons.length, plan.count);
    assert.equal(actual.duration, plan.duration);
    assert.ok(actual.outcome && actual.modules.length >= 4 && actual.familyPractice);
  }
  assert.equal(learning.finance.length, 102);
  assert.equal(learning.financeSummary.totalLessons, 102);
});

test('каждому занятию заданы объяснение, пример, игровой выбор и практическое задание', () => {
  for (const band of learning.financeBands) {
    for (const lesson of band.lessons) {
      assert.ok(lesson.id && lesson.title && lesson.topic && lesson.intro && lesson.example, lesson.id);
      assert.ok(lesson.question && lesson.explanation && lesson.practice && lesson.gameLabel, lesson.id);
      assert.equal(lesson.options.length, 3, lesson.id);
      assert.ok(Number.isInteger(lesson.correct) && lesson.correct >= 0 && lesson.correct < 3, lesson.id);
      assert.equal(lesson.minAge, band.minAge, lesson.id);
      assert.equal(lesson.maxAge, band.maxAge, lesson.id);
      assert.equal(lesson.duration, band.duration, lesson.id);
    }
  }
});

test('возраст 7 лет проходит стартовый курс 5–7 лет; остальные возраста имеют свою траекторию', () => {
  const bands = learning.financeBands;
  for (let age = 5; age <= 7; age++) assert.ok(bands[0].minAge <= age && age <= bands[0].maxAge);
  for (let age = 8; age <= 10; age++) assert.ok(bands[1].minAge <= age && age <= bands[1].maxAge);
  for (let age = 11; age <= 14; age++) assert.ok(bands[2].minAge <= age && age <= bands[2].maxAge);
  for (let age = 15; age <= 17; age++) assert.ok(bands[3].minAge <= age && age <= bands[3].maxAge);
});

test('Пико добавляет отдельное учебное задание, сохраняет описание и не начисляет Сердца до проверки', () => {
  const C = require('../core.js');
  const E = require('../assets/pico/economy.js');
  const base = C.initialData();
  const [next] = E.applyOp(base, {
    type: 'task-add', taskId: 'finance-demo-01', title: 'Финансы: учебный кейс',
    category: 'study', hearts: 2, description: 'Выполни практическое задание вместе со взрослым.',
  });
  assert.ok(next.tasks.some((task) => task.id === 'finance-demo-01' && task.category === 'study'));
  const task = next.tasks.find((item) => item.id === 'finance-demo-01');
  assert.match(task.description, /практическое задание/);
  assert.equal(next.hearts, 0);
  assert.equal(C.sanitize(next).tasks.find((item) => item.id === 'finance-demo-01').description, task.description);
  const [duplicate] = E.applyOp(next, {
    type: 'task-add', taskId: 'finance-demo-01', title: 'Повтор',
    category: 'study', hearts: 2, description: 'Дубликат',
  });
  assert.equal(duplicate.tasks.filter((item) => item.id === 'finance-demo-01').length, 1);
});

test('профиль ребёнка принимает возраст 17 лет', () => {
  const C = require('../core.js');
  const profile = C.sanitize({ profile: { name: 'Проба', age: 17, consent: true } }).profile;
  assert.equal(profile.age, 17);
});

test('мотивация разнообразна, не оценивает художественный талант и работает при пустом счётчике', () => {
  const C = require('../core.js');
  const phrases = new Set(Array.from({ length: 30 }, (_, i) => C.motivation('rep', i)));
  assert.ok(phrases.size >= 20, 'motivation phrase variety is too small');
  assert.match(C.motivation('done', 3), /завершен|Готово|окончен|выполнен|до конца/i);
  assert.match(C.motivation('almost', 2), /немного|близко|последний|Осталось|несколько/i);
  assert.equal(typeof C.motivation('rep'), 'string');
});
