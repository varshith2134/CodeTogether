#!/usr/bin/env bash
# Sync this project to an Oracle Cloud VM and (re)start the production stack.
#
#   DEPLOY_HOST=140.238.x.x scripts/deploy.sh
#
# Optional env:
#   DEPLOY_USER   SSH user           (default: ubuntu)
#   DEPLOY_PATH   remote directory   (default: /opt/codetogether)
#   SSH_KEY       identity file      (default: ssh config)
set -euo pipefail

cd "$(dirname "$0")/.."

: "${DEPLOY_HOST:?Set DEPLOY_HOST to the VM public IP or hostname}"
DEPLOY_USER="${DEPLOY_USER:-ubuntu}"
DEPLOY_PATH="${DEPLOY_PATH:-/opt/codetogether}"
SSH=(ssh -o BatchMode=yes -o ConnectTimeout=10)
RSYNC_SSH=(ssh -o BatchMode=yes)
if [ -n "${SSH_KEY:-}" ]; then
  SSH+=(-i "$SSH_KEY")
  RSYNC_SSH+=(-i "$SSH_KEY")
fi
REMOTE="${DEPLOY_USER}@${DEPLOY_HOST}"

echo "[1/4] Checking SSH to ${REMOTE}..."
"${SSH[@]}" "$REMOTE" "echo connected >/dev/null"

echo "[2/4] Checking server prerequisites..."
"${SSH[@]}" "$REMOTE" "command -v docker >/dev/null || { echo 'Docker is not installed. Run scripts/oracle-bootstrap.sh on the server first.' >&2; exit 1; }"
if ! "${SSH[@]}" "$REMOTE" "test -f ${DEPLOY_PATH}/.env"; then
  echo "No .env found at ${REMOTE}:${DEPLOY_PATH}/.env" >&2
  echo "Create it on the server from .env.prod.example first (it is never copied by this script)." >&2
  exit 1
fi

echo "[3/4] Syncing project to ${REMOTE}:${DEPLOY_PATH}..."
"${SSH[@]}" "$REMOTE" "mkdir -p ${DEPLOY_PATH}"
rsync -az --delete -e "${RSYNC_SSH[*]}" \
  --exclude '.git/' \
  --exclude '.tools/' \
  --exclude '.impeccable/' \
  --exclude 'backups/' \
  --exclude '.env' \
  --exclude '.env.*' \
  --exclude 'backend/.env' \
  --exclude 'frontend/.env' \
  --exclude 'frontend/.env.*' \
  --exclude 'backend/.venv/' \
  --exclude '**/__pycache__/' \
  --exclude '**/.pytest_cache/' \
  --exclude '**/.ruff_cache/' \
  --exclude '*.db' \
  --exclude '*.sqlite3' \
  --exclude 'frontend/node_modules/' \
  --exclude 'frontend/.next/' \
  ./ "${REMOTE}:${DEPLOY_PATH}/"

echo "[4/4] Building and starting the stack..."
"${SSH[@]}" "$REMOTE" "cd ${DEPLOY_PATH} && docker compose -f docker-compose.prod.yml up -d --build && docker compose -f docker-compose.prod.yml ps"

DOMAIN_CMD="grep -E '^DOMAIN=' ${DEPLOY_PATH}/.env | cut -d= -f2-"
DOMAIN="$("${SSH[@]}" "$REMOTE" "$DOMAIN_CMD")"
echo
echo "Deployed. Caddy issues the TLS certificate once DNS for ${DOMAIN} points here."
echo "Check: https://${DOMAIN}"
