# Гурнов 2D — v1.6.0: анатомический SVG-риг

- Пересобрана векторная основа из предоставленного 2D-рисунка. Растр используется только при сборке.
- 17 SVG-групп, 391 path в текущем локальном SVG.
- Pivots перенесены к плечам, локтям, запястьям, тазу, коленям и голеностопам.
- Иерархические матрицы учитывают поворот родителя; добавлены плавные переходы, отмена последовательности и комплекс разминки.
- Голова вручную перерисована SVG-контурами по фронтальному и профильному фото-референсам. Сходство 1:1 не доказано.

## Сборка
Скопировать пользовательский рисунок в `reference/Gurnov_2D_character_front.png`, затем:
```bash
pip install -r requirements.txt
python build_vector_puppet.py --input reference/Gurnov_2D_character_front.png --output gurnov-puppet.svg
python validate_rig.py
node --check puppet.js
node test_puppet_runtime.js
```
Для просмотра открыть `index.html` через локальный HTTP-сервер; рядом должны лежать `puppet.js` и `gurnov-puppet.svg`.

## Проверки
- SVG структура — PASS: 17 групп, pivots, 391 path, без image/foreignObject/script и внешних ресурсов.
- JavaScript синтаксис — PASS: `node --check`.
- Логика рига — PASS: mock-DOM тесты attach, семь поз, матрицы, последовательность и отмена цикла.
- Пять статических поз отрендерены для визуального осмотра.
- Настоящий браузер — NOT PROVEN: Chromium заблокировал локальный HTTP/file доступ политикой среды.
- Суставные швы в крайних позах — NOT PROVEN.
- Сходство лица 1:1 — NOT PROVEN; требуется художественная приёмка.
- Android runtime — NOT PROVEN.

Изменения только в `feat/gurny-2d-puppet-animation`. main не менялся, APK не собирался, PR не сливался.
