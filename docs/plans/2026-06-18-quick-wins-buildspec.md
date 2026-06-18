# Quick-wins build-spec — paso a liga (2026-06-18)

Contrato de coordinación para el desarrollo en agent-teams del **primer empuje (quick wins)**
del roadmap de `2026-06-18-paso-a-liga-design.md`. Alcance fijado con el usuario:
**solo quick wins**; UX = **reestructura moderada** (nuevas pantallas/sub-flujos donde haga
falta, manteniendo el shell de 4 tabs y la identidad visual). Modo en vivo y tramos/ranking
semanal quedan FUERA de este empuje.

Restricciones transversales:
- PWA + Stripe para coins (no IAP). No acoplar flujos a APIs solo-web (posible nativo futuro).
- Nada canjeable por dinero (fuera de DGOJ). Ver `legal-payments-stance`.
- Toda mutación por `CommandBus.handle`. Lógica en agregados. VOs `@Embeddable`+String (no enums).
- Cada columna nueva con `columnDefinition` default legacy (hbm2ddl=update). Puertos cross-BC fail-closed.
- Frontend DEBE espejar locks del backend (`lock.helper.ts`).
- WC intacto byte a byte: todo lo nuevo es PD/CL (`league`/`league_ko`) o coins-enabled.

---

## Quick wins de este empuje

1. **Props de temporada**: máximo asistente liga, primer entrenador destituido, MVP del mes.
   + resolución/cómputo genérico de globals de temporada (también cubre los league_* ya
   declarados pero sin scoring — TODO heredado).
2. **Power-ups nuevos**: doble-o-nada (mvp/amarillas/goleador), espía. (Repesca por partido
   YA existe en backend → solo frontend.)
3. **Economía**: coins por puesto de jornada (top-3, puntos×monedas) + racha de predicción.

---

## CONTRATOS COMPARTIDOS (definidos aquí; los agentes los implementan a esta firma exacta)

Estas son las únicas dependencias entre bounded contexts. Cada agente programa CONTRA estas
firmas, no contra el código del otro.

### C1 — Evento `MatchdayScored` (lo emite prediction BC; lo consume wallet BC)
`core/prediction/domain/event/MatchdayScored.java`, `extends DomainEvent<Command>`.
Campos: `String competitionCode`, `String matchday`.
Se publica cuando **todos** los matches de `(competitionCode, matchday)` están FINISHED+scored.
Punto de emisión: al final de `ScorePredictionsForMatchHandler`, tras puntuar un match, comprobar
si la jornada quedó completa (todos sus matches finished) y, si sí, publicar una sola vez.
Idempotencia aguas abajo vía ledger ref (no del evento).

### C2 — Query leaderboard por jornada (prediction BC provee; wallet BC consume)
En `core/prediction/application/query/`, un puerto/clase:
`List<MatchdayLeaderboardEntry> matchdayLeaderboard(String leagueId, String competitionCode, String matchday)`.
`MatchdayLeaderboardEntry` = `{ String userId, int points, int position }` ordenado desc por puntos
de las predicciones ligadas a matches de esa jornada en esa liga (empates → misma posición o
desempate estable por userId; documentar).

### C3 — Puerto multiplicador de stake (prediction scoring define IFACE; powerup BC implementa)
`core/prediction/application/scoring/PredictionStakeMultiplierPort.java`:
```java
public interface PredictionStakeMultiplierPort {
    /** 2 si hay un doble-o-nada APPLIED sobre esta predicción; 1 si no. */
    int multiplierFor(String predictionId);
}
```
`ScoringService` multiplica los puntos de `match_mvp`/`match_cards`/`match_scorer` por este valor.
Solo afecta cuando los puntos > 0 (acierto → ×2). En fallo (0 pts) no hay efecto extra: las coins
ya se debitaron al activar. Implementación adaptador en `core/powerup/infrastructure` leyendo
`PowerUpUsageRepository` (double_or_nothing applied por targetPredictionId). Fail-closed → 1.

### C4 — Read-path espía (powerup BC provee query; api lo usa)
`PowerUpUsageRepository.findAppliedSpiesByActor(String actorUserId, List<String> predictionIds)`
→ devuelve los `PowerUpUsage` tipo `spy` APPLIED del actor sobre esas predicciones.
En `UserPredictionsController`, al construir el roster pre-reveal, si el solicitante tiene un espía
APPLIED sobre la predicción de un rival concreto, se revela ESE pick (homeGoals/awayGoals o payload)
solo a ese actor, aunque `revealed=false`. No rompe el reveal del resto.

