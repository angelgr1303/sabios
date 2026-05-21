import { Injectable, inject } from '@angular/core';
import { defer } from '@domain/function/promise.helper';
import { Localstorage } from '@domain/service/storage/localstorage';
import { AuthStore } from '@domain/store/auth/auth.store';
import { AuthApi } from '@domain/service/api/auth.api';

/**
 * App initialization service.
 *
 * 1. Initialize IndexedDB/localStorage.
 * 2. Auth state is already restored synchronously inside `AuthStore` constructor.
 * 3. If authenticated, fire off async loads (`fetchMe`, hydrate other stores)
 *    via `defer()` so they don't block the initial render.
 *
 * Called from `APP_INITIALIZER` in `app.config.ts`.
 */
@Injectable({ providedIn: 'root' })
export class Bootstrap {
  private readonly storage = inject(Localstorage);
  private readonly authStore = inject(AuthStore);
  private readonly authApi = inject(AuthApi);

  public async bootstrap(): Promise<void> {
    // Init async storage.
    await this.storage.init();

    // If user is authenticated, fetch current user and hydrate other stores.
    if (this.authStore.syncToken()) {
      defer(async () => await this.loadPostMe());
    }
  }

  /** Fetches current user and hydrates any post-login stores. Override/extend as needed. */
  private async loadPostMe(): Promise<void> {
    try {
      await this.authApi.fetchMe();
      // Hydrate additional stores here — e.g.:
      // await this.companyApi.fetchMine();
      // await this.catalogApi.fetchAll();
    } catch {
      // Token likely invalid — reset to force re-login.
      this.authStore.reset();
      this.authStore.snapshot();
    }
  }

  /** Resets all stores. Called from logout. Register new stores here. */
  public resetAllStores(): void {
    this.authStore.reset();
    this.authStore.snapshot();
    // Register additional stores here.
  }
}
