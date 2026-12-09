# Гурнов 2D — актуальное состояние

Обновлено: **09.12.2026**.

Рабочая ветка: `feat/gurny-svg-rig-library-copy`  
Последний commit, меняющий исходники рига: `138eb26b9ba7d88d417966bf101a8e5a22610284`  
Основной редактируемый риг: `assets/gurnov-2d/gurnov_2d_rig.svg`  
Стенд: `web-app/gurnov-editable-rig-preview.html`  
Валидатор: `scripts/gurnov-2d/validate-svg-rig.py`

## Текущее состояние

- Библиотека содержит 11 сцен: `idle`, `greeting`, `encouragement`, `pointing`, `warm-up`, `arm-stretch`, `side-stretch`, `victory`, `goodbye`, `squat`, `speaking`.
- Для `squat` добавлен отдельный вариант суставной геометрии: `legL/legR`, `thighL/thighR`, `shinL/shinR`, отдельные стопы. Исходный силуэт сохранён как `baseLegs` и используется во всех остальных сценах.
- `speaking` — только демонстрация четырёх кадров рта по 145 мс. Метаданные явно помечают аудиосинхронизацию как `NOT PROVEN`; реальной записи и cue-разметки в ветке нет.
- Стенд расположен в отдельной странице Preview. Production-кукла из 17 слоёв не заменена и не изменена.

## VERIFIED

