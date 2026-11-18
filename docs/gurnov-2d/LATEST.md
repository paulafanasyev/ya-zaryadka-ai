# Гурнов 2D — текущая версия

Текущая версия: **v1.8.0**. Разработка ведётся в ветке `feat/gurny-2d-puppet-animation`.

- v1.8.0: проверены 117 промежуточных кадров на 13 переходах с шагом до 5°; руки в позе `arms_up` подняты до 145°.
- Подготовлен интеграционный SVG-адаптер для экрана «Зарядки чемпионов»: текущий canvas-placeholder заменяется векторной сценой из 393 контуров; API поз/паузы сохранён.
- Подготовлен service worker `yz-v24`: SVG/JS assets добавлены в offline shell, старый Three.js stage удалён из списка precache.
- Chromium DOM harness: семь типов движения, pause/resume, отсутствие старого canvas, ноль ошибок — PASS.
- Полное приложение, production same-origin fetch, service-worker cold-start, Android WebView и сходство лица 1:1 — NOT PROVEN.
- Интеграционные файлы приложения и полный SVG-пакет приложены в архив v1.8.0; GitHub docs обновлены.

`main` не изменён. APK не собирался. PR/merge не выполнялись.
