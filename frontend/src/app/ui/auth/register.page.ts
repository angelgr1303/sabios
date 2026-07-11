import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { TranslocoModule } from '@ngneat/transloco';

import { BasePage } from '@app/ui/shared/base/base.page';
import { PasswordInputComponent } from '@app/ui/shared/components/password-input.component';
import { SabiosLogoComponent } from '@app/ui/shared/components/sabios-logo.component';
import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { AuthApi } from '@domain/service/api/auth.api';
import { GoogleAuthService } from '@domain/service/google/google-auth.service';
// TODO(merge): sibling agent will provide `Register` + `emptyRegister()` at
// `@domain/command/auth/register.command`. Inline shape until then.
import { FormBuilderService } from '@domain/service/form/form.builder';
import { defaultError, isNetworkError, isHttpBusErrorResponse } from '@domain/function/bus.helper';

interface RegisterCommand {
  displayName: string;
  email: string;
  password: string;
  confirmPassword: string;
}

function emptyRegister(): RegisterCommand {
  return { displayName: '', email: '', password: '', confirmPassword: '' };
}

function passwordsMatchValidator(form: AbstractControl): ValidationErrors | null {
  const pw = form.get('password')?.value;
  const confirm = form.get('confirmPassword')?.value;
  return pw && confirm && pw !== confirm ? { passwordsDontMatch: true } : null;
}

/**
 * Mirrors the backend `PasswordPolicy`: at least 8 chars, at least one
 * letter, at least one digit. Surface as a friendly error so the user
 * doesn't bounce off the server response.
 */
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
 * New-account form. Min 8-char password strength, confirm field has to match,
 * display name is required. Once the API returns successfully the user is
 * already authenticated (the AuthApi stores the JWT) so we route to `/home`.
 */
