import { Directive, inject } from '@angular/core';
import { ModalController } from '@ionic/angular/standalone';
import { BaseComponent } from './base.component';

/**
 * Base modal component.
 *
 * Provides `dismiss()` and `dismissWith(data)` using Ionic's `ModalController`
 * while preserving auto-unsubscribe via `BaseComponent`.
 */
@Directive()
export abstract class BaseModal extends BaseComponent {
  protected readonly modalController = inject(ModalController);

  public dismiss(): Promise<boolean> {
    return this.modalController.dismiss();
  }

  public dismissWith<T>(data: T): Promise<boolean> {
    return this.modalController.dismiss(data);
  }
}
