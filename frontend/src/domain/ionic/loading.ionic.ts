import { Injectable, inject } from '@angular/core';
import { LoadingController } from '@ionic/angular/standalone';

/** Wrapper around Ionic's `LoadingController`. Supports auto-dismiss. */
@Injectable({ providedIn: 'root' })
export class Loading {
  private readonly loadingController = inject(LoadingController);
  private current: HTMLIonLoadingElement | null = null;

  public async show(message = 'Loading...'): Promise<void> {
    if (this.current) return;
    this.current = await this.loadingController.create({
      message,
      cssClass: 'custom-loading',
      spinner: 'crescent',
    });
    await this.current.present();
  }

  public async hide(): Promise<void> {
    if (!this.current) return;
    await this.current.dismiss();
    this.current = null;
  }

  public async wrap<T>(promise: Promise<T>, message?: string): Promise<T> {
    try {
      await this.show(message);
      return await promise;
    } finally {
      await this.hide();
    }
  }
}
