## v1.18.1 — фото-калибровка лица и аудит Library-риг

- VERIFIED: calibration guide и тест 3/3 PASS (локальный fixture).
- VERIFIED: clean pose cycle v0.5 — 6 PNG одинакового размера с alpha, GIF 6 кадров.
- VERIFIED: legacy rig v0.3 — SVG XML/unique IDs PASS, 17 групп, inline JS syntax PASS.
- NOT PROVEN: legacy rig v0.3 имеет 0 явных pivots; не готов к интеграции без pivot-калибровки. 1:1 сходство и browser acceptance — NOT PROVEN.

## v1.18.1 — фото-калибровка лица (guide-only)

- VERIFIED: доступные Library фото 1000076531 (фронт), 1000075557 (портрет), 1000076563 (профиль) повторно сверены; создан нормализованный face bbox и приблизительная пара eye anchors с OpenCV Haar.
- VERIFIED: структура calibration JSON проверена локальным Node test fixture, 3/3 PASS.
- NOT PROVEN: точные ручные landmarks, сходство 1:1, художественная правка SVG, браузерная приёмка и runtime интеграция. Этот этап не заменяет v1.18.0 SVG-кандидат.

# Гурнов 2D — текущая версия

Рабочая ветка: `feat/gurny-2d-puppet-animation`.

## v1.18.0 — фото-калиброванный кандидат лица (не интегрирован)

- VERIFIED: найден и повторно использован Library-фотоматериал 1000076531.jpg (фронт), 1000075557.jpg (портрет), 1000076563.jpg (профиль); создан SVG-кандидат с нейтральным ртом, длиннее носом, уменьшенной шириной глазного интервала и более широкой подбородочной бородой.
- VERIFIED: локальные проверки кандидата — Node 3/3 PASS, XML/градиенты/пивот PASS, PNG render PASS. [SVG-кандидат](../../web-app/assets/champions/gurnov-puppet-head-v1.18.0-candidate.svg); [preview](../../web-app/gurnov-2d-face-candidate-preview.html).
- NOT PROVEN: сходство 1:1; браузерная приёмка на точном HEAD; интеграция. Production-голова v1.15.0 и stage не заменены.
- NOT PROVEN: оригинальный архив 18 фото на Yandex Disk не открывается; в Library доступны только отдельные фото.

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
- NOT PROVEN: канонический архив фотографий по ссылке [Yandex Disk](https://disk.yandex.ru/d/orTQpmbLngXa8A) недоступен для открытия в текущем окружении. Текущая production-голова v1.15.0 не пересверена 1:1 с архивными PHOTO №15/6/14. Кандидат v1.18.0 создан по доступным Library-фото, но пока не интегрирован и требует художественной приёмки.

## Оставшиеся проверки

- NOT PROVEN: кандидат v1.18.0 — художественное сходство с оригиналом 1:1; не интегрирован в runtime.
- NOT PROVEN: точное сходство лица и пропорций 1:1, визуальная приёмка всех швов суставов, browser preview на актуальном branch HEAD, Android WebView/устройство.
- main не изменён, PR не создан/не слит, APK не собирался. 3D/WebGL и исходный видеоклип не используются вместо 2D-куклы.
