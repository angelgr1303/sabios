import { Injectable, inject } from '@angular/core';
import { ModalController } from '@ionic/angular/standalone';
import { ComponentRef } from '@ionic/core';

export interface ModalOptions {
  component: ComponentRef;
  componentProps?: Record<string, unknown>;
  cssClass?: string | string[];
  backdropDismiss?: boolean;
}

/** Wrapper around Ionic's `ModalController`. Returns the modal dismiss payload. */
@Injectable({ providedIn: 'root' })
export class Modal {
  private readonly modalController = inject(ModalController);

  public async open<T = unknown>(options: ModalOptions): Promise<T | null> {
    const modal = await this.modalController.create({
      component: options.component,
      componentProps: options.componentProps,
      cssClass: options.cssClass,
      backdropDismiss: options.backdropDismiss ?? true,
    });
    await modal.present();
    const result = await modal.onWillDismiss();
    return (result.data as T) ?? null;
  }

  public async dismiss(data?: unknown): Promise<void> {
    await this.modalController.dismiss(data);
  }
}
