import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiClient } from '../network/api.client';
import { EntitlementStore } from '@domain/store/entitlement.store';
import { Entitlement } from '@domain/model/entitlement.model';

/** Server response to `POST /user/premium/checkout/{leagueId}`. */
export interface CheckoutSession {
  checkoutUrl: string;
}

/**
 * `/user/premium/*` API service.
 *
 * Routes:
 *  - `POST /user/premium/checkout/{leagueId}`    → createCheckoutSession
 *  - `GET  /user/premium/entitlement/{leagueId}` → fetchEntitlement
 */
@Injectable({ providedIn: 'root' })
export class PremiumApi {
  private readonly api = inject(ApiClient);
  private readonly store = inject(EntitlementStore);

  public entitlementByLeague$(leagueId: string): Observable<Entitlement | null> {
    return this.store.byLeague$(leagueId);
  }

  public syncEntitlementByLeague(leagueId: string): Entitlement | null {
    return this.store.syncByLeague(leagueId);
  }

  public async createCheckoutSession(leagueId: string): Promise<CheckoutSession> {
    return await this.api.post<CheckoutSession>(`/premium/checkout/${leagueId}`, {});
  }

  public async fetchEntitlement(leagueId: string): Promise<void> {
    const entitlement = await this.api.get<Entitlement>(`/premium/entitlement/${leagueId}`);
    this.store.save(entitlement);
    this.store.snapshot();
  }
}
