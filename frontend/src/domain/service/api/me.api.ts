import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiClient } from '../network/api.client';
import { RouteGenerator } from '../network/route-generator.service';
import { AuthStore } from '@domain/store/auth/auth.store';
import { User } from '@domain/model/user.model';
import { UpdateDisplayName } from '@domain/command/user.command';
import { environment } from '@env/environment';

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
    // Backend stores avatarUrl as a relative "/uploads/..." path; absolutize
    // it so <img> resolves against the API host on reload (otherwise the
    // browser would request localhost:4200/uploads/... and 404).
    const normalized: User = {
      ...me,
      avatarUrl: this.absolutize(me.avatarUrl),
    };
    this.store.saveUser(normalized);
    this.store.snapshot();
  }

  private absolutize(url?: string | null): string | undefined {
    if (!url) return undefined;
    if (url.startsWith('http')) return url;
    return `${environment.apiBase}${url.startsWith('/') ? '' : '/'}${url}`;
  }

  public async updateDisplayName(command: UpdateDisplayName): Promise<void> {
    await this.api.post('/me/display-name', command);
    await this.fetchMe();
  }

  /**
   * Uploads a new avatar image (PRO/PLATINUM only). Uses raw `fetch` because
   * `ApiClient.post` serializes JSON; multipart needs the FormData body to
   * pass through untouched.
   *
   * On success the auth store is updated with the absolute avatar URL
   * (the backend returns a relative `/uploads/...` path; we prepend the API
   * base so `<img src>` resolves regardless of current page).
   *
   * Returns the absolute avatar URL. Throws `Error` with a friendly message
   * on 402 (paid tier required) / 413 / size + type validation upstream.
   */
  public async uploadAvatar(file: File): Promise<string> {
    const token = this.store.syncAccessToken();
    if (!token) throw new Error('No autenticado.');

    const url = `${RouteGenerator.host()}/api/v1/user/me/avatar`;
    const body = new FormData();
    body.append('file', file, file.name);

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}` },
      body,
    });

    if (response.status === 402) {
      throw Object.assign(new Error('La subida de avatar requiere Liga PRO o PLATINUM.'), { status: 402 });
    }
    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw Object.assign(new Error(text || `Error ${response.status}`), { status: response.status });
    }

    const payload = (await response.json()) as { avatarUrl: string };
    const relative = payload.avatarUrl ?? '';
    const absolute = relative.startsWith('http')
      ? relative
      : `${environment.apiBase}${relative.startsWith('/') ? '' : '/'}${relative}`;

    // Patch the locally-cached user with the new avatar URL so downstream
    // observers (avatar, headers) re-render without a full /me round trip.
    const me = this.store.syncUser();
    if (me) {
      this.store.saveUser({ ...me, avatarUrl: absolute });
      this.store.snapshot();
    }
    return absolute;
  }

  /**
   * Update both email + push toggles in a single round-trip. Optimistically
   * patches the local user so the toggle reflects the new state immediately.
   */
  public async updateNotificationPreferences(email: boolean, push: boolean): Promise<void> {
    const me = this.store.syncUser();
    if (me) {
      this.store.saveUser({
        ...me,
        emailNotificationsEnabled: email,
        pushNotificationsEnabled: push,
      });
      this.store.snapshot();
    }
    await this.api.put('/me/notification-preferences', { email, push });
  }

  public async registerDeviceToken(token: string, platform: 'ios' | 'android' | 'web'): Promise<void> {
    if (!token) return;
    await this.api.post('/me/device-token', { token, platform });
  }

  public async unregisterDeviceToken(token: string): Promise<void> {
    if (!token) return;
    await this.api.delete('/me/device-token', { token } as Record<string, unknown>);
  }

  /**
   * RGPD: anonymizes the user. After success the FE must purge local stores
   * and route to /landing — caller's responsibility.
   */
  public async deleteAccount(): Promise<void> {
    await this.api.delete('/me');
  }

  /**
   * RGPD: downloads a JSON dump of the user's account, leagues, memberships
   * and predictions. Triggers a browser download via a synthetic anchor.
   */
  public async exportMyData(): Promise<void> {
    const token = this.store.syncAccessToken();
    if (!token) throw new Error('No autenticado.');
    const url = `${RouteGenerator.host()}/api/v1/user/me/export`;
    const response = await fetch(url, {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${token}` },
    });
    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw Object.assign(new Error(text || `Error ${response.status}`), { status: response.status });
    }
    const blob = await response.blob();
    const me = this.store.syncUser();
    const filename = `sabios-export-${me?.id ?? 'me'}.json`;
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }
}
