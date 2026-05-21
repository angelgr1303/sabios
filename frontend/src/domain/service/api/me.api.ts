import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiClient } from '../network/api.client';
import { AuthStore } from '@domain/store/auth/auth.store';
import { User } from '@domain/model/user.model';
import { UpdateDisplayName } from '@domain/command/user.command';

/**
 * `/user/me/*` API service.
 *
 * Reads and mutates the current authenticated user.
 *
 * - `fetchMe()`            — `GET /user/me`
 * - `updateDisplayName()`  — `POST /user/me/display-name`
 */
@Injectable({ providedIn: 'root' })
export class MeApi {
  private readonly api = inject(ApiClient);
  private readonly store = inject(AuthStore);

  public me$(): Observable<User | null> {
    return this.store.user$;
  }

  public syncMe(): User | null {
    return this.store.syncUser();
  }

  public async fetchMe(): Promise<void> {
    const me = await this.api.get<User>('/me');
    this.store.saveUser(me);
    this.store.snapshot();
  }

  public async updateDisplayName(command: UpdateDisplayName): Promise<void> {
    await this.api.post('/me/display-name', command);
    await this.fetchMe();
  }
}
