import { Injectable, inject } from '@angular/core';
import { PushNotifications } from '@capacitor/push-notifications';

import { MeApi } from '@domain/service/api/me.api';
import { Router } from '@domain/ionic/router';
import { PlatformService } from '@domain/service/platform/platform.service';
import { environment } from '@env/environment';

/**
 * Local-storage key used to suppress the soft prompt when the user chose
 * "Mas tarde". After 7 days the prompt re-appears.
 */
const PROMPT_DISMISSED_KEY = '__sabios_push_prompt_dismissed__';
const PROMPT_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

/**
 * Web Push notifications service (VAPID-based).
 *
 * <p>Replaces the old Capacitor-based push service. Works in all modern
 * browsers and in Safari iOS 16.4+ PWAs.</p>
 *
 * <p>Flow:
 * <ol>
 *   <li>{@link activate} requests browser permission, creates a
 *       {@code PushSubscription} using the VAPID public key, and forwards
 *       it to the backend via {@code POST /api/v1/user/me/push-subscription}.</li>
 *   <li>The Angular ngsw service worker handles incoming push events and
 *       displays native notifications with the payload format the backend
 *       sends.</li>
 *   <li>{@link deactivate} unsubscribes from the push manager and deletes
 *       the subscription from the backend.</li>
 * </ol>
 */
@Injectable({ providedIn: 'root' })
export class PushNotificationsService {
  private readonly meApi = inject(MeApi);
  private readonly platform = inject(PlatformService);
  private readonly router = inject(Router);

  private subscription: PushSubscription | null = null;

  // --- Native (Capacitor APNs/FCM) -----------------------------------------
  private nativeToken: string | null = null;
  private nativeListenersBound = false;

