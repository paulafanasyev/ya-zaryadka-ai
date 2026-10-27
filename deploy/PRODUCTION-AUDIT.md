# Аудит Я-Зарядка AI для REG.RU — 27 октября 2026

## Подтверждено по исходникам

- Репозиторий: `paulafanasyev/ya-zaryadka-ai`. В main есть сайт, PWA/web-app, API `api/pico/chat.js`, потоковый прокси `api/champion-video.js` и правила детского режима `api/_pico/scope.js`.
- API чата хранит ключ внешней ИИ-модели на сервере (`AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL`), удаляет e-mail и телефон из сообщений, ограничивает длину текста/истории и частоту запросов. Переписка не сохраняется на сервере.
- Видеопрокси использует allowlist MP4, поддерживает Range/If-Range и передаёт контент потоком.
- Android APK в этой работе не собирался. Исходного `download/Ya-Zaryadka-AI.apk` в main нет.

## Изменения в ветке аудита

- Добавлен Node.js/Express сервер для Ubuntu 24.04; подключены существующие API чата и потокового видео.
- Добавлены systemd unit, установщик, шаблон `.env.example`, примеры Nginx для HTTPS reverse proxy и ограничение частоты чата.
- Подготовлен полный архив сайта и backend с 50 публичными файлами, встроенной моделью MediaPipe и WASM runtime.
- В главном сайте canonical/OG URL переведены на домен `https://xn----8sbapnu4bzhe.xn--p1ai/`; отсутствующий APK не рекламируется как локальная загрузка — кнопки ведут в RuStore.
- Выровнены переносы, межстрочный интервал и ширина текстовых блоков на desktop/mobile в `assets/site/site.css` и `web-app/style.css`; CSS сайта использует cache key `v=7`, PWA — `yz-v22`.

## Результаты проверок — sandbox, 27 октября 2026

- **PASS — dependency audit:** `npm audit --omit=dev --audit-level=high` вернул 0 уязвимостей как для backend, так и для production-зависимостей веб-приложения.
- **PASS — HTTP smoke:** главная страница, health endpoint, статус чата, валидация пустого сообщения, запрет неразрешённого видео и изоляция node_modules.
- **PASS — static resources:** проверены 49 локальных ссылок HTML; обязательные файлы MediaPipe присутствуют.
- **PASS — syntax:** backend handlers и установщик проверены синтаксически; все JS/MJS веб-приложения прошли `node --check`.
- **PASS — licensing:** MediaPipe runtime declares Apache-2.0; полный официальный текст лицензии включён рядом с vendored runtime, в том числе когда npm-пакет не содержит LICENSE-файла.
- **PASS — archive integrity:** `unzip -t` завершился без ошибок; в ZIP нет `.env` и `node_modules`. Размер архива около 11 MB, распакованный пакет около 25 MB.
- **NOT RUN — GitHub Actions:** workflow на ветке аудита завершался до реального запуска шагов (GitHub job сообщил `runner_id=0`, список шагов пуст). Поэтому это не считается тестом CI.
- **NOT PROVEN — реальные устройства:** реальная точность счётчиков передней камерой, работа разрешений/камеры и воспроизведение видео на Android/iPhone требуют ручной проверки.
- **PENDING — production REG.RU:** домен/DNS/Nginx и ключ внешнего ИИ в аккаунте REG.RU не изменялись. Перед включением чата надо заполнить секреты в `.env`, применить Nginx snippets и проверить HTTPS/ответы реальной модели.
- **NOT INCLUDED — APK:** APK не собирался и в архив не включён.
- **NOT PROVEN — voice-model rights:** в `THIRD_PARTY_NOTICES.md` ранее отмечена неопределённость прав на исходный датасет модели голоса Irina; это нужно закрыть до коммерческого перераспространения именно голосовой модели.

## Развёртывание и безопасность

1. Распаковать архив в `/opt/ya-zaryadka-ai`.
2. Запустить `sudo bash deploy/install.sh`. Установщик проверяет Node.js, создаёт системного пользователя и включает systemd; для systemd используется путь к Node, найденный через `command -v node`.
3. Заполнить `/opt/ya-zaryadka-ai/.env` на сервере. Не помещать секреты в HTML/JavaScript или Git.
4. Добавить `deploy/nginx-http.conf` в контекст `http {}` и `deploy/nginx-location.conf` внутрь существующего HTTPS `server {}`; проверить `nginx -t` и перечитать конфиг. Порт 3000 оставлять только на `127.0.0.1`.
5. Проверить `systemctl status ya-zaryadka-ai`, `curl http://127.0.0.1:3000/api/health`, `curl http://127.0.0.1:3000/api/pico/chat`, затем проверить домен, камеру и видео на телефоне.

Архив и файл контрольной суммы публикуются отдельно; контрольная сумма относится к итоговому ZIP, а не к документу аудита внутри него.
