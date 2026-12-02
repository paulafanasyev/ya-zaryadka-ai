# Последний этап Гурнов 2D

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