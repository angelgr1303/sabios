/**
 * In-game power-ups bought with SabiCoins. String-literal union, never a TS enum.
 *
 *  - `sabotage` — change a league-mate's match prediction (revealed as
 *    "cambiado por X" once the jornada locks).
 *  - `shield`   — protect your own prediction so it can't be sabotaged.
 *  - `repick`   — change your own MVP/scorer pick after the jornada has started.
 *
 * Power-ups exist only for leagues with `coinsEnabled = true`.
 */
export type PowerUpType = 'sabotage' | 'shield' | 'repick';

export const POWER_UP = {
  SABOTAGE: 'sabotage' as PowerUpType,
  SHIELD: 'shield' as PowerUpType,
  REPICK: 'repick' as PowerUpType,
};

/**
 * Display-only default coin costs per power-up. The authoritative cost is
 * enforced server-side (the debit happens in the backend); these drive the UI
 * labels and the "insufficient coins" pre-check only.
 */
export const POWER_UP_COST: Record<PowerUpType, number> = {
  sabotage: 100,
  shield: 80,
  repick: 60,
};
