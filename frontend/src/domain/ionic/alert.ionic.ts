import { Injectable, inject } from '@angular/core';
import { AlertController, Platform, AlertOptions } from '@ionic/angular/standalone';

/** Wrapper around Ionic's `AlertController` with sensible defaults. */
@Injectable({ providedIn: 'root' })
export class Alert {
  private readonly alertController = inject(AlertController);
  private readonly platform = inject(Platform);

  public async show(options: AlertOptions): Promise<void> {
    const alert = await this.alertController.create({
      cssClass: this.cssClass(),
      backdropDismiss: true,
      ...options,
    });
    await alert.present();
  }

  public async confirm(header: string, message: string): Promise<boolean> {
    return new Promise<boolean>(async (resolve) => {
      const alert = await this.alertController.create({
        cssClass: this.cssClass(),
        header,
        message,
        buttons: [
          { text: 'Cancel', role: 'cancel', handler: () => resolve(false) },
          { text: 'OK', handler: () => resolve(true) },
        ],
      });
      await alert.present();
    });
  }

  private cssClass(): string {
    const isMobile = this.platform.is('mobile') || this.platform.is('hybrid');
    return isMobile ? 'alert-modal-mobile' : 'alert-modal';
  }
}
