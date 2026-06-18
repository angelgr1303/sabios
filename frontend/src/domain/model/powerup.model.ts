/**
 * In-game power-ups bought with SabiCoins. String-literal union, never a TS enum.
 *
 *  - `sabotage`          — change a league-mate's match prediction (revealed as
 *    "cambiado por X" once the jornada locks).
 *  - `shield`            — protect your own prediction so it can't be sabotaged.
 *  - `repick`            — change your own MVP/scorer pick after the jornada has started.
 *  - `double_or_nothing` — stake coins on one of your OWN match props
 *    (mvp / cards / scorer): hit → x2 points, miss → you lose the staked coins.
 *  - `spy`               — reveal ONE rival's pick before the kickoff reveal.
 *
 * Power-ups exist only for leagues with `coinsEnabled = true`.
 */
export type PowerUpType = 'sabotage' | 'shield' | 'repick' | 'double_or_nothing' | 'spy';

export const POWER_UP = {
  SABOTAGE: 'sabotage' as PowerUpType,
  SHIELD: 'shield' as PowerUpType,
  REPICK: 'repick' as PowerUpType,
  DOUBLE_OR_NOTHING: 'double_or_nothing' as PowerUpType,
  SPY: 'spy' as PowerUpType,
};

/**
 * Display-only default coin costs per power-up. The authoritative cost is
 * enforced server-side (the debit happens in the backend); these drive the UI
 * labels and the "insufficient coins" pre-check only. Mirrors the backend
 * `app.powerup.cost.*` defaults.
 */
export const POWER_UP_COST: Record<PowerUpType, number> = {
  sabotage: 100,
  shield: 80,
  repick: 60,
  double_or_nothing: 50,
  spy: 40,
};
