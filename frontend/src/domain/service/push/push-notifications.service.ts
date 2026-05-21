import { Injectable, inject } from '@angular/core';
import { Capacitor } from '@capacitor/core';

import { MeApi } from '@domain/service/api/me.api';

/**
 * Push notifications shim.
 *
 * <p>Wraps Capacitor's {@code @capacitor/push-notifications} plugin via a
 * runtime-resolved import so the web build keeps compiling even if the
 * plugin isn't installed locally (it's declared in package.json but
 * {@code npm install} runs at the leader's discretion). On web platforms
 * the service degrades to a no-op with a single console.info — no
 * permission prompt, no FCM token.</p>
 *
 * <p>The token, once acquired, is forwarded to the backend via
 * {@link MeApi.registerDeviceToken}; logout invalidates it via
 * {@link MeApi.unregisterDeviceToken}.</p>
 */
@Injectable({ providedIn: 'root' })
export class PushNotificationsService {
  private readonly meApi = inject(MeApi);

  private lastToken: string | null = null;
  private listenersAttached = false;
  private plugin: PushPluginShape | null = null;

  /**
   * Idempotent. Triggers the permission prompt the first time, attaches
   * registration + delivery listeners, and forwards the FCM token to the
   * backend. Subsequent calls re-use the cached token.
   */
  public async activate(): Promise<void> {
    if (!Capacitor.isNativePlatform()) {
      // eslint-disable-next-line no-console
      console.info('[push] web platform — push notifications skipped.');
      return;
    }
    const plugin = await this.loadPlugin();
    if (!plugin) return;

    const permissionStatus = await plugin.checkPermissions();
    let granted = permissionStatus.receive === 'granted';
    if (!granted) {
      const requested = await plugin.requestPermissions();
      granted = requested.receive === 'granted';
    }
    if (!granted) {
      // eslint-disable-next-line no-console
      console.info('[push] permission denied by user.');
      return;
    }

    if (!this.listenersAttached) {
      this.listenersAttached = true;
      plugin.addListener('registration', async (event: { value: string }) => {
        this.lastToken = event.value;
        try {
          const platform = (Capacitor.getPlatform() as 'ios' | 'android' | 'web') ?? 'web';
          await this.meApi.registerDeviceToken(event.value, platform);
        } catch (err) {
          // eslint-disable-next-line no-console
          console.warn('[push] failed to register device token', err);
        }
      });
      plugin.addListener('registrationError', (err: unknown) => {
        // eslint-disable-next-line no-console
        console.warn('[push] registration error', err);
      });
    }

    await plugin.register();
  }

  /**
   * Unregister the currently-known device token from the backend, then
   * detach listeners. Called when push is toggled off or on logout.
   */
  public async deactivate(): Promise<void> {
    if (this.lastToken) {
      try { await this.meApi.unregisterDeviceToken(this.lastToken); } catch { /* swallow */ }
      this.lastToken = null;
    }
    if (Capacitor.isNativePlatform()) {
      const plugin = await this.loadPlugin();
      if (plugin) {
        try { await plugin.removeAllListeners(); } catch { /* swallow */ }
      }
    }
    this.listenersAttached = false;
  }

  /**
   * Alias for {@link deactivate} — semantically called on logout. Kept as a
   * separate symbol so call sites read naturally.
   */
  public async shutdown(): Promise<void> {
    await this.deactivate();
  }

  private async loadPlugin(): Promise<PushPluginShape | null> {
    if (this.plugin) return this.plugin;
    try {
      // Indirect dynamic import so the bundler does NOT resolve
      // '@capacitor/push-notifications' at build time (it may not be installed
      // yet on dev machines). Native builds will resolve it at runtime.
      const path = '@capacitor/' + 'push-notifications';
      const dynamicImport: (m: string) => Promise<unknown> = new Function('m', 'return import(m)') as never;
      const mod = await dynamicImport(path);
      this.plugin = ((mod as { PushNotifications?: PushPluginShape }).PushNotifications) ?? null;
      return this.plugin;
    } catch (err) {
      // eslint-disable-next-line no-console
      console.warn('[push] @capacitor/push-notifications not available — skipping.', err);
      return null;
    }
  }
}

/**
 * Minimal structural type for the Capacitor push plugin. Avoids a hard
 * compile-time dependency on the package while still typing call sites.
 */
interface PushPluginShape {
  checkPermissions(): Promise<{ receive: string }>;
  requestPermissions(): Promise<{ receive: string }>;
  register(): Promise<void>;
  removeAllListeners(): Promise<void>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  addListener(eventName: string, callback: (...args: any[]) => void): unknown;
}