### C5 — Puerto "ligas coin-enabled de una competición" (wallet BC)
`LeagueCoinsState.coinLeaguesForCompetition(String competitionCode) -> List<String> leagueIds`.
Adaptador en `core/wallet/infrastructure/LeagueCoinsStateAdapter` (consultando el repo de league).

---

## WAVE 1 — Backend BE-A (prediction/scoring + contratos compartidos). SECUENCIAL, primero.

Owner exclusivo de `core/prediction/**` y `api/.../admin` de scoring. Define C1, C2, C3-iface.

### A1. Props de temporada (tipos)
`PredictionType.java`:
- Añadir `COACH_SACKED = "coach_sacked"`, `MONTH_MVP = "month_mvp"` (constantes, factories, is*(), VALUES).
- `TOP_ASSISTER` ya existe → asegurarse de que entra en el set LEAGUE del catálogo.
- Tier: las tres son **PRO** (a `PRO_ONLY_TYPES`). `MONTH_MVP` usa `targetId` = clave de mes `"YYYY-MM"`.
`PredictionTypeCatalog.java`: añadir `TOP_ASSISTER`, `COACH_SACKED`, `MONTH_MVP` a `LEAGUE_TYPES`.

### A2. Scoring + resolución genérica de globals de temporada
- `ScoringService`: añadir métodos `scoreCoachSacked`, `scoreMonthMvp`, `scoreTopAssister`, y los
  `league_*` pendientes (winner/runner_up/third/europa/conference/relegation/table) con sus keys
  ya declaradas (líneas ~81-91). Reglas/keys nuevas: `K_COACH_SACKED` (15), `K_MONTH_MVP` (8/mes),
  `K_TOP_ASSISTER` (20). Registrar defaults en el seeder de ScoringRules.
- Resolución dirigida por admin (no hay datos de upstream para estos): nuevo comando+handler
  `ResolveSeasonPrediction(String competitionCode, String type, String targetId /*null salvo month_mvp*/, String correctPayloadJson)`
  que puntúa todas las predicciones `(type, targetId)` de las ligas de esa competición. Idempotente
  (markScored ya rechaza re-score). Endpoint admin `POST /api/v1/admin/scoring/resolve-season-prediction`.
- Validar payloads (rango/placement) como en `scoring-poison-payload-v0144` — nada de crashear el batch.

### A3. C1 + C2 (contratos)
- Crear `MatchdayScored` y emitirlo (ver C1).
- Implementar `matchdayLeaderboard(...)` (ver C2) en el read side.

### A4. C3 (interfaz)
- Crear `PredictionStakeMultiplierPort` y aplicarlo en `ScoringService` para mvp/cards/scorer.

**Verificación A**: `compileJava` verde. No tocar frontend.

---

## WAVE 2 — Backend BE-B (powerup) + BE-C (wallet). PARALELO, tras A verde.

### BE-B — owner exclusivo de `core/powerup/**` (+ el read-path espía en UserPredictionsController)
- `PowerUpType.java`: `DOUBLE_OR_NOTHING = "double_or_nothing"`, `SPY = "spy"` (+factories/is*).
- `CoinReason`: lo añade BE-C; BE-B usa los strings (`powerup_double_or_nothing`, `powerup_spy`).
- `PowerUpCostConfig` + properties: `app.powerup.cost.double-or-nothing` (50), `app.powerup.cost.spy` (40).
- **Doble-o-nada**: comando `ActivateDoubleOrNothing(id, userId, leagueId, targetPredictionId)`,
  handler con validaciones (coins-enabled, propia, match-level mvp/cards/scorer, no scored,
  `!window.matchKickedOff`), crea `PowerUpUsage` (reusar/añadir factory) → `PowerUpRequested`.
  En `OnPowerUpRequestedApply`: debita coste (stake) y marca applied. SIN mutación de payload.
  Implementar adaptador de **C3** (`PredictionStakeMultiplierPort`) leyendo double_or_nothing applied.
- **Espía**: comando `RevealRivalPick(id, actorUserId, leagueId, victimUserId, targetPredictionId)`,
  handler (coins-enabled, víctima≠actor, target de la víctima, no scored, `!window.matchKickedOff`,
  no espiado-ya por este actor), crea `PowerUpUsage.spy(...)` → `PowerUpRequested` → debita, applied.
  Repo query **C4** `findAppliedSpiesByActor`. Editar `UserPredictionsController` para revelar ese
  pick al actor (mínimo y quirúrgico; no romper el resto del reveal).
