import { Injectable, inject } from '@angular/core';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { ToastController } from '@ionic/angular';
import { filter } from 'rxjs/operators';

/**
 * Watches the Angular Service Worker for new versions and prompts the user
 * to reload. Solves the "PWA stays on old code until reinstall" problem on
 * iOS Safari, where the SW happily downloads a new bundle but never
 * activates it because users keep the app open from the home-screen icon.
 *
 * Two trigger paths:
 *  1. `versionUpdates$` emits `VERSION_READY` when a new bundle finishes
 *     downloading in the background (browser-driven, opportunistic).
 *  2. `checkForUpdate()` is called every 5 minutes while the app is open,
 *     so long-lived sessions still pick up production deploys.
 *
 * UX: a sticky top toast offers "Actualizar" / "Más tarde". The first
 *     activates + reloads immediately. The second silences the prompt
 *     for 60 s and re-arms.
 */
@Injectable({ providedIn: 'root' })
export class PwaUpdateService {
  private readonly sw = inject(SwUpdate);
  private readonly toastController = inject(ToastController);

  /** ms between automatic checkForUpdate() calls while the app is open. */
  private static readonly CHECK_INTERVAL_MS = 5 * 60 * 1000;

  /** Re-prompt cool-down after the user picks "Más tarde". */
  private static readonly REPROMPT_COOLDOWN_MS = 60 * 1000;

  private prompted = false;
  private intervalId: ReturnType<typeof setInterval> | null = null;

  /** Wire the listeners. Idempotent — calling twice is a no-op. */
  public init(): void {
    if (!this.sw.isEnabled) return;
    if (this.intervalId !== null) return;

    this.sw.versionUpdates
      .pipe(filter((evt): evt is VersionReadyEvent => evt.type === 'VERSION_READY'))
      .subscribe(() => {
        void this.promptUpdate();
      });

    // Kick an initial check shortly after start-up, then poll on interval.
    setTimeout(() => this.checkSilently(), 30_000);
    this.intervalId = setInterval(() => this.checkSilently(), PwaUpdateService.CHECK_INTERVAL_MS);
  }

  private async checkSilently(): Promise<void> {
    try {
      await this.sw.checkForUpdate();
    } catch {
      // Network blip / SW not yet registered — ignore, try again next tick.
    }
  }

  private async promptUpdate(): Promise<void> {
    if (this.prompted) return;
    this.prompted = true;

    const toast = await this.toastController.create({
      message: 'Hay una nueva versión de Sabios.',
      position: 'top',
      duration: 0,
      color: 'primary',
      cssClass: 'sabios-update-toast',
      buttons: [
        {
          text: 'Actualizar',
          side: 'end',
          handler: () => {
            void this.applyUpdate();
            return true;
          },
        },
        {
          text: 'Luego',
          role: 'cancel',
          handler: () => {
            setTimeout(() => {
              this.prompted = false;
            }, PwaUpdateService.REPROMPT_COOLDOWN_MS);
            return true;
          },
        },
      ],
    });
    await toast.present();
  }

  private async applyUpdate(): Promise<void> {
    try {
      await this.sw.activateUpdate();
    } catch {
      // Activation can fail if the page is mid-navigation — reload anyway,
      // the new SW takes over on next load.
    }
    document.location.reload();
  }
}
