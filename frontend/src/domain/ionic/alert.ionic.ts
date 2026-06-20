import { Injectable, inject } from '@angular/core';
import { AlertController, Platform, AlertOptions } from '@ionic/angular';

/** Wrapper around Ionic's `AlertController` with sensible defaults. */
@Injectable({ providedIn: 'root' })
export class Alert {
  private readonly alertController = inject(AlertController);
  private readonly platform = inject(Platform);

  public async show(options: AlertOptions): Promise<void> {
    const alert = await this.alertController.create({
      backdropDismiss: true,
      ...options,
      // Always apply size + pre-line styles; merge with any caller cssClass.
      cssClass: this.mergeCss(options.cssClass),
    });
    await alert.present();
  }

  /**
   * Show a confirmation alert. Pass an optional `cssClass` to apply extra
   * styling (e.g. `'sabios-alert-coin'` to show the SabiCoin logo before the
   * message via a CSS `::before` rule in styles.scss).
   */
  public async confirm(header: string, message: string, cssClass?: string | string[]): Promise<boolean> {
    return new Promise<boolean>(async (resolve) => {
      const alert = await this.alertController.create({
        cssClass: this.mergeCss(cssClass),
        header,
        message,
        buttons: [
          { text: 'Cancelar', role: 'cancel', handler: () => resolve(false) },
          { text: 'OK', handler: () => resolve(true) },
        ],
      });
      await alert.present();
    });
  }

  /**
   * Always include `sabios-alert-preline` so any "\n" in messages becomes a
   * real line break (Ionic Alert escapes HTML, so "<br/>" would render
   * literally — see styles.scss).
   */
  private mergeCss(extra?: string | string[]): string[] {
    const base = [
      this.platform.is('mobile') || this.platform.is('hybrid') ? 'alert-modal-mobile' : 'alert-modal',
      'sabios-alert-preline',
    ];
    if (!extra) return base;
    return Array.isArray(extra) ? [...base, ...extra] : [...base, extra];
  }
}
