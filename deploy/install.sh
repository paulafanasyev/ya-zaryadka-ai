#!/usr/bin/env bash
set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SERVICE_NAME="ya-zaryadka-ai"
APP_USER="yazaryadka"

if [[ "$(id -u)" -ne 0 ]]; then
  echo "Запустите установщик от root: sudo bash deploy/install.sh" >&2
  exit 1
fi

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "Не найден Node.js/npm. Установите Node.js >=22.14.0 и npm, затем повторите." >&2
  exit 1
fi

NODE_MAJOR="$(node -p 'Number(process.versions.node.split(".")[0])')"
NODE_MINOR="$(node -p 'Number(process.versions.node.split(".")[1])')"
NODE_PATCH="$(node -p 'Number(process.versions.node.split(".")[2])')"
if (( NODE_MAJOR < 22 || (NODE_MAJOR == 22 && NODE_MINOR < 14) )); then
  echo "Требуется Node.js >=22.14.0; найден $(node -v)." >&2
  exit 1
fi

for required in server.js package.json package-lock.json public/index.html api/pico/chat.js api/_pico/scope.js api/champion-video.js; do
  if [[ ! -e "$ROOT/$required" ]]; then
    echo "В архиве отсутствует обязательный файл: $required" >&2
    exit 1
  fi
done

if ! id "$APP_USER" >/dev/null 2>&1; then
  useradd --system --home-dir "$ROOT" --shell /usr/sbin/nologin "$APP_USER"
fi

if [[ ! -f "$ROOT/.env" ]]; then
  install -o root -g "$APP_USER" -m 0640 "$ROOT/.env.example" "$ROOT/.env"
  echo "Создан .env из шаблона. Заполните AI_API_KEY перед включением чата Пико."
fi

cd "$ROOT"
npm ci --omit=dev --ignore-scripts --no-audit --no-fund

chown -R root:"$APP_USER" "$ROOT"
find "$ROOT" -type d -exec chmod 0750 {} +
find "$ROOT" -type f -exec chmod 0640 {} +
chmod 0640 "$ROOT/.env"

NODE_BIN="$(command -v node)"
sed -e "s|%ROOT%|$ROOT|g" -e "s|%NODE_BIN%|$NODE_BIN|g" "$ROOT/deploy/ya-zaryadka-ai.service" > "/etc/systemd/system/$SERVICE_NAME.service"
chmod 0644 "/etc/systemd/system/$SERVICE_NAME.service"
systemctl daemon-reload
systemctl enable "$SERVICE_NAME.service"
systemctl restart "$SERVICE_NAME.service"

echo
echo "Установка завершена."
echo "Проверка: curl -fsS http://127.0.0.1:3000/api/health"
echo "Сервис: systemctl status $SERVICE_NAME --no-pager"
echo "Журналы: journalctl -u $SERVICE_NAME -n 100 --no-pager"
echo "Перед публикацией подключите HTTPS reverse proxy по deploy/nginx-location.conf."
