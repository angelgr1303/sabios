/**
 * `POST /user/premium/checkout/{leagueId}` body.
 *
 * The route already encodes the league ID; this body is kept for future
 * fields (return URLs, coupons, etc.).
 */
export interface CreateCheckoutSession {
  leagueId: string;
}

export function emptyCreateCheckoutSession(): CreateCheckoutSession {
  return { leagueId: '' };
}
