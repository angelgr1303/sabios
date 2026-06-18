# Diseño — Predicciones de eliminatoria: prórroga y penaltis (Mundial)

Fecha: 2026-06-18 · Rama: `feature/wc-extra-time-penalties` (off `main`)

## Objetivo

Feature de pago (PRO/PLATINUM) **lanzable a mitad de torneo** (tras J1) que
incentive a las ligas FREE a subir de tier. En los **partidos de eliminatoria**
se añaden predicciones nuevas que se **auto-resuelven con el plan free de
football-data** (campo `score.duration`).

## Qué se añade

Predicciones nuevas, **solo en partidos de cuadro** (octavos→final + 3er puesto):

| Tipo | Tier | Pregunta | Payload | Puntos |
|------|------|----------|---------|--------|
| `match_extra_time` | PRO+ | ¿Habrá prórroga? (sí/no) | `{matchId, willHappen}` | 3 |
| `match_penalty_shootout` | PLATINUM | ¿Habrá penaltis? (sí/no) | `{matchId, willHappen}` | 3 |
| `match_extra_time_winner` | PLATINUM | ¿Quién gana en la prórroga? | `{matchId, teamId}` | 6 |
| `match_penalty_winner` | PLATINUM | ¿Quién gana en los penaltis? | `{matchId, teamId}` | 6 |

- Bloqueo al saque (como `match_exact`). Solo puntos. Joker aplica.
- Acierto sí/no es **simétrico** (acertar "no" puntúa igual que "sí").
- Los de ganador exigen acertar el escenario **y** el equipo → valen el doble.

## Resolución (auto, plan free)

`score.duration` ∈ `REGULAR` / `EXTRA_TIME` / `PENALTY_SHOOTOUT` (dato estándar
del marcador, incluido en el free tier).
- prórroga = duration ∈ {EXTRA_TIME, PENALTY_SHOOTOUT}
- penaltis = duration == PENALTY_SHOOTOUT
- ganador prórroga = duration == EXTRA_TIME **y** winner == equipo
- ganador penaltis = duration == PENALTY_SHOOTOUT **y** winner == equipo

Fallback admin: `Match.resolve(..., duration)` permite fijarlo a mano si el
proveedor no lo reportara (caso raro).

## Cambio de regla justo (eliminatorias)

El marcador que se puntúa en `match_exact` de eliminatoria pasa a ser el de los
**90 minutos** (`score.regularTime`), **sin** prórroga ni penaltis. El ganador
real (quien avanza) se guarda aparte en `winnerTeamId` (vía `score.winner`).
Esto da sentido a apostar prórroga/penaltis por separado. Fase de grupos: sin
cambios (no hay `regularTime`). Se muestra un cartelito "cuenta solo los 90'".

Efecto colateral arreglado: antes un partido empatado tras 90' que se decidía en
penaltis **no llegaba a `finished`** (no había ganador derivable). Ahora el hint
`score.winner` lo resuelve.

## Toca (resumen)

- **Ingesta**: `FootballDataMatch` (+regularTime/duration/winner), `FootballDataHttpClient`
  (parseo + `mapDuration`), `SyncMatchesHandler` (marcador 90' + ganador por hint).
- **Dominio match**: `Match` (+`result_duration`, constantes, `finish`/`resolve`),
  `FinishMatch`/`ResolveMatchData` (+duration), admin `ResolveMatch` chain.
- **Predicción**: `PredictionType` (4 tipos), 4 payloads + sealed + dispatch,
  `MatchSnapshot` (+duration/+winnerTeamId) + adapter, `ScoringService` (4 métodos
  + claves), `SeedScoringRulesHandler` (4 defaults), `ScorePredictionsForMatchHandler`
  (4 ramas), `PlacePredictionHandler` (match-bound + solo-knockout).
- **Frontend**: `prediction.model.ts`, `predict.page.ts` (UI sí/no + picker equipo,
  cartelito 90', gating), `match.page.ts` (teaser + CTA eliminatoria), `es.ts`.

## Deploy

1. `ALTER TABLE match_ ADD COLUMN result_duration VARCHAR(20) NULL;`
2. Las 4 reglas de puntuación se siembran solas (idempotente) al arrancar.
3. Bump de versión frontend antes del deploy.

## NO automático (heredado)

Cartulinas, MVP y goleador siguen **resolviéndose por admin** (el free tier no los
da). Esta feature NO cambia eso. Lo nuevo (90', prórroga, penaltis, ganadores) sí
es automático.

## Verificación

- `./gradlew compileJava` ✅ · `npm run build` ✅.
- Suite de tests backend de `main` rota **de antes** (deuda preexistente); no
  ejecutable. Verificado por compilación + revisión de lógica.
