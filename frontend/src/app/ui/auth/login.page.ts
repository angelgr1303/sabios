import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { TranslocoModule } from '@ngneat/transloco';

import { BasePage } from '@app/ui/shared/base/base.page';
import { PasswordInputComponent } from '@app/ui/shared/components/password-input.component';
import { SabiosLogoComponent } from '@app/ui/shared/components/sabios-logo.component';
import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { AuthApi } from '@domain/service/api/auth.api';
import { GoogleAuthService } from '@domain/service/google/google-auth.service';
import { environment } from '@env/environment';
import { FormBuilderService } from '@domain/service/form/form.builder';
import { Login, emptyLogin } from '@domain/command/auth/login.command';
import { defaultError, isNetworkError, isHttpBusErrorResponse } from '@domain/function/bus.helper';

/**
 * Email + password login. Glassmorphic card layered over the Sabios hero
 * gradient. On success, lands the user on `/home`. On failure, shows an
 * Ionic alert with the backend's message (fallback: generic).
 */
@Component({
  selector: 'app-login-page',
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
        <!-- decorative spotlights -->
        <div class="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-sabios-accent/20 blur-[50px] pointer-events-none"></div>
        <div class="absolute -bottom-24 -left-20 w-72 h-72 rounded-full bg-blue-500/20 blur-[55px] pointer-events-none"></div>
        <div class="absolute top-40 left-10 text-2xl opacity-20" aria-hidden="true">⚽</div>
        <div class="absolute bottom-40 right-10 text-2xl opacity-20" aria-hidden="true">🏆</div>

        <app-sabios-header title="" backHref="/landing" [transparent]="true"></app-sabios-header>

        <div class="relative z-10 flex flex-col items-center justify-center px-6 pt-20"
             style="padding-bottom: calc(3rem + env(safe-area-inset-bottom));">
          <div class="w-full max-w-md flex flex-col items-center gap-4 mb-6 text-center">
            <app-sabios-logo [size]="92"></app-sabios-logo>
            <h1 class="font-display text-3xl font-extrabold tracking-tight">{{ t('auth.login.title') }}</h1>
            <p class="text-sm text-white/70">{{ t('auth.login.subtitle') }}</p>
          </div>

          <!-- Google sign-in (solo si la config OAuth está lista) -->
          @if (googleVisible) {
          <div class="w-full max-w-md flex flex-col items-center gap-4 mb-2">
            <button
              type="button"
              (click)="onGoogleLogin()"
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
              {{ t('auth.login.google') }}
            </button>

            <div class="w-full flex items-center gap-3">
              <div class="flex-1 h-px bg-white/15"></div>
              <span class="text-xs text-white/50 uppercase tracking-widest">{{ t('common.or') }}</span>
              <div class="flex-1 h-px bg-white/15"></div>
            </div>
          </div>
          }

          <!-- Glass card -->
          <div class="w-full max-w-md rounded-3xl bg-white/8 backdrop-blur-xl
                      ring-1 ring-white/15 shadow-sabios-card p-6">
            <form [formGroup]="form" (ngSubmit)="onSubmit()" class="flex flex-col gap-4">
              <div class="block">
                <span class="block text-[11px] uppercase tracking-[0.15em] font-semibold text-sabios-accent mb-1.5">
                  {{ t('auth.login.emailLabel') }}
                </span>
                <div class="rounded-xl bg-white/8 ring-1 ring-white/15 focus-within:ring-2 focus-within:ring-sabios-accent
                            transition-all px-4">
                  <ion-input
                    type="email"
                    autocomplete="email"
                    inputmode="email"
                    formControlName="email"
                    [placeholder]="t('auth.login.emailPlaceholder')"
                    class="sabios-glass-input">
                  </ion-input>
                </div>
              </div>

              <div class="block">
                <span class="block text-[11px] uppercase tracking-[0.15em] font-semibold text-sabios-accent mb-1.5">
                  {{ t('auth.login.passwordLabel') }}
                </span>
                <app-password-input
                  controlName="password"
                  autocomplete="current-password"
                  placeholder="••••••••">
                </app-password-input>
              </div>

              @if (showEmailNotVerified) {
                <div class="rounded-xl bg-amber-500/15 ring-1 ring-amber-400/30 p-4 text-center">
                  <p class="text-sm text-amber-200 mb-2">
                    {{ t('auth.login.unverified') }}
                  </p>
                  <p class="text-xs text-amber-200/60">
                    {{ t('auth.login.unverifiedHint') }}
                  </p>
                </div>
              }

              <button
                type="submit"
                [disabled]="form.invalid"
                class="mt-2 w-full py-3.5 rounded-xl bg-sabios-gold text-sabios-primary
                       font-bold tracking-wide shadow-sabios-glow
                       hover:brightness-105 active:scale-[0.98] transition-all
                       disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none">
                {{ t('auth.login.submit') }}
              </button>

              <div class="text-center -mt-1">
                <a class="text-xs text-white/70 hover:text-sabios-accent cursor-pointer" (click)="goForgot()">
                  {{ t('auth.login.forgotPassword') }}
                </a>
              </div>
            </form>
          </div>

          <div class="mt-5 text-center text-sm text-white/70">
            <a class="text-sabios-accent font-semibold cursor-pointer hover:underline" (click)="goRegister()">
              {{ t('auth.login.noAccount') }}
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
export class LoginPage extends BasePage implements OnInit {
  private readonly authApi = inject(AuthApi);
  private readonly googleAuth = inject(GoogleAuthService);
  private readonly formBuilder = inject(FormBuilderService);

  public form!: FormGroup;
  private command: Login = emptyLogin();

  public showEmailNotVerified = false;

  public ngOnInit(): void {
    this.form = this.formBuilder.build(this.command as unknown as Record<string, unknown>, [
      { key: 'email', validators: [Validators.required, Validators.email] },
      { key: 'password', validators: [Validators.required, Validators.minLength(1)] },
    ]);
  }

  /** Botón Google visible solo si la config OAuth está lista (web usa GIS
   *  con el client id web; el gate maestro es environment.googleLoginEnabled). */
  protected get googleVisible(): boolean {
    return !!environment.googleLoginEnabled && !!environment.googleClientId;
  }

  public async onGoogleLogin(): Promise<void> {
    try {
      const idToken = await this.googleAuth.prompt();
      await this.loading.wrap(this.authApi.loginWithGoogle(idToken), 'Entrando...');
      await this.router.navigate(['/home']);
    } catch (err) {
      if (isNetworkError(err)) return;
      // User closed popup or GIS not loaded — silent fail
      const msg = (err as Error)?.message ?? '';
      if (msg.includes('not loaded') || msg.includes('not configured')) return;
      await this.alert.show({
        header: 'No se pudo iniciar sesión con Google',
        message: defaultError(err, 'Inténtalo de nuevo'),
        buttons: ['OK'],
      });
    }
  }

  public async onSubmit(): Promise<void> {
    if (this.form.invalid) return;
    this.showEmailNotVerified = false;
    try {
      await this.loading.wrap(this.authApi.login(this.form.getRawValue()), 'Entrando...');
      await this.router.navigate(['/home']);
    } catch (err) {
      if (isNetworkError(err)) return;
      if (this.isEmailNotVerifiedError(err)) {
        this.showEmailNotVerified = true;
        this.cdr.markForCheck();
        return;
      }
      if (this.isGoogleAccountError(err)) {
        await this.alert.show({
          header: 'Cuenta de Google',
          message: 'Esta cuenta fue creada con Google. Usa "Continuar con Google" para iniciar sesión.',
          buttons: ['OK'],
        });
        return;
      }
      await this.alert.show({
        header: 'No se pudo iniciar sesión',
        message: defaultError(err, 'Credenciales inválidas'),
        buttons: ['OK'],
      });
    }
  }

  protected async goRegister(): Promise<void> {
    await this.router.navigate(['/auth/register']);
  }

  protected async goForgot(): Promise<void> {
    await this.router.navigate(['/auth/forgot-password']);
  }

  private isEmailNotVerifiedError(err: unknown): boolean {
    if (!isHttpBusErrorResponse(err)) return false;
    return err.error.errors.some((e) => e.code === 'EMAIL_NOT_VERIFIED');
  }

  private isGoogleAccountError(err: unknown): boolean {
    if (!isHttpBusErrorResponse(err)) return false;
    return err.error.errors.some((e) => e.code === 'GOOGLE_ACCOUNT_NO_PASSWORD');
  }
}
