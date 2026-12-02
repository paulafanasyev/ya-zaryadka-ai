# Gurnov 2D v1.40.0 — цикл речи и крепление бороды

Дата: 2026-12-02  
Рабочая ветка: `feat/gurny-2d-puppet-animation`

## Кодовые изменения

- В `gurnov-2d-face-expression.js` реализован отдельный `startSpeaking()` loop из шести фаз открытия/закрытия векторного рта. Используется `requestAnimationFrame` и сглаживание smoothstep; цикл не является воспроизведением исходного видео.
- `stopSpeaking(duration)` прекращает цикл и плавно возвращает рот к предыдущей мимике. Смена выражения, `stop()` и `dispose()` освобождают цикл.
- Интерполяция мимики теперь обновляет только переданные атрибуты. Поэтому независимое моргание не перезаписывает форму рта во время speech-loop.
- `gurny-2d-stage.js` экспортирует `startSpeaking/stopSpeaking` на stage API и `window.YZChampionAvatar`.
- Спокойная idle-поза использует нейтральную мимику; регрессионный тест проверяет это требование.
- В SVG головы v1.17.0 борода масштабируется вокруг анатомической точки крепления `(386,187)`, а не вокруг начала координат. Это устраняет видимый разрыв между бородой и подбородком.
- Тесты проверяют ритм рта, независимость от blink, восстановление предыдущего выражения, корректное завершение и подключение публичного API.

## Источники повторно проверены

- В Library найдены и использованы как исходные визуальные/двигательные референсы: `Gurnov_2D_prototype_v0.1.zip`, фронтальный PNG, pose sheet, turnaround, `Gurnov_2D_arm_warmup_demo.mp4` и GIF.
- Распакован и осмотрен `Gurnov_2D_rig_prototype_v0.3.zip`: его SVG содержит 32 path и упрощённый контурный рисунок. Это более ранний модульный эскиз; в активную production-куклу он не подменялся, потому что текущий production-риг содержит 393 path и более детализированные слои лица.
- Сверены три фото-референса: фронт, 3/4 и профиль. Архив `IMG_0073.rar` по сохранённой ссылке найден на Яндекс.Диске (2,044,170,991 байт), но не скачан/распакован. Отдельный ZIP от 05.11.2026 (2,374,300 байт) также обнаружен; его содержимое ещё не извлечено.

## VERIFIED

- Puppet smoke **#136**: `vector-puppet-smoke` — 14/14 шагов PASS; `v1-24-vector-validation` — 11/11 PASS. [GitHub Actions #136](https://github.com/paulafanasyev/ya-zaryadka-ai/actions/runs/46839925710)
- App integration **#96**: 9/9 шагов PASS. [GitHub Actions #96](https://github.com/paulafanasyev/ya-zaryadka-ai/actions/runs/46839925629)
- Legacy validation **#77**: `app-integration-smoke` 12/12, `python-pipeline` 9/9, `puppet-runtime` 8/8 PASS. [GitHub Actions #77](https://github.com/paulafanasyev/ya-zaryadka-ai/actions/runs/46839917280)
- Визуально проверен актуальный фронтальный SVG после фикса pivot бороды. Локальный проверочный PNG: `gurnov_head_v1_17_chin_pivot_fix.png`.
- Полнофигурный runtime остаётся рисованной векторной куклой: 17 слоёв/суставов, 393 контура; упражнения выполняются через отдельные pose/choreography-переходы.

## Ограничения и NOT PROVEN

- Портретное сходство 1:1 и точная геометрия полного роста ещё не приняты визуально; текущая голова — provisional photo-guided revision 1.17.0.
- `startSpeaking/stopSpeaking` реализованы, но не синхронизированы с мужским TTS Гурнова. Глобальную речь Пико нельзя считать lip-sync персонажа.
- Визуальная проверка Android/device и полного набора деформаций локтей/коленей ещё не выполнена.
- GitHub Actions успешно рендерит PNG preview, но `upload-artifact` продолжает получать `Artifact storage quota has been hit`; шаги upload сделаны неблокирующими. Доступного Actions PNG-артефакта нет. Локальный preview, приложенный к текущей работе, не зависит от Actions artifact storage.

## Ограничения публикации

`main` не изменялся. PR не сливался. APK не собирался.