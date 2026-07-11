import { Injectable, inject } from '@angular/core';
import { LoadingController } from '@ionic/angular';

/**
 * Wrapper around Ionic's `LoadingController`. Supports auto-dismiss.
 *
 * Reference-counted: concurrent `wrap()`/`show()` calls share a single
 * overlay and it only dismisses when the LAST caller finishes. The create
 * promise is shared so two near-simultaneous `show()` calls can never spawn
 * two overlays (the orphan of that race was a spinner that never closed).
 */
@Injectable({ providedIn: 'root' })
export class Loading {
  private readonly loadingController = inject(LoadingController);
  private current: Promise<HTMLIonLoadingElement> | null = null;
  private depth = 0;

  public async show(message = 'Cargando…'): Promise<void> {
    this.depth++;
    if (this.current) return;
    this.current = this.loadingController.create({
      message,
      cssClass: 'custom-loading',
      spinner: 'crescent',
    });
    const el = await this.current;
    if (this.depth === 0) {
      // Everyone hid before the overlay finished creating — never present it.
      this.current = null;
      await el.dismiss();
      return;
    }
    await el.present();
  }

  public async hide(): Promise<void> {
    if (this.depth > 0) this.depth--;
    if (this.depth > 0) return;
    const pending = this.current;
    if (!pending) return;
    this.current = null;
    const el = await pending;
    await el.dismiss();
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
