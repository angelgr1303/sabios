import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { TranslocoModule } from '@ngneat/transloco';

import { BasePage } from '@app/ui/shared/base/base.page';
import { PasswordInputComponent } from '@app/ui/shared/components/password-input.component';
import { SabiosLogoComponent } from '@app/ui/shared/components/sabios-logo.component';
import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { AuthApi } from '@domain/service/api/auth.api';
import { defaultError, isNetworkError } from '@domain/function/bus.helper';

function passwordsMatchValidator(form: AbstractControl): ValidationErrors | null {
  const pw = form.get('newPassword')?.value;
  const confirm = form.get('confirmPassword')?.value;
  return pw && confirm && pw !== confirm ? { passwordsDontMatch: true } : null;
}

/** Mirrors the backend `PasswordPolicy` — 8+ chars, letter + digit. */
function passwordComplexityValidator(control: AbstractControl): ValidationErrors | null {
  const value: string = control.value ?? '';
  if (!value) return null;
  const hasLetter = /[A-Za-z]/.test(value);
  const hasDigit = /\d/.test(value);
  if (!hasLetter || !hasDigit) {
    return { passwordComplexity: true };
  }
  return null;
}

/**
 * Public page reached via the magic-link email. Takes the {@code ?token=}
 * query param and exchanges it (together with a new password) for an
 * activated account. Then bounces back to {@code /auth/login}.
 */
@Component({
  selector: 'app-reset-password-page',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    IonicModule,
    TranslocoModule,
    SabiosLogoComponent,
    SabiosHeaderComponent,
    PasswordInputComponent,
  ],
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
            <h1 class="font-display text-3xl font-extrabold tracking-tight">{{ t('auth.resetPassword.title') }}</h1>
            <p class="text-sm text-white/70">{{ t('auth.resetPassword.subtitle') }}</p>
          </div>

          <div class="w-full max-w-md rounded-3xl bg-white/8 backdrop-blur-xl ring-1 ring-white/15 shadow-sabios-card p-6">
            @if (!token) {
              <p class="text-sm text-red-300 text-center">{{ t('auth.resetPassword.invalidLink') }}</p>
              <button
                type="button"
                (click)="goForgot()"
                class="mt-4 w-full py-3 rounded-xl bg-sabios-gold text-sabios-primary
                       font-bold tracking-wide shadow-sabios-glow">
                {{ t('auth.resetPassword.requestNewLink') }}
              </button>
            } @else {
              <form [formGroup]="form" (ngSubmit)="onSubmit()" class="flex flex-col gap-3.5">
                <div class="block">
                  <span class="block text-[11px] uppercase tracking-[0.15em] font-semibold text-sabios-accent mb-1.5">
                    {{ t('auth.resetPassword.newPasswordLabel') }}
                  </span>
                  <app-password-input
                    controlName="newPassword"
                    autocomplete="new-password"
                    [placeholder]="t('auth.resetPassword.passwordHint')">
                  </app-password-input>
                  @if (form.get('newPassword')?.touched && form.get('newPassword')?.errors?.['minlength']) {
                    <p class="text-xs text-red-300 px-1 mt-1">{{ t('auth.resetPassword.passwordMinError') }}</p>
                  }
                  @if (form.get('newPassword')?.touched && form.get('newPassword')?.errors?.['passwordComplexity']) {
                    <p class="text-xs text-red-300 px-1 mt-1">{{ t('auth.resetPassword.passwordFormatHint') }}</p>
                  }
                </div>
                <div class="block">
                  <span class="block text-[11px] uppercase tracking-[0.15em] font-semibold text-sabios-accent mb-1.5">
                    {{ t('auth.resetPassword.confirmPasswordLabel') }}
                  </span>
                  <app-password-input
                    controlName="confirmPassword"
                    autocomplete="new-password"
                    placeholder="••••••••">
                  </app-password-input>
                </div>
                @if (form.errors?.['passwordsDontMatch'] && form.get('confirmPassword')?.touched) {
                  <p class="text-xs text-red-300 px-1">{{ t('auth.resetPassword.passwordsMismatch') }}</p>
                }
                <button
                  type="submit"
                  [disabled]="form.invalid"
                  class="mt-2 w-full py-3.5 rounded-xl bg-sabios-gold text-sabios-primary
                         font-bold tracking-wide shadow-sabios-glow
                         hover:brightness-105 active:scale-[0.98] transition-all
                         disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none">
                  {{ t('auth.resetPassword.submit') }}
                </button>
              </form>
            }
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
export class ResetPasswordPage extends BasePage implements OnInit {
  private readonly authApi = inject(AuthApi);
  private readonly fb = inject(FormBuilder);

  public form!: FormGroup;
  public token: string | null = null;

  public ngOnInit(): void {
    this.token = this.route.snapshot.queryParamMap.get('token');
    this.form = this.fb.group(
      {
        newPassword: ['', [Validators.required, Validators.minLength(8), passwordComplexityValidator]],
        confirmPassword: ['', [Validators.required, Validators.minLength(8)]],
      },
      { validators: [passwordsMatchValidator] },
    );
  }

  public async onSubmit(): Promise<void> {
    if (this.form.invalid || !this.token) return;
    const { newPassword } = this.form.value as { newPassword: string };
    try {
      await this.loading.wrap(this.authApi.resetPassword(this.token, newPassword), 'Actualizando…');
      await this.toast.show('Contraseña actualizada. Inicia sesión.', 'success');
      await this.router.navigate(['/auth/login']);
    } catch (err) {
      // ApiClient already shows "Sin conexión con el servidor" for status=0;
      // suppress this follow-up to avoid two stacked modals.
      if (isNetworkError(err)) return;
      await this.alert.show({
        header: 'No se pudo cambiar la contraseña',
        message: defaultError(err, 'El enlace es inválido o ha caducado. Pide uno nuevo.'),
        buttons: ['OK'],
      });
    }
  }

  protected async goForgot(): Promise<void> {
    await this.router.navigate(['/auth/forgot-password']);
  }
}
