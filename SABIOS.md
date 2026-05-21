# Sabios — Domain spec & build plan

> **Single source of truth for all agents working on this project.**
> Read this before doing anything. Every agent must obey [`RULES.md`](./RULES.md) and the patterns in [`docs/patterns.md`](./docs/patterns.md). When in doubt, model after `core/domain/model/example/Example.java` and `api/infrastructure/controller/v1/admin/ExampleAdminController.java`.

## Product

**Sabios** — porra (sweepstakes) for the FIFA World Cup 2026. Users create a private league with friends, make predictions across the tournament, and compete on a weighted leaderboard. Premium ("Liga PRO") is a one-time per-league purchase that unlocks larger groups, advanced predictions, no ads, and customization. **No real-money betting** — premium is for app features, not stakes.

### Store name

- Apple App Store / Google Play: `Sabios — Porra del Mundial 2026`
- Bundle ID / appId: `app.sabios`
- Tagline: *"Demuestra quién es el sabio del fútbol."*

### Brand colors (Tailwind theme)

| Token | Value | Use |
|---|---|---|
| `sabios-primary` | `#0b1d3a` | Deep navy — primary background, headers |
| `sabios-accent` | `#f4c95d` | Gold — CTAs, highlights, PRO badge |
| `sabios-success` | `#1f9d55` | Win / correct prediction |
| `sabios-danger` | `#dc2626` | Wrong / locked |
| `sabios-muted` | `#94a3b8` | Secondary text |
| `sabios-card` | `#ffffff` | Card background |
| `sabios-bg` | `#f5f7fb` | Page background |

---

## Feature matrix

### Free tier
- Up to **8 members** per league.
- Predictions: **Group winners (1st, 2nd)**, **Tournament winner**, **Top scorer (Pichichi)**, **Exact score for each match**.
- Basic leaderboard.
- Push notifications for match start / prediction lock.

### Liga PRO (one-time payment, ~€7 per league, paid by admin)
- Up to **50 members**.
- All free predictions **plus**:
  - **Tournament MVP** (Balón de Oro)
  - **Best goalkeeper** (Yashin / Zamora)
  - **Revelation team**
  - **Top assister**
  - **2nd & 3rd top scorers** (podium)
  - **Match MVP** (per knockout match)
- **Joker comodín**: one prediction per matchday with 2× points (admin assigns or each member picks).
- **Advanced stats**: hit-rate per category, head-to-head, who-beats-who.
- **Custom league**: name, crest emoji, banner color, motto.
- **No ads**.
- **VIP push**: reminder 30 min before lock.

The pricing tier is configurable in `application.properties` (`app.tier.*`). Code must read from there, never hardcode the price or the member cap.

---

## Domain model

UUID v4 string IDs everywhere (length 36). Every aggregate extends `AggregateRoot`. Every value-object enum uses `@Embeddable` with `String` constants.

### Bounded contexts

```
core/
├── user/             # Authentication, profile
├── tournament/       # Read-mostly: teams, players, matches, groups (sourced from football-data.org)
├── league/           # User-created peñas, members, invitations
├── prediction/       # User predictions + scoring per league
├── entitlement/      # Free vs PRO per league
└── ingestion/        # Football-data.org adapter + scheduled poller

payment/              # Stripe Checkout + webhook
```

Cross-context communication is **only via domain events**, never direct calls.

### Aggregates

#### `User` (`core/user/`)
- `id`, `email`, `passwordHash` (BCrypt), `displayName`, `avatarUrl?`
- `createdAt`, `updatedAt`, `version`
- `roles`: defaults to `["ROLE_USER"]`. Admins are seeded by SQL.
- Events: `UserRegistered`, `UserDisplayNameUpdated`, `UserAvatarUpdated`.

#### `Tournament` (`core/tournament/`)
- Singleton for the WC 2026. `id`, `externalId` (football-data ID), `name`, `startDate`, `endDate`, `currentStage` (`group`, `round_of_16`, `quarter`, `semi`, `final`, `finished`).
- One per app instance. Created via `bootstrap` listener on first poll.

#### `Team` (`core/tournament/`)
- `id`, `externalId`, `code` (3-letter FIFA: `ESP`, `BRA`...), `name`, `crestUrl`, `group` (`A`...`H`), `tournamentId`.
- Read-mostly. Populated by ingestion.

#### `Player` (`core/tournament/`)
- `id`, `externalId`, `name`, `position`, `teamId`, `tournamentGoals` (running count), `tournamentAssists`.
- Updated by ingestion as matches complete.

