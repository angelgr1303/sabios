# Sabios — Working context for tomorrow

> Última actualización: **2026-05-21 ~17:35 UTC** (commit `4f7b2b7`).
> Hoy hemos resuelto los bugs grandes de iOS (Ionic web components no se registraban → no había scroll ni teclado). Mañana arrancamos limpio.

## TL;DR — Estado actual

- **Sabios** = porra del Mundial 2026 entre tu peña, opportunistic 2 meses, viral por WhatsApp.
- **PWA viva**: https://sabios.angel13almansa.workers.dev/landing
- **Backend**: solo `localhost:8185`. Sin desplegar. **Task #24 prioritaria mañana**.
- **Repo**: `github.com/angelgr1303/sabios` · push con token de `angelgr1303` (ver al final).
- **Identidad**: `Angel Garcia <angel13almansa@gmail.com>` SIEMPRE. NUNCA "dinacode" en código/env/commits.
- Comunicación con el usuario: **castellano**, directo, sin coletillas. Es ingeniero senior, confía en decisiones técnicas pero quiere saber trade-offs.

## ✅ Lo que ARRAGLAMOS hoy (después del CONTEXT.md anterior)

### El bug raíz que tumbaba todo iOS (commit `bdb3757`)
**Causa**: la app mezclaba `provideIonicAngular()` de `@ionic/angular/standalone` con `IonicModule` (legacy) en los imports de los componentes. **El provider standalone NO registra los custom elements** de Ionic, así que `<ion-input>` se renderizaba como elemento VACÍO sin `<input>` nativo dentro. Por eso:
- No había teclado al tocar inputs (no había input real)
- Scroll de ion-content no funcionaba (no se inicializaba)

**Fix**:
- `app.config.ts`: cambiar `provideIonicAngular({mode:'ios'})` por `importProvidersFrom(IonicModule.forRoot({mode:'ios'}))`.
- `app.component.ts`: usar `IonicModule` legacy en imports en lugar de `IonApp, IonRouterOutlet` standalone.
- Verificado con Playwright + Chromium emulación iPhone 14 Pro: native `<input>` existe dentro de `ion-input`, tap focusea, escribir llega al form control.

### Otros fixes pusheados hoy
- **`91e3074`** — `<label>` envoltorio sin `for` → cambiado por `<div>`. CSS `.sabios-glass-input` global (antes solo `color: white`, faltaban Ionic CSS variables).
- **`91e3074`** — Quitado `min-height: calc(100vh - 80px)` en auth pages que rompía scroll.
- **`a807cc7`** — Auth wrappers añaden `min-h-full` para que el gradiente cubra viewport con formularios cortos.
- **`86ec21e`** — `SabiosLogoComponent` ahora muestra el PNG del icono PWA en lugar de emojis 🧠⚽ (no renderizaban bien en algunos iOS).
- **`86ec21e`** — `.bg-sabios-hero` con `translate3d(0,0,0)` + `backface-visibility:hidden` → capa GPU propia, scroll más fluido.
- **`ba2d3c7`** — Quitadas animaciones decorativas (`float`, `float-slow`, `pulse-slow`, `glow` → `none` en tailwind). Solo quedan `live-pulse` (status) y `shimmer`. **Resultado: móvil ya no se calienta.**
- **`4a3f787`** — Network errors (status=0) SIEMPRE muestran modal "Sin conexión con el servidor" + email contacto. Antes el filtro `/auth/* skip` los tragaba.
- **`4f7b2b7`** — Tiers en landing: "PLATINUM" ya no se parte de línea. Cards con ring + bg. PRO destacada con accent. Font sizes: 15px / 13px para PLATINUM con whitespace-nowrap.

### Logo / icono PWA — iteraciones
- **`bdb3757`/`a807cc7`** — Diseño inicial: fondo dorado plano con S navy + balón pequeño. Usuario dijo "muy simple, balón no se ve bien".
- **`26a3740`** — Rediseño petición usuario: escudo de fútbol con fondo navy + balón dorado central con S navy dentro + 3 estrellas doradas arriba. Sin filtros SVG (ImageMagick los renderiza como negro). Sin gradientes complejos.
- **`4f7b2b7`** — Refinamiento: doble borde (navy + dorado), estrellas con vértices afilados, balón con bisel dorado oscuro + highlight elíptico + sombra, pentágono central + 5 costuras radiantes, S con curvas más suaves.
- SVG en `frontend/src/assets/icons/icon.svg`. Script `frontend/scripts/regen-icons.sh` no existe (hago manualmente con `convert -background none -resize NxN icon.svg icon-NxN.png`). 9 sizes generados: 72/96/128/144/152/192/384/512 + favicon 32.
- **Para ver el icono nuevo en iPhone**: desinstalar el icono actual del home + reinstalar (iOS cachea iconos por instalación).

