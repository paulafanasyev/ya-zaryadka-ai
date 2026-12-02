# Последний этап Гурнов 2D

Срез: **02.12.2026**. Рабочая ветка: `feat/gurny-2d-puppet-animation`.

## Текущее состояние

Активная production-сцена — рисованная **2D SVG-кукла**, не 3D и не видеоклип: полнофигурный 17-слойный риг, 393 базовых векторных контура, отдельные поворотные узлы суставов; фронтальная голова — 41 path / 45 фигур / 10 адресуемых слоёв, независимые профили — по 30 path каждый.

Фронтальное лицо имеет provisional revision **1.17.0**: уточнены ширина овала, глаза/нос/усы, спокойная линия рта, отдельная белая борода закреплена на pivot подбородка `(386,187)`. Добавлен отдельный кодовый цикл речи ртом.

## Последняя итерация — v1.40.0

- [Цикл речи, chin pivot и проверка источников — v1.40.0](v1.40.0/PROCEDURAL_MOUTH_LOOP_AND_CHIN_PIVOT_RU.md)
- [Калибровка лица и исходные CI-исправления — v1.39.0](v1.39.0/PHOTO_CALIBRATION_AND_CI_RU.md)
- [Исправление контракта 2D-тестов и CI smoke — v1.38.0](v1.38.0/TEST_CONTRACT_AND_CI_RU.md)
- [Аудит production-маршрута SVG 2D — v1.37.0](v1.37.0/PRODUCTION_ROUTE_AND_SOURCE_AUDIT_RU.md)
- [Профильная мимика и моргание — v1.35.0](v1.35.0/PROFILE_EXPRESSION_RU.md)
- [Feature-level rig профилей — v1.34.0](v1.34.0/PROFILE_FEATURE_RIG_RU.md)
- [Полнофигурный 2D-риг и карта суставов — v1.24.0](v1.24.0/README_RU.md)
- [Интерактивный preview рига](v1.24.0/preview.html)

## VERIFIED

- Puppet smoke **#136**: vector-puppet-smoke 14/14 и v1-24-vector-validation 11/11 PASS. [Run #136](https://github.com/paulafanasyev/ya-zaryadka-ai/actions/runs/46839925710)
- App integration **#96**: 9/9 PASS. [Run #96](https://github.com/paulafanasyev/ya-zaryadka-ai/actions/runs/46839925629)
- Legacy validation **#77**: app integration 12/12, Python pipeline 9/9, puppet runtime 8/8 PASS. [Run #77](https://github.com/paulafanasyev/ya-zaryadka-ai/actions/runs/46839917280)
- Проверен актуальный SVG головы после chin-pivot fix. Проверочный PNG локально получен в текущей рабочей сессии.
- Исходные фотографии, pose sheet, turnaround, prototype v0.1, animation MP4/GIF и rig prototype v0.3 найдены в Library. Исходные видео используются только как reference; production runtime остаётся SVG rig.

## NOT PROVEN / BLOCKED

- Сходство лица 1:1 и точные пропорции полного роста пока не доказаны; требуется отдельная визуальная калибровка корпуса, ног, рук и головы на полном росте.
- Speech loop реализован и покрыт тестами, но реальный lipsync с мужским TTS ещё не подключён.
- Визуальная приёмка на реальном Android-устройстве и проверка суставов без швов не выполнены.
- Render PNG на GitHub runner проходит, но загрузка Actions artifact блокируется квотой GitHub (`Artifact storage quota has been hit`). Upload шаги неблокирующие; доступного Actions PNG нет.
- `IMG_0073.rar` найден в сохранённой папке Яндекс.Диска (2,044,170,991 байт), но не скачан/распакован; малый ZIP от 05.11.2026 (2,374,300 байт) также найден, содержимое ещё не извлечено.

## Контроль изменений

`main` не менялся. PR не сливался. APK не собирался.