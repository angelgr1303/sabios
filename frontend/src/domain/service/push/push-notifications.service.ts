import { Injectable, inject } from '@angular/core';

import { MeApi } from '@domain/service/api/me.api';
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

  private subscription: PushSubscription | null = null;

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
   * Unsubscribes from the push manager and removes the subscription from
   * the backend. Called on logout or when push is toggled off.
   */
  public async deactivate(): Promise<void> {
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
