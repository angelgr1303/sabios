import { Injectable, inject } from '@angular/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

import { PlatformService } from '@domain/service/platform/platform.service';
import { prefersReducedMotion } from '@domain/function/animation.helper';

/**
 * Tactile feedback for premium native interactions.
 *
 * Every method is a safe no-op on the web build (the plugin isn't available)
 * and when the user has `prefers-reduced-motion` set, so callers can sprinkle
 * haptics freely without guards. All calls are fire-and-forget and swallow
 * errors — feedback must never throw into a UI handler.
 *
 * Vocabulary (keep usage consistent across the app):
 *  - `tap()`        light tap — buttons, chips, toggles (pairs with `.sb-press`)
 *  - `select()`     selection change — tab switch, segment, picker row
 *  - `impact()`     medium thud — confirming an action (place pick, activate)
 *  - `heavy()`      heavy thud — high-stakes (power-up, purchase)
 *  - `success()`    positive notification — coins earned, prediction saved
 *  - `warning()` / `error()` — cancelled / failed actions
 */
@Injectable({ providedIn: 'root' })
export class HapticsService {
  private readonly platform = inject(PlatformService);

  private get enabled(): boolean {
    return this.platform.isNative && !prefersReducedMotion();
  }

  public tap(): void {
    this.run(() => Haptics.impact({ style: ImpactStyle.Light }));
  }

  public select(): void {
    this.run(() => Haptics.selectionChanged());
  }

  public impact(): void {
    this.run(() => Haptics.impact({ style: ImpactStyle.Medium }));
  }

  public heavy(): void {
    this.run(() => Haptics.impact({ style: ImpactStyle.Heavy }));
  }

  public success(): void {
    this.run(() => Haptics.notification({ type: NotificationType.Success }));
  }

  public warning(): void {
    this.run(() => Haptics.notification({ type: NotificationType.Warning }));
  }

  public error(): void {
    this.run(() => Haptics.notification({ type: NotificationType.Error }));
  }

  private run(fn: () => Promise<unknown>): void {
    if (!this.enabled) return;
    try {
      void fn();
    } catch {
      /* haptics unavailable — ignore. */
    }
  }
}
