import { Injectable, inject } from '@angular/core';
import { ToastController } from '@ionic/angular';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

/** Wrapper around Ionic's `ToastController`. */
@Injectable({ providedIn: 'root' })
export class Toast {
  private readonly toastController = inject(ToastController);

  /**
   * Show a toast. Pass `icon` to display a leading icon (any registered
   * ionicon name, including the custom 'sabicoin'). Omit for icon-free toasts.
   */
  public async show(message: string, variant: ToastVariant = 'info', duration = 3000, icon?: string): Promise<void> {
    const toast = await this.toastController.create({
      message,
      duration,
      color: this.colorFor(variant),
      position: 'bottom',
      ...(icon ? { icon } : {}),
    });
    await toast.present();
  }

  private colorFor(variant: ToastVariant): string {
    switch (variant) {
      case 'success': return 'success';
      case 'error': return 'danger';
      case 'warning': return 'warning';
      default: return 'medium';
    }
  }
}
