#!/usr/bin/env bash
# -----------------------------------------------------------------------------
# Sabios — obtain the very first Let's Encrypt certificate.
#
# Run from the repo root (e.g. /opt/sabios) AFTER:
#   * DNS A record for $DOMAIN points at this server
#   * .env.prod contains DOMAIN and LETSENCRYPT_EMAIL
#
#   ops/deploy/init-cert.sh
#
# Strategy:
#   1. Stop the compose nginx (if running) so we own port 80.
#   2. Ensure the shared named volumes exist (via `compose up --no-start`).
#   3. Start a one-shot HTTP-only nginx mounting the same webroot volume.
#   4. Run certbot certonly --webroot to obtain the cert.
#   5. Stop the bootstrap nginx. deploy.sh then brings the full stack up.
# -----------------------------------------------------------------------------
set -euo pipefail

ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "${ROOT_DIR}"

ENV_FILE="${ROOT_DIR}/.env.prod"
if [[ ! -f "${ENV_FILE}" ]]; then
  echo "[init-cert] missing ${ENV_FILE}" >&2
  exit 1
fi

# Read DOMAIN and LETSENCRYPT_EMAIL out of .env.prod without sourcing the file.
DOMAIN="$(grep -E '^DOMAIN=' "${ENV_FILE}" | head -n1 | cut -d= -f2- | tr -d '"' || true)"
LETSENCRYPT_EMAIL="$(grep -E '^LETSENCRYPT_EMAIL=' "${ENV_FILE}" | head -n1 | cut -d= -f2- | tr -d '"' || true)"

if [[ -z "${DOMAIN}" || -z "${LETSENCRYPT_EMAIL}" ]]; then
  echo "[init-cert] DOMAIN and LETSENCRYPT_EMAIL must be set in ${ENV_FILE}" >&2
  exit 1
fi

COMPOSE="docker compose -p sabios -f ops/docker-compose.prod.yml --env-file .env.prod"
# Fixed project name so init-cert and deploy share the same named-volume
# prefix (otherwise nginx would try to read certs from an empty 'ops_*'
# volume while init-cert wrote them under 'sabios_*').
PROJECT_NAME="sabios"
WEBROOT_VOLUME="${PROJECT_NAME}_letsencrypt-www"
CERTS_VOLUME="${PROJECT_NAME}_letsencrypt-certs"

echo "[init-cert] domain=${DOMAIN} email=${LETSENCRYPT_EMAIL}"
echo "[init-cert] using webroot volume: ${WEBROOT_VOLUME}"

# 1. Stop the compose nginx (its TLS config would fail without a cert).
echo "[init-cert] stopping any existing nginx container"
${COMPOSE} rm -sf nginx >/dev/null 2>&1 || true

# 2. Make sure the named volumes exist.
echo "[init-cert] ensuring volumes exist"
${COMPOSE} up --no-start nginx certbot >/dev/null

# 3. One-shot bootstrap nginx serving the ACME challenge over plain HTTP.
echo "[init-cert] starting bootstrap nginx (HTTP only)"
docker rm -f sabios-nginx-bootstrap >/dev/null 2>&1 || true
docker run -d \
  --name sabios-nginx-bootstrap \
  -p 80:80 \
  -e DOMAIN="${DOMAIN}" \
  -v "${ROOT_DIR}/ops/nginx/sabios-http-only.conf.template:/etc/nginx/templates/default.conf.template:ro" \
  -v "${WEBROOT_VOLUME}:/var/www/certbot" \
  nginx:alpine \
  /bin/sh -c "envsubst '\$DOMAIN' < /etc/nginx/templates/default.conf.template > /etc/nginx/conf.d/default.conf && exec nginx -g 'daemon off;'"

# Give nginx a moment to settle.
sleep 3

# 4. Run certbot via a one-off container that shares the same volumes.
echo "[init-cert] requesting certificate from Let's Encrypt"
docker run --rm \
  -v "${CERTS_VOLUME}:/etc/letsencrypt" \
  -v "${WEBROOT_VOLUME}:/var/www/certbot" \
  certbot/certbot:latest \
  certonly \
    --webroot \
    -w /var/www/certbot \
    -d "${DOMAIN}" \
    --email "${LETSENCRYPT_EMAIL}" \
    --agree-tos \
    --no-eff-email \
    -n

# 5. Tear the bootstrap nginx down so the full stack can take port 80.
echo "[init-cert] removing bootstrap nginx"
docker rm -f sabios-nginx-bootstrap >/dev/null 2>&1 || true

echo "[init-cert] success — run ops/deploy/deploy.sh to bring the full stack up"
