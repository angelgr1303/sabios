import { Player } from '@domain/model/player.model';

/**
 * Canonical position → bucket mapping for the player pickers.
 *
 * MUST mirror the backend `PlayerPositionBucket` exactly: case-insensitive
 * substring match, evaluated in the order GK → DEF → MID → FWD. Anything that
 * matches nothing (or is blank) falls back to MID, the safest "field player"
 * default. Single source of truth — reuse `positionBucket` everywhere a player
 * list is grouped by position.
 *
 * `position` arrives as a raw football-data string (e.g. "Goalkeeper",
 * "Defence", "Midfield", "Offence") but may be any of several upstream
 * variants, so we match on substrings rather than exact values.
 */
export type PositionBucket = 'GK' | 'DEF' | 'MID' | 'FWD';

/** Display order of the buckets in every picker. */
export const POSITION_BUCKET_ORDER: PositionBucket[] = ['GK', 'DEF', 'MID', 'FWD'];

export function positionBucket(position?: string): PositionBucket {
  const p = (position ?? '').toLowerCase();
  if (p.includes('goalkeeper') || p.includes('keeper')) return 'GK';
  if (p.includes('back') || p.includes('defen')) return 'DEF';
  if (p.includes('midfield') || p.includes('medio')) return 'MID';
  if (
    p.includes('offence') ||
    p.includes('forward') ||
    p.includes('winger') ||
    p.includes('striker') ||
    p.includes('attack') ||
    p.includes('delanter')
  ) {
    return 'FWD';
  }
  return 'MID';
}

/** A bucket plus the players that fall into it, ready to render as a section. */
export interface PositionGroup {
  bucket: PositionBucket;
  players: Player[];
}

/**
 * Groups players into the 4 ordered buckets (Portero → Defensa → Mediocentro
 * → Delantero), preserving the incoming order within each bucket and dropping
 * any bucket that ends up empty. The i18n label key for a bucket is
 * `predictions.positions.{gk|def|mid|fwd}`.
 */
export function groupByPosition(players: Player[]): PositionGroup[] {
  const byBucket: Record<PositionBucket, Player[]> = { GK: [], DEF: [], MID: [], FWD: [] };
  for (const p of players) byBucket[positionBucket(p.position)].push(p);
  return POSITION_BUCKET_ORDER
    .map((bucket) => ({ bucket, players: byBucket[bucket] }))
    .filter((g) => g.players.length > 0);
}

/** i18n label key for a bucket, e.g. `predictions.positions.gk`. */
export function positionBucketLabelKey(bucket: PositionBucket): string {
  return `predictions.positions.${bucket.toLowerCase()}`;
}
