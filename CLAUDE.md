# CLAUDE.md — Sabios

Guidance for Claude Code (and agents) working on **Sabios**, a World Cup 2026 porra app.

## Read these BEFORE writing any code

1. [SABIOS.md](./SABIOS.md) — **Domain spec, scoring rules, REST surface, build order.** Source of truth.
2. [RULES.md](./RULES.md) — MUST / MUST NOT rules inherited from the skeleton (DDD, Command Bus, value objects, frontend conventions).
3. [ARCHITECTURE.md](./ARCHITECTURE.md) — Layered diagram and data flows.
4. [docs/patterns.md](./docs/patterns.md) — Full code patterns with examples.
5. [docs/backend.md](./docs/backend.md) and [docs/frontend.md](./docs/frontend.md) — Conventions in depth.

## Stack

- **Frontend**: Angular 18 + Ionic 8 + Capacitor 6 (iOS + Android, no web). Standalone components, NgRx Component Store, Tailwind.
- **Backend**: Spring Boot 3.3 + Java 21 + MySQL 8 + DDD/CommandBus.
- **Auth**: stateless JWT (HMAC256). User registers/logs in via `/api/v1/auth/*`.
- **Payments**: Stripe Checkout (single one-time price per league). Webhook activates entitlement.
- **Match data**: football-data.org free tier (`competition=WC`), polled every 5 minutes by `@Scheduled`.

## Java package layout

- Root package: `app.sabios`
- Backend tree: `backend/src/main/java/app/sabios/{core,api,shared}/...`
- The skeleton's example feature lives at `core/domain/model/example/` and `application/command/example/`. **Use it as a reference**; delete it once the real features are stable.

## Build order (per [SABIOS.md](./SABIOS.md#build-order))

1. `user/` — auth + profile.
2. `tournament/` + `ingestion/` — read-mostly + football-data adapter.
3. `league/` + `entitlement/`.
4. `prediction/` + scoring engine.
5. `payment/` — Stripe.

Each bounded context is independently testable; agents may build them in parallel as long as they obey SABIOS.md contracts.

## Identity / git

- Author for this repo: `Angel Garcia <angel13almansa@gmail.com>` (set per-repo, never globally).
- **Never** use the string `dinacode` anywhere in code, configs, commits, container names, or comments.
- Bundle ID / Capacitor appId: `app.sabios`.

## Golden rules (skeleton inheritance — never break)

1. Never import from `app/` into `domain/` (frontend).
2. All backend mutations go through `CommandBus.handle(command)`.
3. Controllers are thin: one line, `return bus.handle(request.toCommand());`.
4. Business logic lives in **aggregates**, not handlers, repositories, or controllers.
5. Value objects use `@Embeddable` + `String` constants. **Never** Java enums.
6. Frontend models use string literal unions. **Never** TypeScript enums.
7. All frontend services are `@Injectable({ providedIn: 'root' })`.
8. All stores extend `ComponentStore<T>` (NgRx Component Store).
9. Side effects: `@TransactionalEventListener(phase = AFTER_COMMIT)`.
10. Never call `bus.handle()` from inside a handler — use domain events.

## Development commands

### Frontend
```bash
cd frontend
npm install
npm start                # http://localhost:4285
npm run build            # production
npm run sync:ios         # build + cap sync ios
npm run sync:android     # build + cap sync android
```

### Backend
```bash
cd backend
make docker-up           # MySQL on 3357 (requires Docker)
./gradlew bootRun        # http://localhost:8185
./gradlew test
```
> **Mac sin Docker:** `make docker-up` solo levanta MySQL. Para arrancar en local
> sin Docker (MySQL nativo de Homebrew en :3357 + Java 21), ver
> [backend/LOCAL-MAC.md](./backend/LOCAL-MAC.md). No afecta a prod (Docker corre
> en el servidor; desde local solo `git push` a `main`).

## Commit conventions

Conventional commits, scoped by feature:
- `feat(league): add invite code generation`
- `fix(prediction): correct score for exact-result ties`
- `refactor(scoring): extract rule loader`
- `test(prediction): cover lock-time edge cases`

Commits are authored by `Angel Garcia <angel13almansa@gmail.com>` only.

## When you are unsure

Re-read [SABIOS.md](./SABIOS.md). If still unsure, ask before deviating.
