import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { BaseComponent } from '@app/ui/shared/base/base.component';
import { AuthApi } from '@domain/service/api/auth.api';
import { Toast } from '@domain/ionic/toast.ionic';
import { Alert } from '@domain/ionic/alert.ionic';
import { defaultError } from '@domain/function/bus.helper';

/**
 * Slim amber strip shown at the top of every authenticated page until the
 * caller has verified their email. The "Reenviar enlace" link POSTs to
 * {@code /auth/resend-verification} and toasts feedback.
 *
 * <p>Auto-hides while {@code user.emailVerified} is true (or while the user
 * is still loading). Re-renders reactively as the auth store updates.</p>
 */
@Component({
  selector: 'app-email-verification-banner',
  standalone: true,
  imports: [CommonModule, IonicModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (visible) {
      <div class="w-full bg-amber-100 text-amber-900 border-b border-amber-200
                  px-4 py-2 text-xs sm:text-sm flex items-center gap-3 z-30">
        <ion-icon name="mail-unread-outline" class="text-base shrink-0"></ion-icon>
        <div class="flex-1 leading-snug">
          Verifica tu correo para no perder ninguna notificación.
        </div>
        <button
          type="button"
          (click)="resend()"
          [disabled]="sending"
          class="shrink-0 underline font-bold disabled:opacity-50">
          {{ sending ? 'Enviando…' : 'Reenviar enlace' }}
        </button>
      </div>
    }
  `,
})
export class EmailVerificationBannerComponent extends BaseComponent implements OnInit {
  private readonly authApi = inject(AuthApi);
  private readonly toast = inject(Toast);
  private readonly alert = inject(Alert);

  public visible = false;
  public sending = false;

  public ngOnInit(): void {
    this.subscribe(this.authApi.user$(), (user) => {
      // Show banner whenever we have a user AND emailVerified is explicitly
      // false. Treat undefined (older backends) as verified — better miss
      // than nag erroneously.
      this.visible = !!user && user.emailVerified === false;
    });
  }

  protected async resend(): Promise<void> {
    if (this.sending) return;
    this.sending = true;
    this.cdr.markForCheck();
    try {
      await this.authApi.resendVerification();
      await this.toast.show('Email enviado. Revisa tu bandeja.', 'success');
    } catch (err) {
      await this.alert.show({
        header: 'No se pudo enviar',
        message: defaultError(err, 'Inténtalo de nuevo en un momento.'),
        buttons: ['OK'],
      });
    } finally {
      this.sending = false;
      this.cdr.markForCheck();
    }
  }
}
