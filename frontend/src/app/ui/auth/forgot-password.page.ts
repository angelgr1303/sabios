import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { TranslocoModule } from '@ngneat/transloco';

import { BasePage } from '@app/ui/shared/base/base.page';
import { SabiosLogoComponent } from '@app/ui/shared/components/sabios-logo.component';
import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { AuthApi } from '@domain/service/api/auth.api';
import { defaultError } from '@domain/function/bus.helper';

/**
 * Public page where a user with no session can request a password-reset link.
 *
 * <p>The backend's response is intentionally vague — we never leak whether an
 * email is registered. The success copy reflects that: "if your email is
 * registered, you'll get a link shortly".</p>
 */
@Component({
  selector: 'app-forgot-password-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, IonicModule, TranslocoModule, SabiosLogoComponent, SabiosHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
    <ion-content class="ion-no-padding" [scrollY]="true">
      <div class="relative w-full min-h-full overflow-x-hidden bg-sabios-hero text-white">
        <div class="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-sabios-accent/20 blur-[50px] pointer-events-none"></div>
        <div class="absolute -bottom-24 -left-20 w-72 h-72 rounded-full bg-blue-500/20 blur-[55px] pointer-events-none"></div>

        <app-sabios-header title="" backHref="/auth/login" [transparent]="true"></app-sabios-header>

        <div class="relative z-10 flex flex-col items-center justify-center px-6 pt-20" style="padding-bottom: calc(3rem + env(safe-area-inset-bottom));">
          <div class="w-full max-w-md flex flex-col items-center gap-4 mb-6 text-center">
            <app-sabios-logo [size]="84"></app-sabios-logo>
            <h1 class="font-display text-3xl font-extrabold tracking-tight">{{ t('auth.forgotPassword.title') }}</h1>
            <p class="text-sm text-white/70">{{ t('auth.forgotPassword.subtitle') }}</p>
          </div>

          <div class="w-full max-w-md rounded-3xl bg-white/8 backdrop-blur-xl ring-1 ring-white/15 shadow-sabios-card p-6">
            @if (!sent) {
              <form [formGroup]="form" (ngSubmit)="onSubmit()" class="flex flex-col gap-4">
                <div class="block">
                  <span class="block text-[11px] uppercase tracking-[0.15em] font-semibold text-sabios-accent mb-1.5">
                    {{ t('auth.forgotPassword.emailLabel') }}
                  </span>
                  <div class="rounded-xl bg-white/8 ring-1 ring-white/15 focus-within:ring-2 focus-within:ring-sabios-accent transition-all px-4">
                    <ion-input
                      type="email"
                      autocomplete="email"
                      inputmode="email"
                      formControlName="email"
                      [placeholder]="t('auth.forgotPassword.emailPlaceholder')"
                      class="sabios-glass-input">
                    </ion-input>
                  </div>
                </div>
                <button
                  type="submit"
                  [disabled]="form.invalid"
                  class="mt-2 w-full py-3.5 rounded-xl bg-sabios-gold text-sabios-primary
                         font-bold tracking-wide shadow-sabios-glow
                         hover:brightness-105 active:scale-[0.98] transition-all
                         disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none">
                  {{ t('auth.forgotPassword.submit') }}
                </button>
              </form>
            } @else {
              <div class="text-center text-white/90 flex flex-col items-center gap-3">
                <div class="text-4xl">📬</div>
                <p class="text-sm leading-relaxed">
                  {{ t('auth.forgotPassword.success') }}
                </p>
                <button
                  type="button"
                  (click)="goLogin()"
                  class="mt-2 w-full py-3 rounded-xl bg-sabios-gold text-sabios-primary
                         font-bold tracking-wide shadow-sabios-glow">
                  {{ t('auth.forgotPassword.backHome') }}
                </button>
              </div>
            }
          </div>

          <div class="mt-5 text-center text-sm text-white/70">
            <a class="text-sabios-accent font-semibold cursor-pointer hover:underline" (click)="goLogin()">
              {{ t('auth.forgotPassword.backLogin') }}
            </a>
          </div>
        </div>
      </div>
    </ion-content>
    </ng-container>
  `,
  styles: [`
    :host { --ion-background-color: #04102a; }
    ion-content { --background: #04102a; }
    .sabios-glass-input {
      --color: #ffffff;
      --placeholder-color: rgba(255, 255, 255, 0.4);
      --placeholder-opacity: 1;
      --padding-start: 0;
      --padding-end: 0;
      --background: transparent;
      font-size: 16px;
      font-weight: 500;
    }
  `],
})
export class ForgotPasswordPage extends BasePage implements OnInit {
  private readonly authApi = inject(AuthApi);
  private readonly fb = inject(FormBuilder);

  public form!: FormGroup;
  public sent = false;

  public ngOnInit(): void {
    this.form = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
    });
  }

  public async onSubmit(): Promise<void> {
    if (this.form.invalid) return;
    const email = (this.form.value.email as string).trim();
    try {
      await this.loading.wrap(this.authApi.forgotPassword(email), 'Enviando…');
      this.sent = true;
      this.cdr.markForCheck();
    } catch (err) {
      // Fail-soft: surface the generic success even on transient errors —
      // we don't want to leak the email-existence signal here either.
      this.sent = true;
      this.cdr.markForCheck();
      // Still log for the operator.
      // eslint-disable-next-line no-console
      console.info('[forgot-password]', defaultError(err));
    }
  }

  protected async goLogin(): Promise<void> {
    await this.router.navigate(['/auth/login']);
  }
}