#### `Match` (`core/tournament/`)
- `id`, `externalId`, `matchday` (1, 2, 3 in group; or `R16-1`, `QF-1`...), `stage` (string VO), `homeTeamId`, `awayTeamId`, `homeGoals?`, `awayGoals?`, `kickoffAt`, `status` (`scheduled`, `live`, `finished`, `postponed`, `cancelled`), `winnerTeamId?` (after knockouts).
- Events: `MatchScheduled`, `MatchKickedOff`, `MatchFinished`, `MatchPostponed`.

#### `MatchEvent` (`core/tournament/`)
- `id`, `matchId`, `minute`, `type` (`goal`, `own_goal`, `penalty`, `yellow`, `red`, `assist`), `playerId?`.
- Used to compute top scorer and bonus predictions.

#### `League` (`core/league/`)
- `id`, `name`, `ownerUserId`, `inviteCode` (6 uppercase alphanumeric, unique), `tier` (`free`|`pro`, VO), `maxMembers`, `crestEmoji?`, `bannerColor?`, `motto?`, `createdAt`.
- `maxMembers` derives from tier when tier changes (`8` or `50`).
- Events: `LeagueCreated`, `LeagueRenamed`, `LeagueUpgradedToPro`, `LeagueCustomized`.

#### `Membership` (`core/league/`)
- `id`, `leagueId`, `userId`, `joinedAt`, `role` (`owner`|`member`, VO), `status` (`active`|`left`|`kicked`, VO).
- One per `(leagueId, userId)`, enforced at DB level.
- Events: `MemberJoinedLeague`, `MemberLeftLeague`, `MemberKickedFromLeague`.

#### `Prediction` (`core/prediction/`)
Polymorphic by `type`:
- `match_exact` — `matchId`, `homeGoals`, `awayGoals`
- `group_winner` — `groupKey` (`A`...`H`), `firstTeamId`, `secondTeamId`
- `tournament_winner` — `teamId`
- `top_scorer` — `playerId`
- `final_matchup` — `teamAId`, `teamBId` (order-independent)
- `top_scorer_team` — `teamId` (team of the Pichichi)
- `mvp` — `playerId` (PRO only)
- `golden_glove` — `playerId` (PRO only)
- `revelation_team` — `teamId` (PRO only)
- `top_assister` — `playerId` (PRO only)
- `match_mvp` — `matchId`, `playerId` (PRO only, knockouts)
- `group_third` — `groupKey` (`A`...`H`), `teamId` (PRO/PLATINUM only)
- `semifinalists` — `teamIds[4]` (PRO/PLATINUM only, order-independent)
- `first_eliminated` — `teamId` (PRO/PLATINUM only — first team mathematically out of group stage)
- `total_tournament_goals` — `total` (PRO/PLATINUM only — tiered scoring)
- `final_score` — `homeGoals`, `awayGoals` (PLATINUM only — order matches actual final)

Each prediction belongs to **(userId, leagueId)** and is locked once its predict-by deadline has passed. Implementation: separate aggregate per type OR a single `Prediction` aggregate with a `type` VO + a JSON payload column. **Use the single-aggregate approach** with `@Type(JsonType.class)` for the payload — simpler. (Add `hypersistence-utils-hibernate-63` if needed, or store payload as raw JSON `String`.)

- Events: `PredictionPlaced`, `PredictionUpdated`, `PredictionScored`.

#### `Entitlement` (`core/entitlement/`)
- `id`, `leagueId`, `tier` (`free`|`pro`), `stripeCheckoutSessionId?`, `purchasedAt?`, `purchasedByUserId?`.
- One per league. Default tier is `free`. Upgrade is a domain event from `payment/` context.
- Events: `EntitlementUpgradedToPro`.

#### Read models (queries / projections)

- `LeaderboardEntry(leagueId, userId, displayName, points, position, lastDelta)` — recomputed on `PredictionScored`.
- `LeagueSummary(leagueId, name, tier, memberCount, ownerName, crestEmoji)` — for home tab.
- `MatchView`, `TeamView`, `PlayerView` — for client.

---

## Scoring rules (weighted)

Stored in a DB table `scoring_rule(rule_key, points)` so they can be tuned without redeploy. Defaults seeded on bootstrap:

