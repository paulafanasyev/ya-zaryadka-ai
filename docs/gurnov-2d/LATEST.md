# Гурнов 2D — актуальное состояние

Обновлено: **13.12.2026, v1.40.0**.

Рабочая ветка: `feat/gurny-svg-rig-library-copy`  
Последний изолированный переключатель: `assets/gurnov-2d/gurnov-head-view-switch-review-v1.40.svg`  
Основной редактируемый риг: `assets/gurnov-2d/gurnov_2d_rig.svg`  
Проверенный коммит v1.40: `7697d3fd70d5a8fb4bcece00306469afbc8393e4`.

## Фото-калибровка v1.29–v1.40

- ZIP с 18 оригинальными фотографиями повторно открыт; просмотрены фронт №13, левый профиль №4 и правый профиль №12.
- v1.29–v1.33: волосы, профильные носы/goatee, спокойный фронтальный взгляд.
- v1.34–v1.35: фронтальная стыковка головы, шеи и воротника; перекрытие 10 units, зазор 7 units.
- v1.36–v1.37: независимые профили и 2D view-switch front/left/right с общим chin anchor `(210,183)`.
- v1.38: профильные глаза и брови смягчены.
- v1.39: сужены профильные щёки, уточнена нижняя челюсть, уменьшены уши.
- v1.40: уменьшен выступ носа в обоих профилях; исправлена подпись версии на трёхракурсном листе.

## VERIFIED

- GitHub Actions [run 49056539108](https://github.com/paulafanasyev/ya-zaryadka-ai/actions/runs/49056539108) — **SUCCESS**, оба задания.
- Chromium проверил front/left/right switching и reduced-motion.
- Все три состояния v1.40 отрендерены и просмотрены в 840×570:
  - front SHA-256 `e47aeecb6f4d58bee34acb1d4a3e0064055e8233be78c1d8316f0d22314d1f68`;
  - left SHA-256 `48f8efa8aba86561a06a3fa547b33ade99b859963a86c062b2661c36cc646231`;
  - right SHA-256 `357434c739636e226cde415a0a4bf79629f2856bcdf0b699516a6bbf11492595`.
- Структурные проверки: 62 уникальных ID, независимые фото-источники, общий anchor `(210,183)`, fixed neck/collar — PASS.

## NOT PROVEN / RELEASE GATE

- Сходство 1:1 и пользовательская приёмка — **NOT PROVEN**; левый профиль носа требует дальнейшей художественной доводки.
- Боковая форма корпуса/плеча, непрерывность поворота шеи, Android/device и lip-sync — NOT PROVEN.
- Все v1.29–v1.40 остаются review-кандидатами; основной animated rig не заменён.
- `main` не менялся, PR не сливался, APK не собирался.

## Следующий этап

Уточнить сопряжение уса, рта и goatee в двух профилях; затем повторно проверить крупный рендер трёх видов. Не интегрировать неподтверждённую голову в основной rig.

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