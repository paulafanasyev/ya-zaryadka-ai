# Гурнов 2D — текущая версия

Рабочая ветка: `feat/gurny-2d-puppet-animation`.

## v1.17.0 — плавность движений и надёжная отмена

- **VERIFIED:** Vercel preview for branch HEAD is READY; preview page and runtime/stage/test files return HTTP 200. Preview path is `/web-app/gurnov-2d-preview.html`. **NOT PROVEN:** visual screenshot/browser interaction and GitHub Actions run listing are unavailable.
- Шея: отдельные `neck_left/right`, корпус не вращается.
- Марш и боковые наклоны переходят слева направо без лишнего сброса в нейтраль между сторонами.
- Присед: `squat_half → squat → squat_half → neutral`.
- Наклон вперёд: глубокая и мягкая фазы, затем neutral.
- Twist: именованные `twist_left/right`.
- Runtime: отменённые pose/sequence promises и таймеры удержания теперь завершаются корректно.
- Команда: `npm run test:gurnov2d`.

## Текущие художественные ресурсы

- Фронтальная голова: **v1.15.0**, 41 векторный path.
- Профили головы: **v1.14.0**, 30 path каждый; геометрия слева и справа независимая.
- Подвижные локтевые мостики и crossfade ракурсов: **v1.16.0**.
- Спокойная поза ведущего: **v1.13.0**.
- Полнофигурный SVG: 393 authored path, 17 подвижных групп.

## Источники в Library

- VERIFIED: `Gurnov_2D_prototype_v0.1.zip`, front PNG, pose sheet, arm warmup GIF/MP4.
- VERIFIED: `Gurnov_2D_clean_pose_cycle_v0.5.zip` — шесть PNG-поз и GIF.
- VERIFIED: `Gurnov_2D_rig_prototype_v0.3.zip` — модульный SVG и preview.
- VERIFIED: контактные листы движения/слоёв и фото `1000076531.jpg` (фронт), `1000076563.jpg` (профиль) просмотрены.
- NOT PROVEN: канонический архив фотографий по ссылке [Yandex Disk](https://disk.yandex.ru/d/orTQpmbLngXa8A) недоступен для открытия в текущем окружении. Текущие векторные лицо/профили не пересверены 1:1 с архивными PHOTO №15/6/14; художественная правка лица не выполнялась.

## Оставшиеся проверки

- NOT PROVEN: точное сходство лица и пропорций 1:1, визуальная приёмка всех швов суставов, browser preview на актуальном branch HEAD, Android WebView/устройство.
- main не изменён, PR не создан/не слит, APK не собирался. 3D/WebGL и исходный видеоклип не используются вместо 2D-куклы.
