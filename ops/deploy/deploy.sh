#!/usr/bin/env bash
# -----------------------------------------------------------------------------
# Sabios — production deploy on the Hetzner CX22.
#
# Run from the repo root (e.g. /opt/sabios) as the sabios user:
#   ops/deploy/deploy.sh
#
# Steps:
#   1. git pull --ff-only
#   2. rebuild the backend image
#   3. up -d the full stack
#   4. prune dangling images
#   5. wait for /actuator/health to report UP (90s timeout)
# -----------------------------------------------------------------------------
set -euo pipefail

ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "${ROOT_DIR}"

if [[ ! -f .env.prod ]]; then
  echo "[deploy] missing .env.prod in ${ROOT_DIR}" >&2
  exit 1
fi

COMPOSE="docker compose -p sabios -f ops/docker-compose.prod.yml --env-file .env.prod"

echo "[deploy] git pull"
git pull --ff-only

echo "[deploy] building backend image"
${COMPOSE} build backend

echo "[deploy] bringing stack up"
${COMPOSE} up -d

echo "[deploy] pruning dangling images"
docker image prune -f >/dev/null

# ---------------------------------------------------------------------------
# Health check — wait up to 90s for the backend to report UP.
# ---------------------------------------------------------------------------
echo "[deploy] waiting for backend health"
DEADLINE=$(( $(date +%s) + 90 ))
while :; do
  if docker exec sabios-backend wget -qO- http://localhost:8085/actuator/health 2>/dev/null \
       | grep -q '"status":"UP"'; then
    echo "[deploy] backend is UP"
    exit 0
  fi
  if (( $(date +%s) > DEADLINE )); then
    echo "[deploy] backend failed to become healthy within 90s" >&2
    echo "[deploy] recent backend logs:" >&2
    docker logs --tail=80 sabios-backend >&2 || true
    exit 1
  fi
  sleep 3
done