@Component({
  selector: 'app-register-page',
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
        <div class="absolute top-32 right-8 text-2xl opacity-20" aria-hidden="true">⭐</div>
        <div class="absolute bottom-44 left-8 text-2xl opacity-20" aria-hidden="true">🥅</div>

        <app-sabios-header title="" backHref="/landing" [transparent]="true"></app-sabios-header>

        <div class="relative z-10 flex flex-col items-center justify-center px-6 pt-20" style="padding-bottom: calc(3rem + env(safe-area-inset-bottom));">
          <div class="w-full max-w-md flex flex-col items-center gap-3 mb-6 text-center">
            <app-sabios-logo [size]="84"></app-sabios-logo>
            <h1 class="font-display text-3xl font-extrabold tracking-tight">{{ t('auth.register.title') }}</h1>
            <p class="text-sm text-white/70">{{ t('auth.register.subtitle') }}</p>
          </div>

          <!-- Google sign-in -->
          <div class="w-full max-w-md flex flex-col items-center gap-4 mb-2">
            <button
              type="button"
              (click)="onGoogleRegister()"
              class="w-full flex items-center justify-center gap-3 py-3.5 rounded-xl
                     bg-white text-gray-700 font-semibold text-[15px]
                     shadow-md hover:shadow-lg hover:bg-gray-50
                     active:scale-[0.98] transition-all">
              <svg viewBox="0 0 24 24" width="20" height="20" xmlns="http://www.w3.org/2000/svg">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
              {{ t('auth.register.google') }}
            </button>

            <div class="w-full flex items-center gap-3">
              <div class="flex-1 h-px bg-white/15"></div>
              <span class="text-xs text-white/50 uppercase tracking-widest">{{ t('common.or') }}</span>
              <div class="flex-1 h-px bg-white/15"></div>
            </div>
          </div>

          <div class="w-full max-w-md rounded-3xl bg-white/8 backdrop-blur-xl
                      ring-1 ring-white/15 shadow-sabios-card p-6">
            <form [formGroup]="form" (ngSubmit)="onSubmit()" class="flex flex-col gap-3.5">
              <div class="block">
                <span class="block text-[11px] uppercase tracking-[0.15em] font-semibold text-sabios-accent mb-1.5">
                  {{ t('auth.register.nameLabel') }}
                </span>
                <div class="rounded-xl bg-white/8 ring-1 ring-white/15 focus-within:ring-2 focus-within:ring-sabios-accent transition-all px-4">
                  <ion-input
                    type="text"
                    autocomplete="name"
                    formControlName="displayName"
                    [placeholder]="t('auth.register.namePlaceholder')"
                    class="sabios-glass-input">
                  </ion-input>
                </div>
              </div>

              <div class="block">
                <span class="block text-[11px] uppercase tracking-[0.15em] font-semibold text-sabios-accent mb-1.5">
                  {{ t('auth.register.emailLabel') }}
                </span>
                <div class="rounded-xl bg-white/8 ring-1 ring-white/15 focus-within:ring-2 focus-within:ring-sabios-accent transition-all px-4">
                  <ion-input
                    type="email"
                    autocomplete="email"
                    inputmode="email"
                    formControlName="email"
                    [placeholder]="t('auth.register.emailPlaceholder')"
                    class="sabios-glass-input">
                  </ion-input>
                </div>
              </div>

              <div class="block">
                <span class="block text-[11px] uppercase tracking-[0.15em] font-semibold text-sabios-accent mb-1.5">
                  {{ t('auth.register.passwordLabel') }}
                </span>
                <app-password-input
                  controlName="password"
                  autocomplete="new-password"
                  [placeholder]="t('auth.register.passwordHint')">
                </app-password-input>
                @if (form.get('password')?.touched && form.get('password')?.errors?.['minlength']) {
                  <p class="text-xs text-red-300 px-1 mt-1">{{ t('auth.register.passwordMinError') }}</p>
                }
                @if (form.get('password')?.touched && form.get('password')?.errors?.['passwordComplexity']) {
                  <p class="text-xs text-red-300 px-1 mt-1">{{ t('auth.register.passwordFormatHint') }}</p>
                }
              </div>

              <div class="block">
                <span class="block text-[11px] uppercase tracking-[0.15em] font-semibold text-sabios-accent mb-1.5">
                  {{ t('auth.register.confirmPasswordLabel') }}
                </span>
                <app-password-input
                  controlName="confirmPassword"
                  autocomplete="new-password"
                  placeholder="••••••••">
                </app-password-input>
              </div>

              <p class="text-[11px] text-white/50 px-1">{{ t('auth.register.confirmPasswordHint') }}</p>

              @if (form.errors?.['passwordsDontMatch'] && form.get('confirmPassword')?.touched) {
                <p class="text-xs text-red-300 px-1">{{ t('auth.register.passwordsMismatch') }}</p>
              }

              <button
                type="submit"
                [disabled]="form.invalid"
                class="mt-2 w-full py-3.5 rounded-xl bg-sabios-gold text-sabios-primary
                       font-bold tracking-wide shadow-sabios-glow
                       hover:brightness-105 active:scale-[0.98] transition-all
                       disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none">
                {{ t('auth.register.submit') }}
              </button>
            </form>
          </div>

          <div class="mt-5 text-center text-sm text-white/70">
            <a class="text-sabios-accent font-semibold cursor-pointer hover:underline" (click)="goLogin()">
              {{ t('auth.register.hasAccount') }}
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
export class RegisterPage extends BasePage implements OnInit {
  // TODO(merge): swap to a typed `register()` once `AuthApi.register` is added by the sibling.
  private readonly authApi = inject(AuthApi) as unknown as { register?(c: RegisterCommand): Promise<void> } & AuthApi;
  private readonly googleAuth = inject(GoogleAuthService);
  private readonly formBuilder = inject(FormBuilderService);

  public form!: FormGroup;
  private command: RegisterCommand = emptyRegister();

  public ngOnInit(): void {
    this.form = this.formBuilder.build(this.command as unknown as Record<string, unknown>, [
      { key: 'displayName', validators: [Validators.required, Validators.maxLength(60)] },
      { key: 'email', validators: [Validators.required, Validators.email] },
      { key: 'password', validators: [Validators.required, Validators.minLength(8), passwordComplexityValidator] },
      { key: 'confirmPassword', validators: [Validators.required, Validators.minLength(8)] },
    ]);
    this.form.setValidators(passwordsMatchValidator);
    this.form.updateValueAndValidity({ emitEvent: false });
  }

  public async onGoogleRegister(): Promise<void> {
    try {
      const idToken = await this.googleAuth.prompt();
      await this.loading.wrap(this.authApi.loginWithGoogle(idToken), 'Creando cuenta...');
      // Google users are pre-verified — skip check-inbox, go straight to home.
      await this.router.navigate(['/home']);
    } catch (err) {
      if (isNetworkError(err)) return;
      const msg = (err as Error)?.message ?? '';
      if (msg.includes('not loaded') || msg.includes('not configured')) return;
      await this.alert.show({
        header: 'No se pudo continuar con Google',
        message: defaultError(err, 'Inténtalo de nuevo'),
        buttons: ['OK'],
      });
    }
  }

  public async onSubmit(): Promise<void> {
    if (this.form.invalid) return;
    const value = this.form.getRawValue() as RegisterCommand;
    try {
      if (!this.authApi.register) {
        // TODO(merge): remove this branch once sibling adds AuthApi.register.
        throw new Error('Registro no disponible en esta versión.');
      }
      await this.loading.wrap(this.authApi.register(value), 'Creando cuenta...');
      await this.router.navigate(['/auth/check-inbox'], {
        queryParams: { email: value.email },
      });
    } catch (err) {
      // ApiClient already shows "Sin conexión con el servidor" for status=0;
      // suppress this follow-up to avoid two stacked modals.
      if (isNetworkError(err)) return;
      await this.alert.show({
        header: 'No se pudo crear la cuenta',
        message: defaultError(err, 'Inténtalo de nuevo en un momento'),
        buttons: ['OK'],
      });
    }
  }

  protected async goLogin(): Promise<void> {
    await this.router.navigate(['/auth/login']);
  }
}
