#!/usr/bin/env bash
# -----------------------------------------------------------------------------
# Sabios — Hetzner CX22 first-boot bootstrap.
#
# Idempotent. Run as root on a fresh Ubuntu 24.04 LTS instance:
#
#   curl -fsSL https://raw.githubusercontent.com/<owner>/sabios/main/ops/deploy/hetzner-init.sh \
#     | sudo bash -s -- <REPO_URL> <DOMAIN> <EMAIL>
#
# or, if you have already SCP'd this file:
#
#   sudo bash hetzner-init.sh <REPO_URL> <DOMAIN> <EMAIL>
#
# Args:
#   REPO_URL  e.g. https://github.com/<owner>/sabios.git
#   DOMAIN    e.g. api.sabios.app
#   EMAIL     e.g. angel13almansa@gmail.com (for Let's Encrypt)
# -----------------------------------------------------------------------------
set -euo pipefail

REPO_URL="${1:-}"
DOMAIN="${2:-}"
EMAIL="${3:-}"

if [[ -z "${REPO_URL}" || -z "${DOMAIN}" || -z "${EMAIL}" ]]; then
  echo "usage: $0 <REPO_URL> <DOMAIN> <EMAIL>" >&2
  exit 1
fi

if [[ "${EUID}" -ne 0 ]]; then
  echo "this script must be run as root" >&2
  exit 1
fi

log() { printf '\n[sabios-init] %s\n' "$*"; }

# ---------------------------------------------------------------------------
# 1. APT base packages.
# ---------------------------------------------------------------------------
log "installing base packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y \
  ca-certificates \
  curl \
  gnupg \
  lsb-release \
  ufw \
  fail2ban \
  git

# ---------------------------------------------------------------------------
# 2. Docker (official repo).
# ---------------------------------------------------------------------------
if ! command -v docker >/dev/null 2>&1; then
  log "installing docker"
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg \
    | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  chmod a+r /etc/apt/keyrings/docker.gpg

  UBUNTU_CODENAME="$(. /etc/os-release && echo "${VERSION_CODENAME}")"
  echo \
    "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] \
https://download.docker.com/linux/ubuntu ${UBUNTU_CODENAME} stable" \
    > /etc/apt/sources.list.d/docker.list

  apt-get update -y
  apt-get install -y \
    docker-ce \
    docker-ce-cli \
    containerd.io \
    docker-buildx-plugin \
    docker-compose-plugin
else
  log "docker already installed — skipping"
fi

systemctl enable --now docker

# ---------------------------------------------------------------------------
# 3. Firewall.
# ---------------------------------------------------------------------------
log "configuring ufw"
ufw --force reset
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

systemctl enable --now fail2ban

# ---------------------------------------------------------------------------
# 4. Application user.
# ---------------------------------------------------------------------------
if ! id -u sabios >/dev/null 2>&1; then
  log "creating user 'sabios'"
  useradd --create-home --shell /bin/bash sabios
fi
usermod -aG docker,sudo sabios

# Generate an ssh key for the sabios user (used to fetch a deploy key, etc.).
SABIOS_HOME="$(getent passwd sabios | cut -d: -f6)"
SSH_DIR="${SABIOS_HOME}/.ssh"
install -d -m 0700 -o sabios -g sabios "${SSH_DIR}"
if [[ ! -f "${SSH_DIR}/id_ed25519" ]]; then
  log "generating ssh key for sabios user"
  sudo -u sabios ssh-keygen -t ed25519 -N "" -C "sabios@${DOMAIN}" -f "${SSH_DIR}/id_ed25519"
fi

# ---------------------------------------------------------------------------
# 5. Clone the repo into /opt/sabios.
# ---------------------------------------------------------------------------
if [[ ! -d /opt/sabios/.git ]]; then
  log "cloning repository"
  install -d -m 0755 -o sabios -g sabios /opt/sabios
  sudo -u sabios git clone "${REPO_URL}" /opt/sabios
else
  log "repo already cloned — pulling latest"
  sudo -u sabios git -C /opt/sabios pull --ff-only || true
fi
chown -R sabios:sabios /opt/sabios

# ---------------------------------------------------------------------------
# 6. .env.prod scaffold.
# ---------------------------------------------------------------------------
ENV_FILE=/opt/sabios/.env.prod
EXAMPLE_FILE=/opt/sabios/ops/.env.prod.example
if [[ ! -f "${ENV_FILE}" ]]; then
  if [[ -f "${EXAMPLE_FILE}" ]]; then
    log "creating .env.prod from example"
    cp "${EXAMPLE_FILE}" "${ENV_FILE}"
  else
    log "WARN: ops/.env.prod.example not found — creating empty .env.prod"
    : > "${ENV_FILE}"
  fi
  # Seed DOMAIN / email overrides so the user does not forget.
  sed -i "s|^DOMAIN=.*|DOMAIN=${DOMAIN}|" "${ENV_FILE}" || true
  sed -i "s|^LETSENCRYPT_EMAIL=.*|LETSENCRYPT_EMAIL=${EMAIL}|" "${ENV_FILE}" || true
fi
chown sabios:sabios "${ENV_FILE}"
chmod 600 "${ENV_FILE}"

# ---------------------------------------------------------------------------
# 7. Next steps.
# ---------------------------------------------------------------------------
log "bootstrap complete"
cat <<EOF

================================================================================
sabios — next steps
================================================================================

  1. Point the DNS A record for ${DOMAIN} at this server's public IPv4.

  2. Edit /opt/sabios/.env.prod and fill in every CHANGE_ME (especially
     MYSQL_ROOT_PASSWORD, MYSQL_PASSWORD, JWT_SECRET, STRIPE_*, FOOTBALL_API_KEY).

       sudo -iu sabios
       nano /opt/sabios/.env.prod

  3. Once DNS has propagated, obtain the Let's Encrypt cert:

       cd /opt/sabios
       ops/deploy/init-cert.sh

  4. Deploy the stack:

       cd /opt/sabios
       ops/deploy/deploy.sh

  5. The 'sabios' user's public ssh key (add it to your GitHub deploy keys if
     you need private-repo pulls):

$(sudo -u sabios cat "${SSH_DIR}/id_ed25519.pub" 2>/dev/null | sed 's/^/       /')

================================================================================
EOF
