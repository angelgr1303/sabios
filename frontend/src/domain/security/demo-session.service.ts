import { Injectable, inject } from '@angular/core';

import { AuthStore } from '@domain/store/auth/auth.store';
import { User } from '@domain/model/user.model';

const DEMO_FLAG_KEY = '__sabios_demo_mode__';

/**
 * Temporary "design preview" session — lets you tour the authenticated
 * pages without a real backend. Used while the prod backend is being
 * provisioned (Hetzner) so the UI iteration can continue against the
 * Cloudflare deploy.
 *
 * What it does:
 *  1. Stamps a synthetic User + token into the AuthStore so authGuard
 *     waves the user through.
 *  2. Flags localStorage so the ApiClient can suppress the "Sin conexión
 *     con el servidor" modal when API calls inevitably fail.
 *
 * What it does NOT do:
 *  - Mock the actual API responses. Pages will render their loading /
 *    empty states. That's fine for design iteration; it's not fine for
 *    behavioural testing.
 *
 * Remove this entire service (and the landing button + the ApiClient
 * branch) once the real backend is live.
 */
@Injectable({ providedIn: 'root' })
export class DemoSession {
  private readonly authStore = inject(AuthStore);

  public isActive(): boolean {
    try {
      return localStorage.getItem(DEMO_FLAG_KEY) === '1';
    } catch {
      return false;
    }
  }

  public enter(): void {
    const mockUser: User = {
      id: 'demo-user-0001',
      email: 'demo@sabios.local',
      displayName: 'Sabio Demo',
      roles: ['ROLE_USER', 'ROLE_ADMIN'],
      emailVerified: true,
      emailNotificationsEnabled: true,
      pushNotificationsEnabled: true,
    };
    this.authStore.saveTokens({
      accessToken: 'demo-token-not-a-real-jwt',
      refreshToken: 'demo-refresh-not-a-real-jwt',
    });
    this.authStore.saveUser(mockUser);
    this.authStore.snapshot();
    try {
      localStorage.setItem(DEMO_FLAG_KEY, '1');
    } catch {
      /* storage quota — ignore */
    }
  }

  public exit(): void {
    try {
      localStorage.removeItem(DEMO_FLAG_KEY);
    } catch {
      /* ignore */
    }
    this.authStore.reset();
    this.authStore.snapshot();
  }
}
