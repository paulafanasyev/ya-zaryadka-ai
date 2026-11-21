# Гурнов 2D — v1.17.0

**Дата:** 21.11.2026  
**Ветка:** `feat/gurny-2d-puppet-animation`

## Изменения

- Добавлены отдельные позы `neck_left/right`: только шея и голова, без вращения torso.
- Twist стал явными позами `twist_left/right`.
- Марш и боковые наклоны переходят между сторонами напрямую, без лишней нейтральной остановки в середине; neutral остаётся завершением цикла.
- Присед: `squat_half → squat → squat_half → neutral`.
- Наклон вперёд: `trunk_forward → trunk_forward_soft → neutral`.
- Runtime исправлен: остановка активного движения теперь разрешает его Promise; остановка последовательности очищает и разрешает удержание, поэтому смена упражнения не оставляет подвешенных последовательностей.
- Добавлен детерминированный тест `scripts/test-gurnov-2d-motion-continuity.mjs`; npm-команда `test:gurnov2d` запускает и существующий rig test, и новый тест движения.

## Проверки

- **PASS (локальный изолированный fixture):** 9/9 новых motion tests, включая midpoint easing, последовательность до neutral, отмену активного движения и отмену hold timer.
- **PASS (локальный fixture):** `node --check` для runtime/test fixture.
- **VERIFIED:** Vercel preview deployment READY на HEAD `c48e55c`; preview HTML, runtime, stage и test script отдавались с HTTP 200.
- **NOT PROVEN:** GitHub Actions execution на точном HEAD — доступный GitHub connector не показывает branch-push runs; локальный fixture не является checkout приватного репозитория.
- **NOT PROVEN:** браузерная визуальная приёмка v1.17.0 и Android WebView.

## Архив материалов

В Library найдены и проверены: v0.1 prototype ZIP, front PNG, pose sheet, arm-warmup GIF/MP4, clean pose cycle v0.5, rig prototype v0.3, контактные листы слоёв/движений и два дополнительных фото. Файлы извлечены и визуально просмотрены. Видео и GIF использованы только для анализа движений, не для runtime-аватара.


**NOT PROVEN:** оригинальный архив PHOTO-2026-11-04 с 18 фотографиями по Yandex Disk `https://disk.yandex.ru/d/orTQpmbLngXa8A` не открывается в текущем окружении. Поэтому лицо v1.15.0 и пропорции не изменялись; точное сходство 1:1 не подтверждено.


## Ограничения

main не изменён; PR не создан/не слит; APK не собран. Не использованы 3D/WebGL или исходный видеоклип как замена рисованной 2D-кукле.