- **Repesca**: ya existe (`RepickAfterLock`, ventana `matchKickedOff`). No tocar backend.

### BE-C — owner exclusivo de `core/wallet/**`
- `CoinReason`: añadir `MATCHDAY_RANK = "matchday_rank"`, `PREDICTION_STREAK = "prediction_streak"`,
  `POWERUP_DOUBLE_OR_NOTHING`, `POWERUP_SPY` (para que el debit de power-ups tenga razón propia).
- **C5**: `coinLeaguesForCompetition` en `LeagueCoinsState` + adaptador.
- **Coins por puesto de jornada**: listener `@TransactionalEventListener(AFTER_COMMIT)` sobre
  `MatchdayScored` (C1). Para cada liga coin-enabled de la competición (C5): `matchdayLeaderboard`
  (C2) → top-3 → `coins = entry.points × rate × posMult[pos]`. Config `app.coins.matchday-rank.rate`
  (default 1) y multiplicadores `posMult` (1º=3, 2º=2, 3º=1, tunables). `CreditCoins` idempotente
  ref_type="matchday_rank", ref_id=`"{leagueId}:{competition}:{matchday}:{userId}"`. CoinReason MATCHDAY_RANK.
- **Racha**: entidad `StreakRecord {userId, leagueId, competitionCode, lastMatchday, currentStreak}`
  (+repo, +columnDefinition defaults). En el mismo listener de `MatchdayScored`: para cada usuario
  que colocó ≥1 predicción esa jornada en esa liga (query a prediction read side — reusar/añadir),
  si la jornada es consecutiva → streak++, si no → reset a 1. Bonus `base × min(streak, cap)`
  (config `app.coins.streak.base` default 10, `app.coins.streak.cap` default 5). Idempotente
  ref_type="prediction_streak", ref_id=`"{leagueId}:{competition}:{matchday}:{userId}"`. Reason PREDICTION_STREAK.
  Nota: "quién predijo esta jornada por liga" puede requerir una query nueva en prediction read side;
  si la añade BE-A en A3 mejor — coordinar: BE-C la consume como puerto. Si no existe, BE-C define
  el puerto y deja un TODO de impl mínima en su propio adaptador leyendo el repo de predicción.

**Verificación Wave 2**: `compileJava` + `gradlew test` verdes (JAVA_HOME=21.0.9-tem).

---

## WAVE 3 — Frontend. FE-A luego FE-B (secuencial, evita choques en es.ts/app.routes).

### FE-A — predict & power-up flows (reestructura moderada)
Owner: `ui/leagues/predict/**`, `ui/match/**`, nuevas pantallas, rutas nuevas.
- **Props de temporada en su propio sub-flujo**: separar los globals de temporada (ganador, asistente,
  destituido, MVP-del-mes, etc.) en una pantalla/segmento propio claro, no apelmazado con los picks
  por partido. MVP del mes → selector de mes + jugador. Reflejar tier (PRO/PLATINUM) y locks.
- **Power-ups en hoja dedicada**: sheet/modal por predicción de partido con doble-o-nada
  (mvp/amarillas/goleador), espía (sobre pick rival), repesca (ya backend). Mostrar coste en coins,
  saldo, y estados (aplicado, ventana cerrada). Espiar → revelar ese pick rival inline.
- Espejar locks/ventanas del backend. i18n en `domain/i18n/es.ts` (bloque nuevo `powerup.*`, `season.*`).

### FE-B — tienda / wallet / leaderboard
Owner: `ui/home/home-tienda.page.ts`, `ui/home/home-me.page.ts`, `leaderboard-segment`, coin chip.
- Tienda: explicar doble-o-nada/espía en "en qué gastar". Historial de ledger (coins jornada, racha).
- Surface de racha (chip/contador) y de coins-por-jornada (en leaderboard o me).
- i18n bloque `tienda.*` ampliado. NO tocar app.routes (las añade FE-A).

**Verificación Wave 3**: `tsc` + build Angular AOT verdes.

---

## Verificación final (orquestador)
- compileJava + gradlew test + frontend build AOT.
- Lectura de seguridad de los cambios (IDOR en endpoints nuevos: espía/resolución admin; gating de tiers;
  idempotencia de credits; validación de payloads).
- Commits por feature en local (sin push), conventional, sin Co-Authored-By. Cuerpo con rollback.
- E2E en dispositivo real queda pendiente para el usuario (`feedback-real-device-verification`).