- Commit `138eb26b9ba7d88d417966bf101a8e5a22610284` сохранён в рабочей ветке.
- CI #160 — SUCCESS: [полный прогон](https://github.com/paulafanasyev/ya-zaryadka-ai/actions/runs/48302738171). Пройдены `vector-puppet-smoke`, SVG/JSON/scene validator и оба PNG-рендера.
- Vercel Preview: [открыть стенд](https://ya-zaryadka-564ia6mne-xongphavietnam-8810.vercel.app/web-app/gurnov-editable-rig-preview.html). Deployment `dpl_Ae6o7yWd4jUfHa8kkdQC6iur2oQ3`, READY, commit совпадает с HEAD.
- В браузере проверены `victory`, `goodbye`, `squat`: переключение сцены, видимость кистей/рта, CSS-анимации; у `squat` проверены отдельные pivots бёдер и голеней.
- XML/SVG валиден, 115 уникальных ID, обязательные группы верхнего рига сохранены; дополнительная структура полуприседа присутствует.
- Сохранены пропорции viewBox `0 0 420 760` и левосторонняя компоновка Preview.

## NOT PROVEN / BLOCKED

- Сходство нового упрощённого рига с каноническим рисунком и 18 фото **не подтверждено повторным визуальным сравнением в этом прогоне**. Исторический аудит v1.25 сообщает, что 18 JPG ранее просматривались; текущая попытка извлечь ZIP с сохранённой ссылки не вернула сами фото.
- `IMG_0073.rar` (около 2,04 ГБ) не распакован; использовать его только как источник движения/формы, если получится получить содержимое.
- В Git-дереве этой ветки нет исходных MP4/WAV/MP3. Поэтому реальный lipsync, мужской голос Гурнова и завершённые видеосцены не доказаны.
- Нет Android/device visual acceptance.
- Новый редактируемый риг не подключён к production-проигрывателю: пока он доступен через отдельный Vercel Preview.
- PNG рендерится в CI, но пользовательский скачиваемый PNG-артефакт не подтверждён; ранее GitHub Actions сообщал об исчерпании artifact quota.

## Релизный стоп-фактор

Сверка ветки с `main`: статус `diverged` (ветка существенно опережает и отстаёт от `main`; точные числа необходимо обновить непосредственно перед PR). Открытого PR именно для `feat/gurny-svg-rig-library-copy` нет. Открывать PR с таким разрывом нельзя без отдельной проверки ancestry и выделения только avatar-коммитов. `main` не менялся, PR не сливался, production не развёртывался.

## Следующий этап

1. Получить фактический доступ к 18 JPG и сверить лицо/пропорции текущего рига с референсом; не менять лицо до такой сверки.
2. Проверить швы и траектории сегментов `squat` на визуальном рендере, затем при необходимости скорректировать pivots.
3. Подключить исходную аудиозапись и построить cue timeline для настоящего `speaking`; до этого оставить пометку `NOT PROVEN`.
4. После likeness sign-off выполнить безопасную интеграцию редакционного рига с production-stage и отделить изменения этой ветки от разошедшейся истории перед PR.
5. Проверить release bundle и Preview/production smoke; не менять `main`, не сливать PR и не собирать APK до отдельного разрешённого этапа.

---

# Исторический срез Гурнов 2D (02.12.2026)

Срез: **02.12.2026**. Рабочая ветка: `feat/gurny-2d-puppet-animation`.

## Текущее состояние

Активная production-сцена — рисованная **2D SVG-кукла**, не 3D и не видеоклип: полнофигурный 17-слойный риг, 393 базовых векторных контура; голова имеет фронт и два независимых профильных SVG. Фронтальная голова — revision **1.18.0**, 41 path / 45 фигур / 10 адресуемых слоёв.

В версии 1.18 уточнены боковая прядь, более вертикальный и узкий нос, округлённый goatee, закреплённый на pivot `(386,187)`. Процедурная анимация рта реализована отдельным `startSpeaking/stopSpeaking` циклом и не зависит от исходного видео.

## Последняя итерация — v1.41.0

- [Фото-калибровка носа, волос и бороды — v1.41.0](v1.41.0/NOSE_GOATEE_PHOTO_REFINEMENT_RU.md)
- [Процедурный цикл речи и chin pivot — v1.40.0](v1.40.0/PROCEDURAL_MOUTH_LOOP_AND_CHIN_PIVOT_RU.md)
- [Калибровка лица и CI-исправления — v1.39.0](v1.39.0/PHOTO_CALIBRATION_AND_CI_RU.md)
- [Исправление контракта 2D-тестов — v1.38.0](v1.38.0/TEST_CONTRACT_AND_CI_RU.md)
- [Аудит production-маршрута SVG 2D — v1.37.0](v1.37.0/PRODUCTION_ROUTE_AND_SOURCE_AUDIT_RU.md)
- [Профильная мимика — v1.35.0](v1.35.0/PROFILE_EXPRESSION_RU.md)
- [Feature-level rig профилей — v1.34.0](v1.34.0/PROFILE_FEATURE_RIG_RU.md)
- [Полнофигурный 2D-риг и карта суставов — v1.24.0](v1.24.0/README_RU.md)
- [Интерактивный preview рига](v1.24.0/preview.html)

## VERIFIED

- Puppet smoke **#147**: 14/14 PASS; vector validation — 11/11 PASS. [Run #147](https://github.com/paulafanasyev/ya-zaryadka-ai/actions/runs/46841426317)
- App integration **#105**: 9/9 PASS. [Run #105](https://github.com/paulafanasyev/ya-zaryadka-ai/actions/runs/46841426406)
- Legacy validation **#80** — SUCCESS. [Run #80](https://github.com/paulafanasyev/ya-zaryadka-ai/actions/runs/46840994683)
- Дополнительно осмотрен rig prototype v0.3 из Library; активная production-кукла не заменена упрощённым старым рисунком.
- MP4/GIF используются только как референсы движений. Production animation остаётся рисованной векторной куклой.

## NOT PROVEN / BLOCKED

- Сходство лица 1:1 и окончательные пропорции полного роста ещё не доказаны.
- Android/device visual validation и суставы без швов ещё не приняты.
- `startSpeaking/stopSpeaking` реализованы и тестируются, но lipsync с мужским голосом Гурнова не подключён.
- Рендер PNG проходит на GitHub runner, однако upload Actions artifacts блокируется квотой GitHub. Шаг неблокирующий, доступного PNG-артефакта для run #147 нет.
- `IMG_0073.rar` (2,044,170,991 байт) и ZIP от 05.11.2026 (2,374,300 байт) найдены на сохранённых ссылках, но не распакованы.

## Контроль изменений

`main` не менялся. PR не сливался. APK не собирался.