# Гурнов 2D — текущая версия

Рабочая ветка: feat/gurny-2d-puppet-animation.

- Фронтальная голова: **v1.15.0**, 41 векторный контур.
- Независимые профильные SVG: **v1.14.0**, по 30 контуров на сторону.
- Подвижные локтевые соединения и управление ракурсами головы: **v1.16.0**.
- Поведение и спокойная поза ведущего: v1.13.0.
- Полнофигурное тело: 393 исходных векторных path, 17 подвижных групп.

## v1.16.0 — суставы и три вида головы

### Локтевые соединения
- В активный stage динамически вставляются два path-колпачка для локтевых суставов (arm_left_forearm, arm_right_forearm).
- Базовый сжатый SVG не менялся: 393 authored path. Runtime после head overlay и двух cap paths — 395 path.
- Это точечная коррекция локтей; не означает, что все суставные швы окончательно приняты.

### Амплитуда рук
- arms_out: ±50° (ранее ±75°).
- arms_up: ±110° (ранее ±145°), компенсация предплечий +20°/−20°.
- В Chromium обе кисти остаются внутри viewBox 762×1000.

### Переключение головы
- Анфас: 41 path по фото №15.
- Левый профиль: 30 path по фото №6, самостоятельный рисунок.
- Правый профиль: 30 path по фото №14, самостоятельный рисунок без mirror transform.
- В stage внедрён crossfade на requestAnimationFrame; каждый ракурс хранится в независимом шаблоне, чтобы повторный возврат не терял paths.
- API: YZChampionAvatar.setHeadView(target, view, duration).
- В приложении Champion session присутствуют кнопки Ф / Л / П; в QA-preview — Анфас / Влево / Вправо.
- Поворачивается только голова; корпус остаётся фронтальным.
- Service Worker cache: yz-v26; оба profile SVG включены в offline SHELL.

## Проверки v1.16.0

- **VERIFIED:** Node regression — 10/10 PASS.
- **VERIFIED:** gurnov-2d-app-smoke.mjs — PASS; проверены 17 rig layers, 393 body paths, два динамических elbow cap, источники головы 41/30/30, кнопки приложения, углы рук и офлайн-ресурсы.
- **VERIFIED:** node --check — runtime, stage и app.js; preview ES module syntax — PASS.
- **VERIFIED:** Chromium stage: 17 групп подключены, 395 runtime path, два elbow cap, pivot 381,194.
- **VERIFIED:** переключение front → left_profile → right_profile → front; path count 41/30/30/41; после переключения только один head-view layer.
- **VERIFIED:** прерываемый переход: front→left отменяется при более позднем выборе right; правый профиль завершается, возвращается один слой и 30 path; фронтальный возврат восстанавливает 41 path.
- **VERIFIED:** arms_out ±50°, arms_up ±110°; кисти остаются в viewBox.
- **VERIFIED:** браузерный визуальный просмотр neutral, arms_out, arms_up, march_left, squat и bend_left.
- **VERIFIED:** Vercel status check — SUCCESS на финальном HEAD fad14552; это не заменяет Android WebView/device visual test.
- **NOT PROVEN:** GitHub Actions run #44864612821 завершился failure; job integration-smoke возвращает пустой список шагов, logs_url отсутствует, запрос логов отвечает 404. Запуск тестовой команды на hosted runner не подтверждён.

## Ограничения

- **NOT PROVEN:** сходство с Гурновым 1:1 и итоговая художественная приёмка.
- **NOT PROVEN:** отсутствие швов всех суставов; в v1.16 добавлены только локтевые мостики.
- **NOT PROVEN:** Android WebView/физическое устройство и production deployment.
- **NOT IMPLEMENTED:** автоматическое согласование поворота головы с поворотом корпуса. Пока ракурс меняется явными кнопками/API, корпус остаётся фронтальным.
- **NOT PROVEN:** hosted GitHub Actions execution, если job снова завершается без runner steps/logs.

Подробные материалы: v1.16.0/README_RU.md и v1.16.0/validation-report.json.

## Ограничения выпуска

Ветка расходится с main: ahead 339 / behind 24 коммита; автоматическую синхронизацию не выполняли. main не менялся, PR не создан/не слит, APK не собирался. 3D/WebGL и исходное видео не используются как замена 2D-кукле.