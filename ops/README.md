# Sabios — Operations

Deployment artifacts for the Sabios backend (Spring Boot 3.3 + MySQL 8) on a
single Hetzner CPX22 VPS, fronted by nginx with Let's Encrypt TLS, plus
Codemagic mobile build configuration.

## TL;DR — Production today

| Component | URL / Host |
| --- | --- |
| Backend (PROD) | `https://api.sabiosporra.com` (Hetzner CPX22, 178.105.66.52) |
| Frontend (PROD) | `https://sabiosporra.com`, `https://www.sabiosporra.com` |
| Frontend legacy URL | `https://sabios.angel13almansa.workers.dev` (same prod worker) |
| Frontend (DEV) | `https://sabios-dev.angel13almansa.workers.dev` |

## CI/CD — push to main deploys everything

`.github/workflows/deploy.yml` runs on every push:

- **`main` branch**: backend redeploys via SSH (only if `backend/**` or `ops/**`
  changed), frontend redeploys to PROD (only if `frontend/**` or `wrangler.toml`
  changed). Both jobs run health/smoke tests.
- **Any other branch**: only frontend redeploys, to the DEV worker.

### Required GitHub secrets

Set these in `Settings → Secrets and variables → Actions`:

| Secret | Value |
| --- | --- |
| `HETZNER_HOST` | `178.105.66.52` |
| `HETZNER_USER` | `sabios` (the deploy user — NOT `root`) |
| `HETZNER_SSH_KEY` | Full private key with header/footer; new key recommended (see below) |
| `HETZNER_PORT` | `22` (optional; defaults to 22) |
| `CLOUDFLARE_API_TOKEN` | Token with `Workers Scripts:Edit` + `Workers Routes:Edit` + `Account:Read` |
| `CLOUDFLARE_ACCOUNT_ID` | Found in Cloudflare dashboard (right sidebar of Workers page) |

### Creating the deploy SSH key

On a workstation:

```bash
ssh-keygen -t ed25519 -C "github-actions-sabios" -f ~/.ssh/sabios_ci -N ""
cat ~/.ssh/sabios_ci.pub
```

Then on the server, append the public key to the deploy user's authorized keys:

```bash
ssh sabios-prod 'sudo -iu sabios bash -c "mkdir -p ~/.ssh && cat >> ~/.ssh/authorized_keys"' < ~/.ssh/sabios_ci.pub
```

Paste the **private** key (entire contents of `~/.ssh/sabios_ci`) into the
`HETZNER_SSH_KEY` secret.

### Creating the Cloudflare API token

1. Cloudflare Dashboard → `My Profile` → `API Tokens` → `Create Token`.
2. Use template **"Edit Cloudflare Workers"**, OR create custom with permissions:
   - `Account` → `Workers Scripts:Edit`
   - `Account` → `Workers Routes:Edit`
   - `Account` → `Workers KV Storage:Edit` (only if you add KV later)
   - `Zone` → `Workers Routes:Edit` for `sabiosporra.com`
3. Restrict to your account; no IP filter needed (GitHub Actions IPs are dynamic).
4. Copy the token (one-shot) into the `CLOUDFLARE_API_TOKEN` secret.

The `CLOUDFLARE_ACCOUNT_ID` is shown in the Workers dashboard sidebar.

### Manual fallback

If CI is broken or you want to deploy off-band:

```bash
# Backend
ssh sabios-prod 'cd /opt/sabios && ops/deploy/deploy.sh'

# Frontend (PROD)
npx wrangler deploy

# Frontend (DEV)
npx wrangler deploy --env dev
```


## Files

```
ops/
|-- README.md                       this file
|-- .env.prod.example               production env template (DB, JWT, Stripe, ...)
|-- docker-compose.prod.yml         mysql + backend + nginx + certbot
|-- nginx/
|   |-- sabios.conf.template        full reverse-proxy config (envsubst expands ${DOMAIN})
|   `-- sabios-http-only.conf.template  ACME-only config for cert bootstrap
`-- deploy/
    |-- hetzner-init.sh             one-time first-boot bootstrap (run as root)
    |-- init-cert.sh                obtain the first Let's Encrypt cert
    `-- deploy.sh                   rebuild + restart the stack (idempotent)
