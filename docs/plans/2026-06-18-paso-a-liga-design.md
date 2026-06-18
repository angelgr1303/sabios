# Paso de Sabios a la liga — diseño de producto (brainstorm 2026-06-18)

Documento de decisiones de la sesión de brainstorming del 2026-06-18 para llevar Sabios
de porra del Mundial a juego de liga de clubes (LaLiga / Champions). Se apoya sobre todo
lo ya construido en la rama `feature/club-competitions-coins` (wallet global, power-ups
sabotaje/escudo/repick, Tienda con packs Stripe, predicciones de temporada, lock estilo
fantasy por jornada, reveal). Ver memoria `future-coins-league-config`.

## Idea-guía

El Mundial es un **sprint de ~1 mes**; una liga es un **maratón de 38 jornadas / ~9 meses**.
El enemigo es el usuario que se descuelga en enero y abandona. Casi toda decisión de abajo
ataca eso: dar metas a corto plazo y razones para volver aunque vayas perdiendo.

Objetivos con igual peso: **retención + monetización + diferenciación**.

## Capa influencers / futbolistas

Las colaboraciones sobre la mesa son para **dar a conocer la app** (altavoz de marketing),
NO una plataforma de creadores que haya que construir. Implicación de diseño:

- El producto debe **enamorar en ~30s**, ser **compartible** y ser **sólido el día del pico**
  de tráfico (un bug cuando un futbolista lo comparte cuesta la colaboración).
- Soporte "creator" mínimo: un **link de invitación a liga** basta. Sin tooling pesado.
- Sube el listón general de pulido y fiabilidad.

---

## Decisiones confirmadas

### Predicciones nuevas (temporada)
Encima de las que ya existen en la rama (campeón, pichichi, zamora, descenso, tabla):
- **Máximo asistente** de la liga.
- **Primer entrenador destituido** (muy LaLiga).
- **MVP de cada mes** (jugador del mes).

### Funcionalidades
- **Temporada por tramos** ⭐ — partir las 38 jornadas en mini-ligas (p.ej. 3-4 tramos),
  cada tramo con su ganador y su ranking, para que quien naufrague pronto siga teniendo algo
  que ganar. **Matiz clave: ELEGIBLE POR EL USUARIO** — se elige al crear la liga y se puede
  modificar en ajustes, **solo antes de que empiece la liga/temporada** (se bloquea al
  comenzar, como el resto de config pre-inicio). Encaja con el wizard de creación +
  `UpdateLeagueSettings` + `PredictionStartGate` existentes.
- **Modo en vivo** — marcador y puntos subiendo en tiempo real durante la jornada.
  ⚠️ Requiere un plan mayor de football-data.org y/o otra API con datos minuto a minuto.
  Coste/viabilidad por evaluar.
- **MVP de la jornada + ranking semanal** — mejor jugador de cada jornada + clasificación
  semanal. Requisito: el ranking semanal **CONVIVE** con el de temporada completa Y con el
  del tramo/split elegido (varios leaderboards a la vez). Complemento natural de los
  "coins por puesto de jornada".

### Usos de SabiCoins
- **Doble o nada** — el joker ya cubre el multiplicador del resultado exacto, así que este
  power-up se limita a las props secundarias por partido: **MVP, amarillas y goleador**.
  Arriesgas coins en uno de esos picks: aciertas → x2 puntos, fallas → pierdes los coins.
  NO aplica a `match_exact` (eso es el joker).
- **Repesca** — a nivel de **partido** (no jornada entera). Ventana = **hasta el inicio de
  ese mismo partido**. Sink de pura conveniencia: rehaces/colocas un pick que olvidaste.
- **Espía** — gastas coins para revelar el pick de **UN** rival antes del cierre (rompe el
  reveal-at-kickoff una vez). Combina con el sabotaje.
- **Coins por puesto en la jornada** — a los **3 primeros** de cada jornada, fórmula
  **puntos × monedas** (NO regalos, NO bote entre miembros — ambos rechazados).
  ⚠️ Afinar la tasa: ni tantas que nadie compre, ni tan pocas que solo se consigan pagando.
  Revisar `app.coins.*` junto con esto.
- **Racha de predicción** — bonus crecientes por predecir cada jornada; romperla duele
  (futuro sink: "seguro de racha").

### Rechazado (descartado en este empuje WC→liga; no necesariamente para siempre)
- Regalar / propinar coins entre miembros.
- Bote / pool entre miembros (buy-in, ganador se lleva coins).
- **Predicciones**: La Quiniela / Pleno al 15, mercados clásicos por partido (ambos marcan,
  más/menos 2.5, descanso/final, penalti, roja), combinada, marquesina/derbi x2,
  confidence points.
- **Funcionalidades**: onboarding 30s + link a liga pública, Sabios Wrapped, duelos 1v1,
  chat/muro de pique, ascenso/descenso entre amigos.
- **SabiCoins**: cosméticos, "seguro" (recupera parte de los puntos), comodín extra,
  faucets (referidos, vídeo recompensado, retos diarios/semanales).

---

## Roadmap orientativo (a ordenar)

**Quick wins sobre la rama existente** (reutilizan wallet/power-ups/predicciones de temporada):
- Props de temporada: máximo asistente, primer destituido, MVP del mes.
- Doble o nada (MVP/amarillas/goleador), repesca por partido, espía — son power-ups nuevos
  sobre el BC `core/powerup` ya existente.
- Coins por puesto de jornada + racha — listeners sobre "jornada cerrada/scored" + ledger.

**Medio calado**:
- Temporada por tramos (config pre-inicio + ranking por tramo).
- MVP de la jornada + ranking semanal coexistiendo con temporada y tramo (varios
  leaderboards: requiere agregación de puntos por ventana — semanal / tramo / total).

**Necesita inversión externa**:
- Modo en vivo (plan API mayor u otra API).

> Restricción legal transversal: **nada canjeable por dinero**; las SabiCoins no se cobran.
> Mantiene el producto fuera del ámbito DGOJ. Ver memoria `legal-payments-stance`.
