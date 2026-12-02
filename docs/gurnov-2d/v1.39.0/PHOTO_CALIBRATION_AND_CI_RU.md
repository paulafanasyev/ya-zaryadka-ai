# Gurnov 2D v1.39.0 — калибровка лица и CI

Дата: 2026-12-02
Ветка: `feat/gurny-2d-puppet-animation`

## Изменения

- Исправлена синтаксическая ошибка в `test-gurnov-2d-puppet.mjs`: проверки трёх ракурсов возвращены внутрь тестового блока.
- Исправлен контракт марша: `march_left → march_right → neutral` содержит один завершающий возврат в нейтральную позу.
- Загрузка PNG preview сделана неблокирующей при квоте GitHub Actions; сам этап рендера SVG остаётся обязательным.
- Фронтальная голова получила provisional face revision `1.17.0`: овал уже, нос и усы менее растянуты, рот спокойнее, отдельная белая борода сохранена широкой. Количество контуров и адресуемые слои сохранены.
- Добавлено выражение `speaking` с контролируемым открытием векторного слоя рта.
- Обновлён stage revision и PWA cache key (`yz-v33`).

## Проверки

Последний прогон `Gurnov 2D puppet smoke` завершился SUCCESS: face anchor, expression runtime, facial layers, independent left/right profiles, head candidate, 17-layer rig, three head views, motion continuity и Champion integration.

Последний `Gurnov 2D app integration` завершился SUCCESS: photo-guided head test, puppet/Champion integration smoke и complete web release smoke.

Последний `v1-24-vector-validation` завершился SUCCESS: SVG/pivots/controls, rig/motion/JSON, рендер full-body preview и загрузка PNG artifact.

## Источники и ограничения

Использованы ранее сохранённые Library-фото `1000076531.jpg` (фронт), `1000075557.jpg` (3/4) и `1000076563.jpg` (профиль). `Gurnov_2D_character_front.png`, pose sheet, архив pose cycle и `Gurnov_2D_arm_warmup_demo.mp4` сохранены как референсы пропорций и движения; исходные видео не включены в runtime.

Сходство 1:1 не объявляется доказанным: CI проверяет структуру и код, а не человеческую визуальную оценку. Нужны визуальные снимки головы во фронтальном и обоих профильных ракурсах, полнофигурное сравнение и браузерная/Android проверка деформации суставов. Мимическое выражение `speaking` реализовано как управляемое API-состояние; реальная синхронизация его с мужским TTS ещё не доказана.

`main` не изменялся. PR не сливался. APK не собирался.