| Rule key | Points |
|---|---|
| `match_exact_score` | 5 |
| `match_winner_only` | 2 (correct outcome wrong score) |
| `match_draw_only` | 2 |
| `group_winner_1st_correct` | 4 |
| `group_winner_2nd_correct` | 3 |
| `group_winner_3rd_correct` | 2 (PRO/PLATINUM only — `group_third` predictions) |
| `group_winner_both_correct` | +3 bonus (so 4+3+3=10) |
| `tournament_winner` | 25 |
| `top_scorer` | 15 |
| `mvp` (PRO) | 10 |
| `golden_glove` (PRO) | 10 |
| `revelation_team` (PRO) | 8 |
| `top_assister` (PRO) | 8 |
| `match_mvp` (PRO, knockouts) | 5 |
| `joker_multiplier` (PRO) | ×2 on the chosen prediction |
| `final_matchup_match` | 12 (both finalists correct, any order) |
| `top_scorer_team_match` | 6 (team of the actual Pichichi) |
| `semifinalist_correct` (PRO/PLATINUM) | 4 per correct semi-finalist (max 16) |
| `first_eliminated_match` (PRO/PLATINUM) | 8 |
| `total_goals_exact` (PRO/PLATINUM) | 10 |
| `total_goals_within_5` (PRO/PLATINUM) | 5 (|diff| ≤ 5) |
| `total_goals_within_10` (PRO/PLATINUM) | 2 (|diff| ≤ 10) |
| `final_score_exact` (PLATINUM) | 30 |

Scoring is computed by a `ScoringService` in `core/prediction/application/`. Triggered by:
- `@TransactionalEventListener(AFTER_COMMIT)` on `MatchFinished` → score all `match_exact` predictions for that match.
- `@TransactionalEventListener(AFTER_COMMIT)` on `TournamentStageEntered("finished")` → score tournament-level predictions (winner, top scorer, etc.).
- Manual recompute endpoint `/api/v1/admin/scoring/recompute/{leagueId}` for rescues.

---

## Prediction lock deadlines

- `match_exact`: locks at `match.kickoffAt`.
- `group_winner`: locks at the kickoff of the **first match** of that group's matchday 1.
- `tournament_winner`, `top_scorer`, `mvp`, `golden_glove`, `revelation_team`, `top_assister`: lock at the kickoff of the **first match of the tournament**.
- `match_mvp` (knockouts): locks at match kickoff.

`Prediction.update()` must throw `PredictionLockedException` if past the lock time. Use `Clock` injected as a Spring bean so tests can fake time.

---

## REST API surface

All under `/api/v1`. Mirrors the role-based prefix pattern.

### `/auth` (permitAll)
- `POST /auth/register` `{email, password, displayName}` → `{accessToken, refreshToken, user}`
- `POST /auth/login` `{email, password}` → `{accessToken, refreshToken, user}`
- `POST /auth/refresh` `{refreshToken}` → `{accessToken, refreshToken}`
- `POST /auth/logout` (authenticated) → 204

### `/public`
- `GET /public/tournament` → current tournament summary + groups + matches
- `GET /public/teams` → all teams
- `GET /public/players` → all players (paginated)
- `GET /public/matches` → all matches (filterable by `matchday`, `stage`)

### `/user/me`
- `GET /user/me` → SessionUser + profile
- `POST /user/me/display-name` `{displayName}`
- `POST /user/me/avatar` (multipart)
- `POST /user/me/change-password` `{oldPassword, newPassword}`

### `/user/leagues`
- `GET /user/leagues` → leagues I'm a member of (with summary)
- `POST /user/leagues/create` `{id, name, crestEmoji?, bannerColor?}`
- `POST /user/leagues/join` `{inviteCode}`
- `POST /user/leagues/{id}/rename` `{name}`
- `POST /user/leagues/{id}/customize` `{crestEmoji?, bannerColor?, motto?}` (PRO only)
- `POST /user/leagues/{id}/leave`
- `POST /user/leagues/{id}/kick/{memberId}` (owner only)
- `GET /user/leagues/{id}` → league detail (members, entitlement, my predictions)
- `GET /user/leagues/{id}/leaderboard`

### `/user/predictions`
- `GET /user/predictions/{leagueId}` → my predictions in that league, grouped by type
- `POST /user/predictions/place` `{id, leagueId, type, payload}` (creates or updates)
- `POST /user/predictions/joker/{leagueId}` `{predictionId}` (PRO only)

### `/user/premium`
- `POST /user/premium/checkout/{leagueId}` → `{checkoutUrl}` (creates Stripe Checkout session)
- `GET /user/premium/entitlement/{leagueId}` → `{tier, purchasedAt?, purchasedByUserId?}`

### `/webhook/stripe` (permitAll, verified by signature)
- `POST /webhook/stripe` → handles `checkout.session.completed` → emits `EntitlementUpgradedToPro` domain event

### `/admin`
- `POST /admin/scoring/recompute/{leagueId}`
- `POST /admin/tournament/sync-now` → triggers ingestion immediately
- `GET /admin/leagues` → list all
- `POST /admin/users/{id}/promote` → grant ROLE_ADMIN

---

## Frontend page list

