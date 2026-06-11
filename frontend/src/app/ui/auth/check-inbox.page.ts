import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { TranslocoModule } from '@ngneat/transloco';

import { BasePage } from '@app/ui/shared/base/base.page';
import { SabiosLogoComponent } from '@app/ui/shared/components/sabios-logo.component';
import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { AuthApi } from '@domain/service/api/auth.api';
import { MeApi } from '@domain/service/api/me.api';
import { AuthStore } from '@domain/store/auth/auth.store';
import { SabiosBootstrap } from '@domain/service/bootstrap/bootstrap';
import { defaultError, isNetworkError } from '@domain/function/bus.helper';

/**
 * Post-registration interstitial: tells the user to check their inbox for
 * the verification email. Offers a resend button and a "continue to login"
 * escape hatch.
 *
 * The user's email is read from:
 *  1. The `email` query-param (set by the register page), or
 *  2. The auth store (the user is authenticated after register).
 */
@Component({
  selector: 'app-check-inbox-page',
  standalone: true,
  imports: [CommonModule, IonicModule, TranslocoModule, SabiosLogoComponent, SabiosHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
    <ion-content class="ion-no-padding" [scrollY]="true">
      <div class="relative w-full min-h-full overflow-x-hidden bg-sabios-hero text-white">
        <div class="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-sabios-accent/20 blur-[50px] pointer-events-none"></div>
        <div class="absolute -bottom-24 -left-20 w-72 h-72 rounded-full bg-blue-500/20 blur-[50px] pointer-events-none"></div>

        <!-- No header back button; the "back to home" link below is the escape
             hatch so a wrong-email registrant isn't stranded here. -->

        <div class="relative z-10 flex flex-col items-center justify-center px-6 pt-20"
             style="padding-bottom: calc(3rem + env(safe-area-inset-bottom));">
          <app-sabios-logo [size]="92"></app-sabios-logo>

          <div class="mt-6 w-full max-w-md rounded-3xl bg-white/8 backdrop-blur-xl ring-1 ring-white/15 shadow-sabios-card p-6 text-center">
            <div class="text-5xl mb-3" aria-hidden="true">✉️</div>
            <h1 class="font-display text-2xl font-extrabold mb-2">{{ t('auth.checkInbox.title') }}</h1>
            <p class="text-sm text-white/70 mb-5">
              {{ t('auth.checkInbox.subtitle') }}
              <span class="font-semibold text-white">{{ email }}</span>.
              {{ t('auth.checkInbox.instructions') }}
            </p>

            <button
              type="button"
              (click)="resend()"
              [disabled]="resending || resendCooldown"
              class="w-full py-3 rounded-xl bg-sabios-gold text-sabios-primary
                     font-bold tracking-wide shadow-sabios-glow
                     hover:brightness-105 active:scale-[0.98] transition-all
                     disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none">
              @if (resending) {
                {{ t('auth.checkInbox.sending') }}
              } @else if (resendCooldown) {
                {{ t('auth.checkInbox.resent') }}
              } @else {
                {{ t('auth.checkInbox.resend') }}
              }
            </button>

            <button
              type="button"
              (click)="checkVerified()"
              [disabled]="checking"
              class="mt-3 w-full py-3 rounded-xl bg-white/10 text-white
                     font-semibold tracking-wide ring-1 ring-white/15
                     hover:bg-white/15 active:scale-[0.98] transition-all
                     disabled:opacity-50">
              {{ checking ? t('auth.checkInbox.checking') : t('auth.checkInbox.continue') }}
            </button>

            <p class="mt-4 text-xs text-white/40">
              {{ t('auth.checkInbox.wrongEmail') }}
              <span class="text-white/60">contacto&#64;sabiosporra.com</span>
            </p>

            <button
              type="button"
              (click)="goHome()"
              class="mt-4 text-sm text-white/60 underline underline-offset-4
                     hover:text-white active:scale-[0.98] transition-all">
              {{ t('auth.checkInbox.backHome') }}
            </button>
          </div>
        </div>
      </div>
    </ion-content>
    </ng-container>
  `,
  styles: [`
    :host { --ion-background-color: #04102a; }
    ion-content { --background: #04102a; }
  `],
})
export class CheckInboxPage extends BasePage implements OnInit {
  private readonly authApi = inject(AuthApi);
  private readonly authStore = inject(AuthStore);

  public email = '';
  public resending = false;
  public resendCooldown = false;

  public ngOnInit(): void {
    // Prefer the query-param; fall back to the auth store user.
    const qp = this.route.snapshot.queryParamMap.get('email');
    if (qp) {
      this.email = qp;
    } else {
      const user = this.authStore.syncUser();
      this.email = user?.email ?? '';
    }
  }

  protected async resend(): Promise<void> {
    if (this.resending || this.resendCooldown) return;
    this.resending = true;
    this.cdr.markForCheck();
    try {
      await this.authApi.resendVerification();
      this.resending = false;
      this.resendCooldown = true;
      this.cdr.markForCheck();
      // Allow re-sending after 30 seconds.
      setTimeout(() => {
        this.resendCooldown = false;
        this.cdr.markForCheck();
      }, 30_000);
    } catch (err) {
      this.resending = false;
      this.cdr.markForCheck();
      if (isNetworkError(err)) return;
      await this.alert.show({
        header: 'Error',
        message: defaultError(err, 'No se pudo reenviar el email.'),
        buttons: ['OK'],
      });
    }
  }

  private readonly meApi = inject(MeApi);
  private readonly bootstrap = inject(SabiosBootstrap);
  protected checking = false;

  protected async checkVerified(): Promise<void> {
    this.checking = true;
    this.cdr.markForCheck();
    try {
      await this.meApi.fetchMe();
      const user = this.meApi.syncMe();
      if (user?.emailVerified) {
        await this.router.navigate(['/home']);
      } else {
        await this.toast.show('Todavía no has verificado tu email. Revisa tu bandeja.', 'warning');
      }
    } catch {
      this.bootstrap.resetAllStores();
      await this.router.navigate(['/auth/login']);
    }
    this.checking = false;
    this.cdr.markForCheck();
  }

  /**
   * Escape hatch: a user who registered with the wrong email would otherwise be
   * stranded here. We can't send them to /home — UserGuard bounces unverified
   * users straight back to this screen — so we log them out (clearing the token)
   * and return to the public landing, where they can register again with the
   * correct email or log into another account.
   */
  protected async goHome(): Promise<void> {
    this.bootstrap.resetAllStores();
    await this.router.navigate(['/']);
  }
}
