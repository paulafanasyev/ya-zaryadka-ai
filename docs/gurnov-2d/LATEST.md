# Гурнов 2D — текущая версия

## v1.21.0 — визуальный аудит сходства с оригиналом

- VERIFIED: повторно открыты и сопоставлены сохранённые фотографии `1000076531.jpg` (фронт), `1000075557.jpg` (портрет), `1000076563.jpg` (профиль) и текущий `Gurnov_2D_character_front.png`.
- Обнаружены существенные расхождения: возраст/силуэт лица, линия и объём волос, глаза/брови, форма носа и улыбки, усы/борода, ширина корпуса и конечностей, детали спортивного костюма.
- **NOT ACCEPTED:** текущий рисунок — концепт-аппроксимация, не подтверждённое сходство 1:1. Контроллер мимики не устраняет ошибки исходной геометрии.
- Следующий этап: заново нарисовать нейтральный фронт головы и настоящий профиль по фото; затем исправить пропорции тела и форму костюма. Только после визуальной приёмки — повторная настройка рига и проверка цикла движений.
- Отчёт: [Visual likeness gap audit](v1.21.0/visual-likeness-gap-audit.md) · [Validation report](v1.21.0/validation-report.json)
- `main`, production-head и stage не изменялись; PR не создавался; APK не собирался.

## v1.20.0 — изолированный контроллер мимики

- Добавлен тестовый runtime для 6 SVG-групп: волосы, брови, глаза, усы, рот, борода.
- Поддерживаются плавные переходы между нейтральным, доброжелательным и внимательным выражениями, а также отдельное моргание.
- Создан отдельный браузерный стенд; production-head и основной stage не изменялись.
- VERIFIED: изолированная симуляция runtime — 11 из 11 assertions PASS (выражения, моргание, плавная интерполяция, прерывание, SVG-структура). Это не Node test runner и не браузерный тест.
- VERIFIED: код контроллера, его тест и preview сохранены в ветке. NOT PROVEN: браузерное воспроизведение, естественность мимики, анатомические pivots, likeness 1:1. GitHub Actions run #58 продолжает падать до выполнения шагов (steps=null, logs недоступны); Node test runner остаётся NOT PROVEN.

Артефакты:
- [Face expression runtime](../../web-app/assets/champions/gurnov-2d-face-expression.js)
- [Layered face preview](../../web-app/gurnov-2d-face-layered-preview.html)
- [Expression runtime tests](../../web-app/scripts/test-gurnov-2d-face-expression.mjs)
- [Layering notes](v1.20.0/face-expression-runtime.md)
- [Validation report](v1.20.0/validation-report.json)

## v1.19.0 — разбиение головы на адресуемые векторные слои

- VERIFIED (статическая структура): создан отдельный кандидат с 9 подгруппами — уши, волосы, кожа лица, брови, глаза, нос, усы, рот и борода.
- VERIFIED (по исходной разметке): сохранены все 34 SVG shape-элемента (30 path, 2 ellipse, 2 circle) и прежний paint order; добавлены только группы и метаданные pivot/parent.
- Добавлен регрессионный тест точного сохранения графических элементов, проверки 9 групп и запрета растрового/видеоконтента.
- NOT PROVEN: независимая анимация частей лица, анатомическая точность внутренних pivots, likeness 1:1 и browser visual acceptance. Production-head не заменён.

Артефакты:
- [Layered head SVG](../../web-app/assets/champions/gurnov-puppet-head-layered-v1.19.0.svg)
- [Layering test](../../web-app/scripts/test-gurnov-2d-head-layering.mjs)
- [Layering notes](v1.19.0/face-layering.md)
- [Validation report](v1.19.0/validation-report.json)

## v1.18.3 — коррекция расстояния между глазами в кандидате

- VERIFIED: в отдельном SVG-кандидате центры глаз скорректированы с 371/401 до 370/397 SVG units; промежуток уменьшен с 30 до 27 units (≈0.375 → 0.338 ширины лица), по приблизительным фото-якорям 1000076531.jpg.
- Левый глаз с сопутствующими линиями сдвинут на 1 unit влево; правый — на 4 units влево.
- Добавлены статические проверки координат. Визуальная проверка не выполнена; production head не заменён.
- [Eye-anchor correction](v1.18.3/eye-anchor-correction.md) · [Validation report](v1.18.3/validation-report.json)


Рабочая ветка: `feat/gurny-2d-puppet-animation`.

## v1.18.2 — карта pivot и аудит скелета

- VERIFIED: опубликована карта 17 слоёв/узлов из skeleton v1.3.0, включая pivots, parent hierarchy и порядок слоёв.
- VERIFIED: добавлен отчёт этапа.
- Важно: координаты взяты из authored skeleton, а не вручную пересверены по пиксельному изображению. Это документирование/аудит, не визуальная калибровка суставов.
- NOT PROVEN: выравнивание суставов на изображении, швы при вращении, runtime-интеграция, likeness 1:1.

Артефакты:
- [Pivot calibration map](v1.18.2/PIVOT-CALIBRATION.md)
- [Validation report](v1.18.2/validation-report.json)

## v1.18.1 — фото-калибровка лица и аудит Library-риг

- VERIFIED (исторический отчёт): calibration guide и тест 3/3 PASS (локальный fixture).
- SVG-кандидат v1.18.0 содержит approximate face bbox/eye anchors v1.18.1; path count 30. Геометрия рисунка не изменена в v1.18.1.
- Clean pose cycle v0.5 — 6 PNG одинакового размера с alpha, GIF 6 кадров.
- Legacy rig v0.3 — SVG XML/unique IDs PASS, 17 групп, inline JS syntax PASS.
- NOT PROVEN: 1:1 сходство и browser acceptance.

## v1.18.0 — фото-калиброванный кандидат лица (не интегрирован)

- VERIFIED (исторический отчёт): найден Library фотоматериал 1000076531.jpg (фронт), 1000075557.jpg (портрет), 1000076563.jpg (профиль); SVG-кандидат с нейтральным ртом, более длинным носом, уменьшенным глазным интервалом и широкой подбородочной бородой.
- Исторические локальные проверки кандидата: Node 3/3 PASS, XML/градиенты/пивот PASS, PNG render PASS.
- NOT PROVEN: likeness 1:1; browser visual acceptance на точном HEAD; интеграция. Production-head и stage не заменены.
- Yandex Disk архив 18 фото не открывался; доступными были отдельные Library фото.

## Текущие художественные ресурсы (из ранее сохранённого журнала; не перепроверены в этой сессии)

- Front head v1.15.0, profiles v1.14.0, elbows/crossfade v1.16.0, presenter pose v1.13.0.
- Full-body SVG: 393 authored paths, 17 движущихся групп.
- Motion cycle v0.5: шесть PNG-поз + GIF.

## Статус ограничений

- main не изменён, PR не создавался/не сливался, APK не собирался.
- 3D/WebGL и исходный видеоклип не используются вместо рисованной 2D-куклы.
- NOT PROVEN: портретное сходство 1:1, ручная визуальная pivot-проверка, суставные швы, browser/device acceptance и runtime integration.