All under Ionic + standalone components.

### Anonymous
- `/landing` — splash with login/register CTA
- `/auth/login`
- `/auth/register`

### Authenticated (user)
- `/home` — bottom-tab shell with: **Mis ligas**, **Matches**, **Yo**
- `/leagues/create` — wizard (name → emoji → color → review)
- `/leagues/join` — input invite code
- `/leagues/:id` — tabs: **Leaderboard** | **Predicciones** | **Partidos** | **Miembros**
- `/leagues/:id/predict/:type` — wizard per prediction type
- `/leagues/:id/upgrade` — Liga PRO upsell + Stripe checkout
- `/matches/:id` — match detail (live score, events, who picked what after lock)
- `/me` — profile, settings, logout

Use deeplinks `sabios://join/{inviteCode}` for invitations.

---

## Football-data.org integration

Free tier: https://www.football-data.org/documentation/api

- Competition code `WC` = FIFA World Cup.
- Header: `X-Auth-Token: <FOOTBALL_API_KEY>`
- Rate limit: 10 calls/minute on free tier.

### Endpoints we use
- `GET /v4/competitions/WC` — tournament metadata
- `GET /v4/competitions/WC/teams` — all 32 teams
- `GET /v4/competitions/WC/matches` — all matches with `score`, `status`, `utcDate`, `stage`
- `GET /v4/competitions/WC/scorers` — top scorers
- `GET /v4/matches/{id}` — single match (for live updates)

### Adapter

```
core/ingestion/
├── application/
│   ├── SyncTournamentHandler.java       (handles SyncTournament command)
│   ├── SyncMatchesHandler.java
│   └── SyncScorersHandler.java
├── domain/
│   ├── FootballDataProvider.java        (interface)
│   └── ingest event classes
└── infrastructure/
    ├── FootballDataHttpClient.java      (implements FootballDataProvider, uses RestClient)
    └── schedule/IngestionScheduler.java (@Scheduled every 5 min during tournament)
```

The scheduler fires `bus.handle(new SyncMatches())`. The handler diffs against current state and emits `MatchFinished`, `MatchKickedOff`, etc. as appropriate. **Scoring listens to those events** — no direct coupling.

---

## Stripe integration

- Use Stripe Java SDK.
- Pricing: a single `Price` configured in Stripe with `app.stripe.price-id-pro`.
- `POST /user/premium/checkout/{leagueId}`:
  - Creates `Session` with `mode=payment`, `line_items=[{price, quantity:1}]`, `client_reference_id=leagueId`, `metadata={userId, leagueId}`.
  - Returns `session.url`. Mobile app opens it via `@capacitor/browser`.
- `POST /webhook/stripe`:
  - Verifies signature with `Webhook.constructEvent(payload, sigHeader, secret)`.
  - On `checkout.session.completed`: `bus.handle(new UpgradeLeagueToPro(leagueId, userId, sessionId))`.
- Capacitor returns to app via universal deeplink (`sabios://premium/success?leagueId=...`).

---

## Database conventions

- Snake_case table & column names. Hibernate naming strategy already configured in `CoreHibernateConfiguration`.
- Every aggregate gets its own table, e.g. `league`, `membership`, `prediction`, `match`, `team`, `player`, `tournament`, `entitlement`, `app_user`.
- Indices: invite_code (unique), `(league_id, user_id)` on membership (unique), `(league_id, user_id, type, target_id)` on prediction (composite), `match.kickoff_at`, `match.status`.
- Use `app.hibernate.hbm2ddl=update` in dev, `validate` in prod. Provide SQL migrations as `src/main/resources/db/migration/V1__init.sql` if Flyway is added later (not required for MVP).

---

## Conventions reminders

- Java enums **never**. Always `@Embeddable` + String constants. See `ExampleStatus.java`.
- TypeScript enums **never**. Use string literal unions + `const` maps.
- All backend mutations go through `CommandBus.handle(command)`. Controllers are one-liners.
- All frontend state goes through NgRx Component Stores. API services drive store updates.
- Event listeners use `@TransactionalEventListener(AFTER_COMMIT)`. Never `@EventListener` alone for side effects.

## Build order (dependencies between contexts)

1. `user/` (auth foundation)
2. `tournament/` + `ingestion/` (read-mostly, depended on by predictions)
3. `league/` + `entitlement/` (depends on user)
4. `prediction/` (depends on user + league + tournament)
5. `payment/` (depends on entitlement)

Each context is independently testable. Spawn one agent per context.

## Out of scope (do not build)

- Chat / messaging
- Achievements / badges (beyond PRO badge)
- Multi-tournament support
- Social feed
- Anything not required by the MVP feature matrix
