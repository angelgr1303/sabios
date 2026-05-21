import { uuid } from '@domain/function/uuid.helper';
import { LeagueTier } from './league.model';

/**
 * Per-league entitlement. Default tier is `free`; flipping to `pro` happens
 * via Stripe webhook (see `payment/` context).
 */
export interface Entitlement {
  id: string;
  leagueId: string;
  tier: LeagueTier;
  purchasedAt?: string;
  purchasedByUserId?: string;
}

export function emptyEntitlement(): Entitlement {
  return {
    id: uuid(),
    leagueId: '',
    tier: 'free',
  };
}

export function isProEntitlement(e: Entitlement | null | undefined): boolean {
  return !!e && (e.tier === 'pro' || e.tier === 'platinum');
}

export function isPlatinumEntitlement(e: Entitlement | null | undefined): boolean {
  return !!e && e.tier === 'platinum';
}
