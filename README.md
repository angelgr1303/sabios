# Sabios

> Porra del Mundial 2026 — *demuestra quién es el sabio del fútbol.*

A mobile (iOS + Android) app where friends create a private league and predict the FIFA World Cup 2026: group winners, top scorer, exact scores, tournament winner — all weighted and scored automatically.

## Status

Work in progress. See [`SABIOS.md`](./SABIOS.md) for the full domain spec and build plan.

## Stack

- **Mobile**: Angular 18 + Ionic 8 + Capacitor 6 → native iOS + Android.
- **Backend**: Spring Boot 3.3 + Java 21 + MySQL 8 (DDD + CommandBus).
- **Auth**: stateless JWT.
- **Payments**: Stripe Checkout (one-time per league).
- **Data**: football-data.org polled every 5 min during the tournament.

## Quick start

```bash
# Backend
cd backend
make docker-up
./gradlew bootRun

# Frontend
cd frontend
npm install
npm start
```

Configuration is read from environment variables — see [`.env.example`](./.env.example).

## Docs

- [`SABIOS.md`](./SABIOS.md) — domain spec, scoring, REST surface, build order.
- [`CLAUDE.md`](./CLAUDE.md) — guidance for AI agents working on the codebase.
- [`ARCHITECTURE.md`](./ARCHITECTURE.md) — layered architecture diagram.
- [`RULES.md`](./RULES.md) — MUST/MUST NOT inherited from the skeleton.
- [`docs/`](./docs/) — backend, frontend, patterns deep-dives.
