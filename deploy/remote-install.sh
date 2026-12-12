#!/usr/bin/env bash
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
  echo "Error: remote-install.sh must be run as root (use sudo)." >&2
  exit 1
fi

if [ "$#" -lt 1 ] || [ -z "${1:-}" ]; then
  echo "Usage: sudo bash remote-install.sh <extracted-source-dir>" >&2
  exit 1
fi

SRC_DIR="$1"
if [ ! -d "$SRC_DIR" ]; then
  echo "Error: source directory not found: $SRC_DIR" >&2
  exit 1
fi

APP_USER="dompet"
APP_GROUP="dompet"
APP_DIR="/opt/dompet-in"
NEW_DIR="/opt/dompet-in.new"
PREV_DIR="/opt/dompet-in.prev"
FAILED_DIR="/opt/dompet-in.failed"
DATA_DIR="/var/lib/dompet-in"
BACKUP_DIR="/var/lib/dompet-in/backups"
ENV_FILE="/etc/dompet-in.env"
HEALTH_URL="http://127.0.0.1:8795/api/health"

BUILD_HOME="$(mktemp -d)"
DOMPET_HOME="$(mktemp -d)"
cleanup() {
  rm -rf "$BUILD_HOME" "$DOMPET_HOME"
}
trap cleanup EXIT

if ! id -u "$APP_USER" >/dev/null 2>&1; then
  useradd --system --no-create-home --home-dir /nonexistent --shell /usr/sbin/nologin --user-group "$APP_USER"
fi

install -d -m 0750 -o "$APP_USER" -g "$APP_GROUP" "$DATA_DIR" "$BACKUP_DIR"
chown "$APP_USER:$APP_GROUP" "$DOMPET_HOME"

echo "Staging release in $NEW_DIR..."
rm -rf "$NEW_DIR"
mkdir -p "$NEW_DIR"
cp -a "$SRC_DIR/." "$NEW_DIR/"

echo "Installing dependencies and building..."
(
  cd "$NEW_DIR"
  HOME="$BUILD_HOME" npm ci --no-audit --no-fund --ignore-scripts
  node -e "const D=require('better-sqlite3');new D(':memory:').close();console.log('better-sqlite3 prebuilt OK')"
  HOME="$BUILD_HOME" npm run build
  HOME="$BUILD_HOME" npm prune --omit=dev
)

chown -R root:root "$NEW_DIR"
chmod -R go-w,a+rX "$NEW_DIR"
install -d -m 0750 -o "$APP_USER" -g "$APP_GROUP" "$NEW_DIR/.next/cache"
chown -R "$APP_USER:$APP_GROUP" "$NEW_DIR/.next/cache"

echo "Swapping release into $APP_DIR..."
HAD_PREV=0
if [ -d "$APP_DIR" ]; then
  rm -rf "$PREV_DIR"
  mv "$APP_DIR" "$PREV_DIR"
  HAD_PREV=1
fi
mv "$NEW_DIR" "$APP_DIR"

if [ ! -f "$ENV_FILE" ]; then
  echo "Error: $ENV_FILE is missing." >&2
  echo "Create it from $APP_DIR/deploy/dompet-in.env.example, then set permissions:" >&2
  echo "  sudo cp $APP_DIR/deploy/dompet-in.env.example $ENV_FILE" >&2
  echo "  sudo chown root:$APP_GROUP $ENV_FILE" >&2
  echo "  sudo chmod 0640 $ENV_FILE" >&2
  echo "Fill in the required values and re-run this installer." >&2
  exit 1
fi

echo "Running database migrations and seed..."
sudo -u "$APP_USER" env HOME="$DOMPET_HOME" bash -euo pipefail -c '
  set -a
  source /etc/dompet-in.env
  set +a
  cd /opt/dompet-in
  npm run db:migrate
  npm run db:seed
'

echo "Installing systemd units..."
install -m 0644 "$APP_DIR/deploy/dompet-in.service" /etc/systemd/system/dompet-in.service
install -m 0644 "$APP_DIR/deploy/dompet-in-backup.service" /etc/systemd/system/dompet-in-backup.service
install -m 0644 "$APP_DIR/deploy/dompet-in-backup.timer" /etc/systemd/system/dompet-in-backup.timer

systemctl daemon-reload
systemctl enable --now dompet-in.service dompet-in-backup.timer
systemctl restart dompet-in.service

echo "Checking health at $HEALTH_URL..."
HEALTHY=0
for _ in $(seq 1 20); do
  if curl -fsS "$HEALTH_URL" >/dev/null 2>&1; then
    HEALTHY=1
    break
  fi
  sleep 1
done

if [ "$HEALTHY" -ne 1 ]; then
  echo "Error: dompet-in failed health check after 20 seconds." >&2
  journalctl -u dompet-in -n 50 --no-pager >&2 || true

  if [ "$HAD_PREV" -eq 1 ] && [ -d "$PREV_DIR" ]; then
    echo "Rolling back to $PREV_DIR..." >&2
    rm -rf "$FAILED_DIR"
    mv "$APP_DIR" "$FAILED_DIR"
    mv "$PREV_DIR" "$APP_DIR"
    systemctl restart dompet-in.service || true
  fi
  exit 1
fi

echo "dompet-in deployed and healthy."