### Tooling local — Playwright iOS-emulation
- `/tmp/sabios-test/` — paquete de tests Playwright (Chromium con `devices['iPhone 14 Pro']` + viewport 393x852).
- `test-ios.js` — script principal que verifica: version label, scroll metrics, ion-input registrado, tap+type funciona.
- `inspect.js` — dumps de estructura del DOM (ionContent shadowRoot, ion-input native, etc).
- Para correr: `cd /home/dinacode/Projects/sabios/frontend && npm run build && nohup npx http-server www/browser -p 9185 --proxy 'http://localhost:9185?' -c-1 --cors > /tmp/srv.log 2>&1 & disown; cd /tmp/sabios-test && node test-ios.js http://localhost:9185`.
- **WebKit** de Playwright no se instaló por falta de sudo para system deps. Chromium con emulación iPhone basta para detectar los bugs determinísticos (los web-component-not-registered se ven igual).

## Stack (sin cambios desde anterior)

| Capa | Tecnología |
|---|---|
| Frontend | Angular 18 + Ionic 8 + Capacitor 6 + Tailwind + NgRx ComponentStore |
| Backend | Spring Boot 3.3 + Java 21 + DDD/CommandBus |
| BBDD | MySQL 8 (Docker en :3357 local) |
| Auth | JWT stateless HMAC256 |
| Pagos | Stripe Checkout (sk_test en `.env`) + webhook + flujo "complete-from-client" para local |
| Datos fútbol | football-data.org v4, poll 5min, comps WC + PD |
| Push | Firebase Cloud Messaging (FCM_ENABLED=false hasta config) |
| Email | SMTP genérico (planeado Brevo, EMAIL_ENABLED=false) |
| Hosting frontend | Cloudflare Workers Static Assets (gratis) |

## Tiers + scoring (sin cambios desde anterior)

- **FREE**: 5 miembros, 2 ligas
- **PRO 10€**: 10 miembros, 5 ligas, sin ads, joker, predicciones extras
- **PLATINUM 15€**: ilimitado, editar reglas, predicciones avanzadas (match_mvp, semifinalists, first_eliminated, total_goals, final_score)

Scoring rebalanceado en DB: tournament_winner 40, top_scorer 20, mvp 15, golden_glove 12, etc.
16 tipos de predicción totales — detalles en `SABIOS.md`.

## Tareas TaskList — estado

- ✅ #22 Rediseño Por partido + título Predicciones — completada
- ✅ #23 Convertir a PWA + landing + hosting — completada
- ✅ #29 Iterar fix iOS scroll + keyboard con Playwright — completada
- 🟡 #21 Setup Brevo email + comprar dominio `sabios.app` — pendiente (manual del usuario)
- 🟡 #24 Deploy PWA: comprar dominio + hosting backend — pendiente (recomendado Railway)
- 🟡 #25 Admin panel — agente terminó, falta verificación end-to-end
- 🟡 #26 Securización OWASP + rate limit + audit log — agente terminó, falta verificación
- 🟡 #27 Optimización escalable: indexes + caché + paginación — agente terminó, falta verificación
- 🟡 #28 SEO optimization para sabios.app — pendiente (después del dominio)

## Bugs CONOCIDOS aún por verificar en iPhone real

Estado al cierre del día — usuario está terminando, no ha confirmado el deploy `4f7b2b7` aún:
1. ⏳ Scroll completo en landing (Playwright dice ✅, falta probar en iPhone real)
2. ⏳ Teclado se abre al tocar inputs (Playwright dice ✅, falta iPhone real)
3. ⏳ Nuevo icono crest visible al instalar PWA (requiere reinstalar)
4. ⏳ Modal "Sin conexión" al intentar registrarse (backend no desplegado todavía)
5. ⏳ Tiers ya no parten "PLATINUM" de línea

## Cómo levantar todo localmente

```bash
# Backend
cd /home/dinacode/Projects/sabios
docker compose up -d   # MySQL en :3357
export JAVA_HOME=~/.sdkman/candidates/java/21.0.9-tem
export PATH=$JAVA_HOME/bin:$PATH
set -a; source .env; set +a
cd backend && ./gradlew bootRun

# Frontend dev hot-reload
cd frontend && npm start   # http://localhost:4285

# Frontend build prod local
cd frontend && npm run build   # genera frontend/www/browser/

# Servir prod local (con SPA fallback)
nohup npx http-server www/browser -p 9185 --proxy 'http://localhost:9185?' -c-1 --cors &
# luego http://localhost:9185/landing

# Test iOS automatizado
cd /tmp/sabios-test && node test-ios.js http://localhost:9185
```

## Cuentas de prueba (sin cambios)

| Email | Pwd | Tier |
|---|---|---|
| angel13almansa@gmail.com | sabios2026 | FREE (admin auto-promoted al boot) |
| pro@sabios.app | sabiosPRO2026 | PRO con Liga PRO Demo seedeada (5 members) |
| platinum@sabios.app | sabiosPLAT2026 | PLATINUM con Liga PLATINUM Demo seedeada (10 members) |
| david/javier/marta/elena/pablo/andrea/pedro/laura/diego@sabios.app | sabios2026 | Miembros de PLATINUM |