```

Companion artifacts elsewhere in the repo:

```
backend/Dockerfile                  production multi-stage image
.dockerignore                       build-context exclusions
.github/workflows/backend-ci.yml    Gradle build on every push / PR
codemagic.yaml                      android-build + ios-build workflows
```

## First deploy

1. **Provision the VPS.** Order a Hetzner CX22 with Ubuntu 24.04 LTS. Note the
   public IPv4.
2. **DNS.** Point an A record for `api.sabios.app` (or your chosen domain) at
   that IPv4. Wait for propagation (usually a few minutes).
3. **Bootstrap the box.** SSH in as `root` and run:

   ```bash
   curl -fsSL https://raw.githubusercontent.com/<owner>/sabios/main/ops/deploy/hetzner-init.sh \
     | sudo bash -s -- https://github.com/<owner>/sabios.git api.sabios.app angel13almansa@gmail.com
   ```

   This installs Docker, configures `ufw` + `fail2ban`, creates the `sabios`
   user, clones the repo into `/opt/sabios`, and scaffolds `.env.prod`.

4. **Fill in secrets.** Switch to the app user and edit the env file:

   ```bash
   sudo -iu sabios
   nano /opt/sabios/.env.prod
   ```

   Set every `CHANGE_ME` value (database passwords, `JWT_SECRET`,
   `FOOTBALL_API_KEY`, `STRIPE_*`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, ...).

5. **Obtain TLS certificate.**

   ```bash
   cd /opt/sabios
   ops/deploy/init-cert.sh
   ```

6. **Deploy.**

   ```bash
   cd /opt/sabios
   ops/deploy/deploy.sh
   ```

7. **Verify.** Hit `https://api.sabios.app/actuator/health` — you should see
   `{"status":"UP"}`.
8. **Stripe webhook.** In the Stripe dashboard, point the webhook at
   `https://api.sabios.app/api/v1/webhook/stripe` and copy the signing secret
   into `.env.prod` (`STRIPE_WEBHOOK_SECRET`), then re-run `deploy.sh`.
9. **Mobile builds.** Connect this repo in Codemagic and add the encrypted
   variables referenced in `codemagic.yaml`.
10. **Monitor.** Use `docker logs -f sabios-backend` and
    `docker compose -f ops/docker-compose.prod.yml ps` to keep an eye on the stack.

## Subsequent deploys

After pushing to `main`:

```bash
ssh sabios@<server> 'cd /opt/sabios && ops/deploy/deploy.sh'
```

The deploy script does `git pull --ff-only`, rebuilds the backend image,
restarts the stack, prunes dangling images, and waits up to 90s for
`/actuator/health` to report `UP`.

## Backups

Take a nightly MySQL dump to a path outside the container's volume:

```bash
docker exec sabios-mysql sh -c \
  'exec mysqldump --single-transaction --routines --triggers \
     -u root -p"$MYSQL_ROOT_PASSWORD" sabios' \
  | gzip > /var/backups/sabios-$(date +%F).sql.gz
```

Suggested cron (as `sabios`):

```cron
# minute hour dom mon dow command
15 3 * * * cd /opt/sabios && \
  docker exec sabios-mysql sh -c 'exec mysqldump --single-transaction --routines --triggers -u root -p"$MYSQL_ROOT_PASSWORD" sabios' \
  | gzip > /var/backups/sabios-$(date +\%F).sql.gz && \
  find /var/backups -name 'sabios-*.sql.gz' -mtime +14 -delete
```

For off-box durability, sync `/var/backups` to S3/Backblaze B2 with `rclone`
(or attach Hetzner Volume + snapshot it daily).

## Costs (May 2026 list prices)

| Item | Cost |
| --- | --- |
| Hetzner CX22 (2 vCPU, 4 GB RAM, 40 GB SSD) | ~ EUR 4.59 / month |
| Hetzner IPv4 address | ~ EUR 0.50 / month |
| **VPS total** | **~ EUR 5.10 / month** |
| Apple Developer Program | USD 99 / year |
| Google Play Console | USD 25 one-time |
| Codemagic | 500 build minutes / month free |
| Let's Encrypt | free |
| football-data.org (free tier) | free (10 calls / min) |

Stripe takes its usual ~ 1.4% + EUR 0.25 per transaction; that is charged to
the user, not us.

## Web Push (VAPID) setup

Web Push notifications require a one-time VAPID key pair. Generate it with:

```bash
npx web-push generate-vapid-keys
```

This prints a **public key** and a **private key**. Then:

1. Set `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` in `.env.prod`.
2. Set `PUSH_ENABLED=true` in `.env.prod`.
3. Copy the **public key** into `frontend/src/environments/environment.prod.ts`
   (replace the `PLACEHOLDER_VAPID_PUBLIC_KEY_REPLACE_ME` value).
4. Redeploy both backend and frontend.

The backend gracefully degrades when VAPID keys are missing or `PUSH_ENABLED=false`
(all sends become no-ops with a WARN log).
