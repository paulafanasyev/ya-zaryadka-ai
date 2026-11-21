# Гурнов 2D — версия v1.16.0

## Что сделано

### 1. Соединение локтей
- В активный SVG-stage динамически добавлены два локтевых соединительных контура: elbow-left и elbow-right.
- Контуры принадлежат группам предплечий и наследуют трансформацию плеча/предплечья.
- Используется локальный векторный path с fill-rule nonzero. Исходный сжатый body SVG не менялся: в нём остаётся 393 авторских path; runtime-сборка с двумя колпачками и новой головой содержит 395 path.
- Это устраняет часть просветов в локтевых соединениях при разведении и подъёме рук. Полная художественная приёмка всех швов корпуса и всех суставов ещё не выполнена.

### 2. Безопасная амплитуда рук
- arms_out: ±50° вместо ±75°.
- arms_up: ±110° вместо ±145°; компенсация предплечий +20° / −20° сохранена.
- В Chromium проверены трансформированные bbox обеих кистей в arms_up: все границы остаются внутри authored SVG viewBox 762×1000.

### 3. Три переключаемых 2D-вида головы
- Front: 41 path, эталонный фронтальный портрет №15.
- Left profile: 30 path, независимый вектор по фото №6.
- Right profile: 30 path, независимый вектор по фото №14; зеркальная копия не используется.
- Stage загружает все три локальных SVG и проверяет source attribution, pivot 381,194, path count и отсутствие image/video/foreignObject/remote links.
- Добавлен плавный crossfade с requestAnimationFrame, корректным завершением и прерыванием уже начатого перехода. Для каждого вида хранятся отдельные неизменяемые SVG-шаблоны, так что возврат к уже показанному виду не теряет контуры.
- Публичный API: YZChampionAvatar.setHeadView(target, view, duration).
- В экран Champion session добавлены компактные кнопки Ф / Л / П. В QA-preview есть более подробные кнопки Анфас / Влево / Вправо.
- Переключается только голова. Корпус при этом остаётся фронтальным; автоматического поворота всего тела не заявляется.

### 4. Офлайн-кэш
- Service Worker cache повышен до yz-v26.
- В precache включены оба профильных SVG, чтобы переключение работало после первого офлайн-кэширования.

## Проверки и доказательства

- PASS — Node regression: 10/10 тестов.
- PASS — app smoke: scripts/gurnov-2d-app-smoke.mjs; проверены 17 rig layers, 393 authored body paths, 2 динамических elbow caps, источники головы 41/30/30, app UI controls, safe arm angles и PWA cache.
- PASS — syntax: node --check для gurny-2d-puppet.js, gurny-2d-stage.js и app.js; ES module preview прошёл syntax check.
- PASS — browser stage integration: stage загрузил body SVG + три локальных head SVG; Gurnov2D.attach вернул 17 layers; runtime path count 395; оба локтевых cap присутствуют.
- PASS — three views: front 41 path, left_profile 30, right_profile 30; возврат в front снова 41 path; в head-group после перехода остаётся ровно один view layer.
- PASS — interrupted transition: переход front→left был прерван более поздним запросом right; предыдущий Promise завершился как cancelled, новый завершился успешно; right оставил 30 path и один слой; обратный переход в front вернул 41 path.
- PASS — arm bounds: arms_out ±50° и arms_up ±110°; обе кисти остались в пределах SVG viewBox.
- PASS — visual browser review: полный персонаж в neutral, arms_out, arms_up, march_left, squat и bend_left; отдельно просмотрены три вида головы.
- PASS — Vercel status check для финального HEAD ветки: SUCCESS. Это статус сборки/preview deployment, не физическое тестирование устройства.
- NOT PROVEN — GitHub Actions run #44864612821 завершился failure; job integration-smoke возвращает пустой список шагов, logs_url отсутствует, запрос логов отвечает 404. Выполнение тестовой команды в hosted runner не подтверждено.

## Что ещё не доказано

- NOT PROVEN: портретное сходство 1:1 и окончательная художественная приёмка лица и тела.
- NOT PROVEN: полное отсутствие швов во всех плечевых, тазобедренных, коленных, голеностопных и прочих суставах; в v1.16 исправлены только локтевые стыки.
- NOT PROVEN: реальный физический Android WebView/device runtime.
- NOT PROVEN: production deploy и конечный мобильный UX на реальном устройстве. Browser integration выполнен изолированно на текущих репозиторных ресурсах; PWA offline shell проверен статически и app-smoke.
- NOT PROVEN: автоматическое согласование поворотов головы с поворотом корпуса. Три вида переключаются явными кнопками/API; тело остаётся фронтальным.

Рабочая ветка: feat/gurny-2d-puppet-animation. main не менялся. PR не создан и не слит. APK не собирался. 3D/WebGL и исходное видео не используются как замена рисованной кукле.