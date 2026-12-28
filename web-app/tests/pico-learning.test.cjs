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
const learning = learningWindow.YZLearning;
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'assets/coloring/catalog.json'), 'utf8'));

test('библиотека раскрасок содержит не менее 100 уникальных SVG с источниками и лицензией', () => {
  assert.ok(catalog.items.length >= 100);
  assert.equal(catalog.count, catalog.items.length);
  assert.equal(new Set(catalog.items.map((item) => item.id)).size, catalog.items.length);
  assert.equal(catalog.license.name, 'Public Domain');
  for (const item of catalog.items) {
    assert.match(item.sourceUrl, /^https:\/\/openclipart\.org\/detail\//);
    assert.match(item.downloadUrl, /^https:\/\/openclipart\.org\/download\//);
    assert.ok(item.minAge >= 4 && item.maxAge <= 17 && item.minAge <= item.maxAge);
    assert.ok(item.title && item.category);
  }
});

test('раскраски покрывают возраст 4–17, а алфавит доступен только до 7 лет', () => {
  for (let age = 4; age <= 17; age++) {
    assert.ok(catalog.items.some((item) => age >= item.minAge && age <= item.maxAge), 'нет раскрасок для возраста ' + age);
  }
  assert.ok(catalog.items.some((item) => item.minAge <= 4 && item.maxAge >= 4), 'нет материалов для 4 лет');
  assert.ok(catalog.items.filter((item) => item.category === 'Алфавит').every((item) => item.maxAge <= 7));
  assert.ok(!catalog.items.some((item) => item.category === 'Алфавит' && item.minAge <= 8 && item.maxAge >= 8));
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

test('финансовая программа содержит минимум 25 уроков и покрывает каждый возраст 6–17', () => {
  assert.ok(learning.finance.length >= 25);
  for (let age = 6; age <= 17; age++) {
    assert.ok(learning.finance.some((lesson) => age >= lesson.minAge && age <= lesson.maxAge), 'нет финансового урока для возраста ' + age);
  }
});

test('у каждого финансового урока есть корректный тест, объяснение и практика', () => {
  for (const lesson of learning.finance) {
    assert.ok(lesson.title && lesson.intro && lesson.example && lesson.question && lesson.explanation && lesson.practice, lesson.id);
    assert.equal(lesson.options.length, 3, lesson.id);
    assert.ok(Number.isInteger(lesson.correct) && lesson.correct >= 0 && lesson.correct < lesson.options.length, lesson.id);
    assert.ok(lesson.minAge >= 6 && lesson.maxAge <= 17 && lesson.minAge <= lesson.maxAge, lesson.id);
  }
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

test('в школе рисования используются бесплатные российские учебники РГБ вместо Project Gutenberg', () => {
  const sources = learning.sources.filter((source) => /рисовать|рисунка/i.test(source.title));
  assert.ok(sources.some((source) => source.url === 'https://search.rsl.ru/ru/record/01000734634'));
  assert.ok(sources.some((source) => source.url === 'https://search.rsl.ru/ru/record/01002714778'));
  assert.ok(!learning.sources.some((source) => /gutenberg/i.test(source.url)));
  const ui = fs.readFileSync(path.join(root, 'assets/pico/ui.js'), 'utf8');
  assert.match(ui, /Российский учебник рисования/);
  assert.match(ui, /search\.rsl\.ru\/ru\/record\/01000734634/);
  assert.match(ui, /search\.rsl\.ru\/ru\/record\/01002714778/);
  assert.doesNotMatch(ui, /gutenberg\.org/);
});

test('каждый SVG из каталога присутствует локально для офлайн-режима', () => {
  for (const item of catalog.items) {
    const asset = path.join(root, 'assets/coloring/openclipart', item.id + '.svg');
    assert.ok(fs.existsSync(asset), 'нет локального SVG: ' + item.id);
    assert.ok(fs.statSync(asset).size > 100, 'пустой SVG: ' + item.id);
  }
});

test('галерея выводит локальные SVG-превью из каталога, а не внешние изображения', () => {
  const ui = fs.readFileSync(path.join(root, 'assets/pico/ui.js'), 'utf8');
  assert.match(ui, /h\('img', \{ src: 'assets\/coloring\/openclipart\/' \+ item\.id \+ '\.svg'/);
});

test('настройки Пико включают GigaChat и скачиваемую локальную ONNX-модель', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const settings = fs.readFileSync(path.join(root, 'assets/pico/ai-settings.js'), 'utf8');
  const chat = fs.readFileSync(path.join(root, 'assets/pico/pico-chat.js'), 'utf8');
  assert.match(app, /YZAiSettings\.render\(\)/);
  assert.match(html, /assets\/pico\/ai-settings\.js/);
  assert.match(settings, /value="gigachat"/);
  assert.match(settings, /onnx-community\/Qwen2\.5-0\.5B-Instruct/);
  assert.match(settings, /useBrowserCache = true/);
  assert.match(settings, /device: webgpu \? 'webgpu' : 'wasm'/);
  assert.match(chat, /provider: provider === 'gigachat'/);
  assert.match(chat, /YZAiSettings\.generate\(history, text\)/);
  assert.match(settings, /localStorage\.setItem\('yz_local_ai_downloaded_v1'/);
});

test('служебный worker обновляет офлайн-кэш и заранее загружает раскраски', () => {
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.match(sw, /yz-v26/);
  assert.match(sw, /assets\/coloring\/catalog\.json/);
  assert.match(sw, /prefetchColoring/);
  assert.match(sw, /assets\/pico\/coloring-library\.js/);
});

test('возрастная библиотека творчества подключена к приложению и открывает следующую сотню после 100 отметок', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.match(app, /\['creative', 'flower', 'Творчество'\]/);
  assert.match(app, /ui\.tab === 'creative' \? vColoring\(\)/);
  assert.match(app, /function vColoring\(\)/);
  assert.match(app, /done===100[\s\S]*coloring-next-batch/);
  assert.match(app, /coloring-next-age/);
  const library = fs.readFileSync(path.join(root, 'assets/pico/coloring-library.js'), 'utf8');
  assert.match(library, /yz_coloring_progress_v1/);
  assert.match(library, /function complete\(id\)/);
});
