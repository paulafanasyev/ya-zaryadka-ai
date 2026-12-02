# Последний этап Гурнов 2D

Срез: **02.12.2026**. Рабочая ветка: `feat/gurny-2d-puppet-animation`.

## Текущее состояние

Активная production-сцена остаётся рисованной 2D-куклой: **17-слойный полнофигурный SVG-риг**, 393 базовых векторных контура тела, матричные преобразования вокруг точек суставов; передняя голова — 41 path / 45 SVG-фигур и 10 адресуемых подслоёв, независимые левый и правый профильные SVG — по 30 path. MP4/GIF — только референсы движения, не runtime-персонаж.

Фронтальная голова получила provisional face revision **1.17.0**: уже овал лица, скорректированы горизонтальные масштабы бровей/глаз/носа/усов, рот сделан спокойнее, отдельная белая борода сохранена широкой. Добавлено выражение `speaking` с управляемым открытием векторного рта. Это инженерная корректировка, не доказательство портретного сходства 1:1.

## Последняя итерация — v1.39.0

- [Калибровка лица и CI — v1.39.0](v1.39.0/PHOTO_CALIBRATION_AND_CI_RU.md)
- [Исправление контракта 2D-тестов и CI smoke — v1.38.0](v1.38.0/TEST_CONTRACT_AND_CI_RU.md)
- [Аудит реальных Library-материалов и production-маршрута SVG 2D — v1.37.0](v1.37.0/PRODUCTION_ROUTE_AND_SOURCE_AUDIT_RU.md)
- [Мимика и моргание в обоих профильных ракурсах — v1.35.0](v1.35.0/PROFILE_EXPRESSION_RU.md)
- [Feature-level rig обоих профильных ракурсов — v1.34.0](v1.34.0/PROFILE_FEATURE_RIG_RU.md)
- [Полнофигурная 2D-кукла, rig и карта суставов — v1.24.0](v1.24.0/README_RU.md)
- [Интерактивный preview рига](v1.24.0/preview.html)

## VERIFIED

- GitHub Actions puppet smoke run **#121**: все шаги PASS, включая head anchor, expression runtime, слои лица, независимые профили, 17-слойный риг, три ракурса, continuity/interruption tests и Champion integration. [Run #121](https://github.com/paulafanasyev/ya-zaryadka-ai/actions/runs/46837413801)
- GitHub Actions app integration run **#84**: PASS, включая photo-guided head validation, puppet/Champion integration smoke и complete web release smoke. [Run #84](https://github.com/paulafanasyev/ya-zaryadka-ai/actions/runs/46837413679)
- Отдельная SVG/vector validation: проверка слоёв, pivots, rig/motion/JSON и рендер полнофигурного preview завершились успешно в run #121.
- Источники Library уже найдены и визуально проверены: `1000076531.jpg` (фронт), `1000075557.jpg` (3/4), `1000076563.jpg` (профиль), `Gurnov_2D_character_front.png`, pose sheet, prototype ZIP и warm-up MP4/GIF.
- `speaking` — доступное состояние face-expression API; профильные ракурсы продолжают использовать отдельные SVG-слои и pivots.
- Спокойная idle-поза теперь использует нейтральную мимику; тест требует это поведение.

## NOT PROVEN / BLOCKED

- Сходство лица 1:1 и точные пропорции корпуса/ног не доказаны. Нужны визуальная сравнительная приёмка фронта и обоих профилей, а также калибровка полного роста по референсам.
- Реальная синхронизация `speaking` с отдельным мужским TTS не доказана. Глобальная речь Пико — отдельный контур приложения; не подменять её движением рта Гурнова.
- Desktop/mobile browser runtime и Android runtime не проверены визуально в реальном устройстве.
- SVG preview **создаётся успешно на GitHub runner**, однако GitHub artifact upload возвращает `Failed to CreateArtifact: Artifact storage quota has been hit`. Шаг выгрузки помечен неблокирующим, поэтому тестовый CI остаётся PASS; список артефактов run #121 пуст. **Скачиваемого PNG-артефакта нет.**
- На сохранённой Yandex Disk-ссылке `M5zjAlBoND3PRA` публичная страница подтверждает наличие `IMG_0073.rar`, размер **2,044,170,991 байт (~1.9 ГБ)**. Архив пока не скачан и не распакован. Вторая ссылка `orTQpmbLngXa8A` содержит отдельный ZIP размером **2,374,300 байт (~2.26 МБ)**; его внутреннее содержимое ещё не исследовано.

## Ограничения изменений

`main` не менялся. PR не сливался. APK не собирался.