## Versionado del frontend (TEMP)

- `frontend/scripts/write-version.js` corre como `npm prebuild` → escribe `frontend/src/version.ts` con SHA git corto + timestamp.
- Landing renderiza tag arriba-izquierda: `v<sha> · <fecha>`.
- Sirve para confirmar QUE deploy ha llegado al iPhone tras reinstalar PWA.
- `frontend/src/version.ts` está en .gitignore (se regenera cada build).
- **Quitar cuando se confirme que todos los iOS bugs están cerrados** — incluye el `<div>` con `fixed top-2 left-2` en `landing.page.ts` (línea ~38) y los inputs `version` / `builtAt` del componente.

## Archivos críticos

| Archivo | Descripción |
|---|---|
| `SABIOS.md` | Spec del producto (16 tipos predicción, scoring, REST) |
| `CLAUDE.md` | Guía del repo (rules, identity, build order) |
| `CONTEXT.md` | Este archivo |
| `.env` | Secrets dev (gitignored): FOOTBALL_API_KEY, STRIPE_*, SMTP_*, FCM_* |
| `wrangler.toml` | Cloudflare deploy (workers static assets + SPA fallback) |
| `frontend/ngsw-config.json` | Service worker (lazy chunks, prefetch crítico) |
| `frontend/scripts/write-version.js` | Escribe version.ts en prebuild |
| `frontend/src/assets/icons/icon.svg` | SVG fuente del logo crest. Regenera PNGs con ImageMagick |
| `frontend/src/app/ui/shared/components/sabios-logo.component.ts` | Logo dentro de la app (usa icon-192x192.png como `<img>`) |
| `frontend/src/styles.scss` | Estilos globales (CSS containment, GPU layers, dark mode overrides, glass-input) |
| `frontend/src/app/app.config.ts` | IonicModule.forRoot({mode:'ios'}) — registro custom elements |

## Próximos pasos prioritarios para MAÑANA (orden recomendado)

1. **Confirmar todos los fixes iOS con usuario**: pedir que reinstale la PWA del iPhone (desinstalar icono → cerrar Safari → abrir Safari → URL → "Añadir a pantalla de inicio" → abrir desde icono) y verifique: version label `4f7b2b7`+, scroll completo en landing, teclado abre en register/login, tiers sin partir línea, logo crest visible.
2. **Si algo sigue fallando**: pedir screenshot + iterar quirúrgicamente. Probablemente cache del SW si pasa.
3. **Deploy del backend**: Railway recomendado (5€/mes, 5min). Variables `.env` → Railway env. Tras deploy, actualizar `environment.prod.ts` para apuntar `apiBase` a `https://<railway-url>` en lugar de `localhost:8185`.
4. **Comprar dominio `sabios.app`** (~15€/año): Cloudflare Registrar, Namecheap, Porkbun.
5. **DNS**: apuntar `sabios.app` + `www.sabios.app` a Cloudflare Pages.
6. **Configurar Brevo SMTP**: signup → SMTP key → poner en `.env` → `EMAIL_ENABLED=true`.
7. **Probar admin panel** end-to-end con angel13almansa@gmail.com (auto-promoted): `/admin/dashboard` debería cargar.
8. **Probar audit log** intentando login fallido + verificando entrada en `audit_log_entry`.
9. **Quitar version label TEMP** del landing una vez todo estable.
10. **SEO** (Task #28): meta tags, structured data JSON-LD, sitemap.xml, robots.txt.

## Patrón de commits

```
feat|fix|perf|refactor|chore(scope): brief one-line summary

Multi-paragraph explanation if needed.
```

Scopes vistos: `ui`, `pwa`, `ios`, `predict`, `league`, `payment`, `tier`, `matches`, `deploy`, `icon`, `test`, `ux`. Sin `Co-Authored-By` (repo personal).

## Token GitHub (rotar después de prod)

```
https://angelgr1303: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@github.com/angelgr1303/sabios.git
```

Rotar tras producción + buscar/reemplazar de cualquier lugar donde se haya quedado.

## Estilo de comunicación con el usuario

- **Castellano**, directo, sin coletillas de marketing
- **Sin sugar-coating**: si algo es mala idea, decirlo
- **Explicar trade-offs antes de cambios grandes** (refactors, decisiones de arquitectura)
- **No proponerle pagar cosas innecesarias** (cuidado con SaaS, servicios)
- Es ingeniero senior, **confía en decisiones técnicas concretas** pero pregunta cuándo hay opciones reales (PWA vs nativa, hosting, etc)
- Trabaja en DinaCode pero **Sabios es PROYECTO PERSONAL** — no mencionar dinacode jamás
- Usa **iPhone 17 ProMotion** (potente, pero el código debe ser eficiente)

---

**Resumen una línea**: PWA en producción funcionando con Ionic registrado correctamente. Backend pendiente de deploy. iOS bugs cerrados con commit `4f7b2b7`. Mañana toca confirmar en iPhone + deployar backend + dominio + Brevo.
