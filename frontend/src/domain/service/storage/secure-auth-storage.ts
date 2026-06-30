import { Injectable, inject } from '@angular/core';
import { SecureStorage } from '@aparajita/capacitor-secure-storage';

import { PlatformService } from '@domain/service/platform/platform.service';

/**
 * Secure persistence for the auth blob on native.
 *
 * On iOS this is the Keychain, on Android the EncryptedSharedPreferences /
 * Keystore — both survive app restarts and are not readable by other apps,
 * unlike the WKWebView/`localStorage` the web build uses. Every method is a
 * no-op on the web build (callers keep using `localStorage` there) and every
 * call is defensively wrapped so a storage failure can never break auth — the
 * caller treats a thrown/`null` result as "nothing stored".
 */
@Injectable({ providedIn: 'root' })
export class SecureAuthStorage {
  private readonly platform = inject(PlatformService);

  public async read(key: string): Promise<string | null> {
    if (!this.platform.isNative) return null;
    try {
      const value = await SecureStorage.get(key);
      if (value == null) return null;
      return typeof value === 'string' ? value : String(value);
    } catch {
      return null;
    }
  }

  public async write(key: string, value: string): Promise<void> {
    if (!this.platform.isNative) return;
    try {
      await SecureStorage.set(key, value);
    } catch {
      /* keychain unavailable — auth still works from in-memory state. */
    }
  }

  public async remove(key: string): Promise<void> {
    if (!this.platform.isNative) return;
    try {
      await SecureStorage.remove(key);
    } catch {
      /* ignore */
    }
  }
}
