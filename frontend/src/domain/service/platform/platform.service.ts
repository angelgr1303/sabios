import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';

/**
 * Single source of truth for the runtime platform.
 *
 * Wraps `@capacitor/core` so the rest of the app never reads `Capacitor`
 * directly and we get cheap, typed `isNative` / `isIOS` / `isAndroid` checks.
 * On the web build every native flag is `false`, so callers can branch
 * "native vs PWA" behaviour from one place.
 */
@Injectable({ providedIn: 'root' })
export class PlatformService {
  /** `'ios' | 'android' | 'web'`. */
  public readonly platform: string = Capacitor.getPlatform();

  /** True inside the iOS/Android Capacitor shell; false on the web/PWA. */
  public readonly isNative: boolean = Capacitor.isNativePlatform();

  public readonly isIOS: boolean = this.platform === 'ios';

  public readonly isAndroid: boolean = this.platform === 'android';

  /** True on the web/PWA build (the inverse of {@link isNative}). */
  public readonly isWeb: boolean = !this.isNative;

  /** Whether a given Capacitor plugin is available on this platform. */
  public isPluginAvailable(name: string): boolean {
    return Capacitor.isPluginAvailable(name);
  }
}