  /**
   * Idempotent. Requests the browser's push permission, subscribes to the
   * push manager with the VAPID public key, and sends the subscription
   * to the backend.
   *
   * <p>No-ops silently if:
   * <ul>
   *   <li>The browser doesn't support push.</li>
   *   <li>No service worker is registered.</li>
   *   <li>Permission was denied.</li>
   *   <li>VAPID key is not configured (placeholder).</li>
   * </ul>
   */
  public async activate(): Promise<void> {
    // Native shell uses APNs/FCM via @capacitor/push-notifications, not VAPID.
    if (this.platform.isNative) {
      if (!environment.pushEnabled) return; // sin APNs/FCM configurados
      await this.activateNative();
      return;
    }

    if (!this.isSupported()) {
      // eslint-disable-next-line no-console
      console.info('[push] browser does not support Web Push — skipped.');
      return;
    }

    if (!environment.vapidPublicKey || environment.vapidPublicKey.startsWith('PLACEHOLDER')) {
      // eslint-disable-next-line no-console
      console.info('[push] VAPID public key not configured — skipped.');
      return;
    }

    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      // eslint-disable-next-line no-console
      console.info('[push] permission denied by user.');
      return;
    }

    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration) return;

      let sub = await registration.pushManager.getSubscription();

      if (!sub) {
        sub = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: this.urlBase64ToUint8Array(environment.vapidPublicKey),
        });
      }

      this.subscription = sub;

      // Forward subscription to backend.
      const json = sub.toJSON();
      await this.meApi.savePushSubscription(
        sub.endpoint,
        json.keys?.['p256dh'] ?? '',
        json.keys?.['auth'] ?? '',
      );

      // eslint-disable-next-line no-console
      console.info('[push] Web Push subscription active.');
    } catch (err) {
      // eslint-disable-next-line no-console
      console.warn('[push] failed to subscribe to Web Push', err);
    }
  }

  /**
   * Native push registration (APNs on iOS, FCM on Android). Requests
   * permission, registers with the OS, and forwards the device token to the
   * backend ({@code POST /me/device-token}). Idempotent — listeners bind once.
   */
  private async activateNative(): Promise<void> {
    try {
      let perm = await PushNotifications.checkPermissions();
      if (perm.receive === 'prompt' || perm.receive === 'prompt-with-rationale') {
        perm = await PushNotifications.requestPermissions();
      }
      if (perm.receive !== 'granted') return;

      this.bindNativeListeners();
      await PushNotifications.register();
    } catch (err) {
      // eslint-disable-next-line no-console
      console.warn('[push] native registration failed', err);
    }
  }

  private bindNativeListeners(): void {
    if (this.nativeListenersBound) return;
    this.nativeListenersBound = true;

    void PushNotifications.addListener('registration', (token) => {
      this.nativeToken = token.value;
      const os: 'ios' | 'android' = this.platform.isIOS ? 'ios' : 'android';
      void this.meApi.registerDeviceToken(token.value, os).catch(() => undefined);
    });

    void PushNotifications.addListener('registrationError', (err) => {
      // eslint-disable-next-line no-console
      console.warn('[push] native registration error', err);
    });

    // Tap on a notification → route in-app. The backend payload may carry a
    // `path` (in-app route) and/or `url` (sabios:// deep link).
    void PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
      const data = (action.notification.data ?? {}) as Record<string, string>;
      const path = data['path'] || data['route'];
      if (path) {
        void this.router.navigateByUrl(path).catch(() => undefined);
      }
    });
  }

  private async deactivateNative(): Promise<void> {
    try {
      if (this.nativeToken) {
        try { await this.meApi.unregisterDeviceToken(this.nativeToken); } catch { /* swallow */ }
        this.nativeToken = null;
      }
      await PushNotifications.removeAllListeners();
      this.nativeListenersBound = false;
    } catch {
      /* best-effort */
    }
  }

  /**
   * Unsubscribes from the push manager and removes the subscription from
   * the backend. Called on logout or when push is toggled off.
   */
  public async deactivate(): Promise<void> {
    if (this.platform.isNative) {
      await this.deactivateNative();
      return;
    }
    try {
      if (!this.isSupported()) return;

      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration) return;

      const sub = await registration.pushManager.getSubscription();

      if (sub) {
        // Delete from backend first (best-effort).
        try { await this.meApi.deletePushSubscription(sub.endpoint); } catch { /* swallow */ }
        await sub.unsubscribe();
      }

      this.subscription = null;
    } catch {
      // Best-effort cleanup.
    }
  }

  /**
   * Alias for {@link deactivate} — semantically called on logout.
   */
  public async shutdown(): Promise<void> {
    await this.deactivate();
  }

  /**
   * Whether the browser supports the Push API and service workers.
   */
  public isSupported(): boolean {
    // En nativo el soporte real depende de la configuración (key de APNs /
    // google-services.json). El flag evita pedir el permiso del SO en vano:
    // un usuario que dice "sí" a un push que nunca llegará es un usuario
    // engañado, y el prompt del SO solo se puede mostrar una vez.
    if (this.platform.isNative) return environment.pushEnabled;
    return 'serviceWorker' in navigator
      && 'PushManager' in window
      && 'Notification' in window;
  }

  /**
   * Whether we should show the soft permission prompt.
   *
   * Returns false if:
   * - Push is not supported
   * - Permission is already granted or denied (browser-level)
   * - The user dismissed the prompt less than 7 days ago
   */
  public shouldShowPrompt(): boolean {
    // Native uses the OS permission flow on activate() (driven from the
    // settings toggle / boot), not the web VAPID soft prompt.
    if (this.platform.isNative) return false;
    if (!this.isSupported()) return false;
    if (!environment.vapidPublicKey || environment.vapidPublicKey.startsWith('PLACEHOLDER')) return false;

    const permission = Notification.permission;
    if (permission === 'granted' || permission === 'denied') return false;

    const dismissedAt = localStorage.getItem(PROMPT_DISMISSED_KEY);
    if (dismissedAt) {
      const elapsed = Date.now() - parseInt(dismissedAt, 10);
      if (elapsed < PROMPT_COOLDOWN_MS) return false;
    }

    return true;
  }

  /**
   * Record that the user chose "Mas tarde" on the soft prompt.
   */
  public dismissPrompt(): void {
    localStorage.setItem(PROMPT_DISMISSED_KEY, String(Date.now()));
  }

  /**
   * Convert a URL-safe base64 string to a Uint8Array (for applicationServerKey).
   */
  private urlBase64ToUint8Array(base64String: string): Uint8Array {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding)
      .replace(/-/g, '+')
      .replace(/_/g, '/');
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }
}
