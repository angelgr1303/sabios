# Sabios — Working context for tomorrow

> Saved 2026-05-21 ~16:55 UTC by Claude so we resume seamlessly.

## TL;DR — Where we are

- **Sabios** = porra del Mundial 2026 entre tu peña, pensada para 2 meses + viral.
- **Estado de producto**: PWA viva en producción, backend solo en local.
- **URL producción (frontend)**: https://sabios.angel13almansa.workers.dev/landing — hospedada en **Cloudflare Workers Static Assets** vía `wrangler.toml`. Auto-deploy en cada push a `main`.
- **Backend**: aún solo `localhost:8085`. Necesita deploy real (Railway/Fly/Render — Task #24/#21).
- **Repo**: `github.com/angelgr1303/sabios`, identidad SIEMPRE `Angel Garcia <angel13almansa@gmail.com>`. **NUNCA** el string "dinacode" en nada (código, env, commits, contenedores).

## Stack

| Capa | Tecnología |
|---|---|
| Frontend | Angular 18 standalone + Ionic 8 + Capacitor 6 + Tailwind + NgRx ComponentStore |
| Backend | Spring Boot 3.3 + Java 21 + DDD/CommandBus |
| BBDD | MySQL 8 (Docker en :3347 local) |
| Auth | JWT stateless HMAC256 |
| Pagos | Stripe Checkout (sk_test en `.env`), webhook + flujo "complete-from-client" para local dev |
| Datos fútbol | football-data.org v4 (key `FOOTBALL_API_KEY` en .env), poll 5min, comps WC + PD |
| Push | Firebase Cloud Messaging (no configurado todavía, env `FCM_ENABLED=false`) |
| Email | SMTP genérico (planeado Brevo, env `EMAIL_ENABLED=false`) |
| Hosting frontend | Cloudflare Workers Static Assets (gratis) |

## Identidad obligatoria

- Git author: `Angel Garcia <angel13almansa@gmail.com>`. NO "dinacode" en ningún sitio.
- Package Android/iOS: `app.sabios`.
- Email transaccional sender (dev): `angel13almansa@gmail.com`. Producción: `noreply@sabios.app` (cuando se compre el dominio).

## Tareas activas en TaskList

- **#21** Setup Brevo email + comprar dominio `sabios.app` — pendiente
- **#24** Deploy PWA: comprar dominio + hosting — pendiente (frontend ya hospedado, falta dominio + backend deploy)
- **#25** Admin panel — agente terminó, pendiente de testing
- **#26** Securización OWASP + rate limiting + audit log — agente terminó, pendiente de testing
- **#27** Optimización escalable: indexes, caché, paginación, OnPush, lazy — agente terminó, pendiente de testing
- **#28** SEO optimization para sabios.app — pendiente (después del dominio)

## Decisiones de producto importantes

1. **PWA, no app nativa** decidida hoy. Razones: 0% comisión Apple, 0 review delay, mismo código React+Capacitor sirve después si queremos meter en stores. El usuario decidió esto tras ver el trade-off Apple IAP vs Stripe directo.
2. **Tiers** rebalanceados a:
   - FREE: 5 miembros, 2 ligas
   - PRO 10€: 10 miembros, 5 ligas, sin ads, joker, predicciones extras
   - PLATINUM 15€: ilimitado, editar reglas, predicciones avanzadas (match_mvp, semifinalists, first_eliminated, total_goals, final_score)
3. **Sistema de puntuación rebalanceado** (en DB ya): tournament_winner 40, top_scorer 20, mvp 15, golden_glove 12, etc.
4. **16 tipos de predicción** implementados — ver SABIOS.md.
5. **Web app, no Capacitor por ahora** — el código ya está preparado para empaquetar como nativa después si queremos, pero la priority es PWA + web.

## Lo que YA está construido

### Backend
- Aggregates DDD: User, League, Membership, Prediction, Match, Team, Player, Tournament, CheckoutSession, Entitlement, EmailVerificationToken, PasswordResetToken, DeviceToken, AuditLogEntry, LoginAttempt, RefreshToken
- CommandBus + 50+ command handlers
- football-data poll cada 5min (matches + scorers + teams)
- Scoring engine con joker x2
- Stripe checkout flow + webhook + complete-from-client (para local sin webhook)
- Email infrastructure (SMTP, Thymeleaf templates) — sin SMTP key configurada
- Push notifications via Firebase (vacío, sin service account)
- RGPD: delete account (anonymize + cascade clean)
- Admin panel: ROLE_ADMIN, /api/v1/admin/* endpoints, founder auto-promotion (angel13almansa@gmail.com → admin al boot)
- Security: rate limiting (Bucket4j, 10/min auth), login lockout (5 fails/15min), CORS estricto, OWASP headers (CSP, HSTS, X-Frame-Options), BCrypt 12, audit_log para acciones sensibles, JWT secret enforcement en prod, email verification gate, avatar upload hardened (whitelist + magic-number + EXIF strip), refresh-token rotation
- Performance: indexes hot paths, Caffeine cache @Cacheable en /public/*, paginación leaderboard, HikariCP tuning, @Async para listeners de notificación, compression

### Frontend
- 7 páginas auth: landing, login, register, forgot-password, reset-password, verify-email
- Home con tabs: leagues, matches, me
- League detail con 5 segments: Tabla / Predicciones / Partidos / Miembros / Reglas
- Predict page polimórfica (15+ types)
- Match detail con per-league selector + "Tu predicción" + "Quién acertó"
- Premium upgrade (PRO + PLATINUM con Stripe)
- Admin section bajo /admin/* (dashboard, users, leagues, payments, sync, scoring)
- Push notifications service (Capacitor)
- PWA: manifest.webmanifest + ngsw-config.json + iconos generados con script (`assets/icons/icon.svg` + write-version.js)
- AdBanner global, oculto en rutas con su propia CTA (leagues/{id}, auth, premium, admin, landing)

## Bugs activos siendo investigados

### iOS Safari (PWA)
1. **Scroll parcial** en landing — solo llega "un poco" abajo, no al final completo. SOSPECHA: aún no llega el último deploy al iPhone (necesita uninstall del icono).
2. **Inputs no abren teclado** en iOS al tocarlos — diagnóstico actual: era `<label>` sin `for=...` envolviendo `<ion-input>` (web component, no native input). Tap en label "no enlazado" puede interceptar tap en iOS Safari. **Fix pusheado**: reemplazado `<label class="block">` por `<div class="block">` en login/register/forgot-password/reset-password (98f0971).
3. **Heating + falta de fluidez** en iPhone 17 con 73% batería. Fixes aplicados:
   - Service Worker prefetch reducido (solo critical chunks)
   - CSS containment en cards (`contain: layout paint style`)
   - `content-visibility: auto` en clase `.cv-auto`
   - Cap mobile de blur (max 28px filter, max 12px backdrop-blur)
   - Animaciones `float / float-slow / pulse-slow / glow` → `none` (ya solo `live-pulse` y `shimmer` quedan)
   - Floating emojis estáticos sin animación
4. **Logo del icono PWA**: rediseñado a fondo dorado + S navy bold geométrica + pelota pequeña — versión `ba2d3c7`. iOS cachea iconos, requiere uninstall + reinstall para refrescar.

### Frontend dev
- Backend de notificaciones (perf agent dejó algunos imports sin usar): verificado que compila.
- ScoringRule schema con TIER configurable per-league: implementado.

## Cómo levantar todo localmente (para mañana)

```bash
# Backend
cd /home/dinacode/Projects/sabios
docker compose up -d   # MySQL en :3347
export JAVA_HOME=~/.sdkman/candidates/java/21.0.9-tem
export PATH=$JAVA_HOME/bin:$PATH
set -a; source .env; set +a
cd backend && ./gradlew bootRun

# Frontend (dev hot-reload)
cd frontend
npm start   # http://localhost:4200

# Frontend (build producción local)
npm run build   # genera frontend/www/browser/
```

## Cuentas de prueba

| Email | Pwd | Tier |
|---|---|---|
| angel13almansa@gmail.com | sabios2026 | FREE (admin auto-promoted al boot) |
| pro@sabios.app | sabiosPRO2026 | PRO con Liga PRO Demo seedeada (5 members) |
| platinum@sabios.app | sabiosPLAT2026 | PLATINUM con Liga PLATINUM Demo seedeada (10 members) |
| david@sabios.app | sabios2026 | Miembro de PLATINUM solamente |
| javier/marta/elena/pablo/andrea/pedro/laura/diego@sabios.app | sabios2026 | Miembros de PLATINUM |

## Versionado del frontend (TEMP)

- `scripts/write-version.js` se ejecuta como `npm prebuild` y escribe `frontend/src/version.ts` con SHA git corto + timestamp UTC.
- Landing renderiza label fijo arriba a la izquierda: `v<sha> · <fecha>`.
- Sirve para confirmar QUE deploy ha llegado al iPhone.
- Quitar cuando los bugs iOS estén cerrados (label visible en landing).
- `frontend/src/version.ts` está en .gitignore.

## Archivos críticos

- `/home/dinacode/Projects/sabios/SABIOS.md` — spec del producto (16 tipos predicción, scoring, REST)
- `/home/dinacode/Projects/sabios/CLAUDE.md` — guía del repo (rules, identity, build order)
- `/home/dinacode/Projects/sabios/.env` — secrets dev (gitignored): FOOTBALL_API_KEY, STRIPE_*, SMTP_*, FCM_*
- `/home/dinacode/Projects/sabios/wrangler.toml` — Cloudflare deploy (workers static assets + SPA fallback)
- `/home/dinacode/Projects/sabios/frontend/ngsw-config.json` — service worker (lazy chunks, prefetch crítico)
- `/home/dinacode/Projects/sabios/frontend/scripts/write-version.js` — escribe version.ts en prebuild

## Próximos pasos prioritarios mañana

1. **Confirmar fix iOS** — usuario testea el deploy `ba2d3c7`+ en iPhone (uninstall icono + reinstall, comprobar scroll completo + teclado abre en inputs).
2. **Si scroll/keyboard sigue fallando** — siguiente diagnóstico: revisar capas overlay (`fixed inset-0` z-index alto) que pueden estar capturando touch eventos. Posible candidato: el version label que acabo de meter (aunque tiene `pointer-events: none`).
3. **Deploy del backend** — Railway recomendado (5€/mes, 5 min de setup). El usuario decidió que va con eso después.
4. **Comprar dominio `sabios.app`** — ~15€/año (Cloudflare Registrar, Namecheap o Porkbun).
5. **Configurar Brevo** para SMTP — pendiente Task #21.
6. **Probar admin panel + security audit log** — agentes #25, #26 terminaron sin verificación end-to-end.
7. **SEO** después del dominio (Task #28) — meta tags + structured data + sitemap.

## Patrón de commits

```
fix(scope): brief one-line summary

Multi-paragraph explanation if needed.

Co-Authored-By line NOT used (manual repo).
```

Conventional scopes vistos: `feat`, `fix`, `perf`, `refactor`, `chore`. Scopes: `ui`, `pwa`, `ios`, `predict`, `league`, `payment`, `tier`, `matches`, `deploy`, `icon`, `test`, etc.

## Token de GitHub (rotar después)

El push usa `https://angelgr1303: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@github.com/angelgr1303/sabios.git` — token de **angelgr1303**, rotar tras producción.

---

**Notas finales**: el usuario es Angel Garcia, ingeniero senior (cliente real DinaCode pero proyecto PERSONAL — nunca mencionar dinacode). Comunicación en castellano siempre. Le gusta ir directo al grano, sin coletilla de marketing. Confía en mí para tomar decisiones técnicas pero quiere ser informado de trade-offs antes de cambios grandes.

Cuando retome mañana, basta con leer este archivo + checar git log para entender contexto. La PWA está viva, backend en local, iOS bugs en proceso de cierre con el último commit ba2d3c7.
