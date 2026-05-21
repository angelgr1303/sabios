# Sabios — Operations

Deployment artifacts for the Sabios backend (Spring Boot 3.3 + MySQL 8) on a
single Hetzner CX22 VPS, fronted by nginx with Let's Encrypt TLS, plus
Codemagic mobile build configuration.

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
   `FOOTBALL_API_KEY`, `STRIPE_*`, ...).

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
