import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';
import { PasswordInputComponent } from '@app/ui/shared/components/password-input.component';
import { SabiosLogoComponent } from '@app/ui/shared/components/sabios-logo.component';
import { AuthApi } from '@domain/service/api/auth.api';
import { SocialAuthService } from '@domain/service/auth/social-auth.service';
import { HapticsService } from '@domain/service/haptics/haptics.service';
import { FormBuilderService } from '@domain/service/form/form.builder';
import { defaultError, isNetworkError } from '@domain/function/bus.helper';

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
 * Native mobile sign-up. Mirrors the registration logic of {@link RegisterPage}
 * (same validators, same `AuthApi.register` / Google sign-up, same post-register
 * navigation to check-inbox or `/home`) with a mobile-first premium glass shell
 * and inline Spanish copy.
 */
@Component({
  selector: 'app-app-register-page',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    IonicModule,
    SabiosLogoComponent,
    PasswordInputComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-content class="ion-no-padding" [scrollY]="false">
      <div class="reg relative w-full h-full overflow-hidden bg-sabios-hero text-white flex flex-col"
           style="padding-top: calc(env(safe-area-inset-top) + 1.25rem);
                  padding-bottom: calc(env(safe-area-inset-bottom) + 0.75rem);">
        <div class="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-sabios-accent/20 blur-[50px] pointer-events-none"></div>
        <div class="absolute -bottom-24 -left-20 w-72 h-72 rounded-full bg-blue-500/20 blur-[55px] pointer-events-none"></div>

        <!-- Header -->
        <div class="relative z-10 shrink-0 flex flex-col items-center gap-1.5 px-6 text-center">
          <app-sabios-logo [size]="56" [priority]="true"></app-sabios-logo>
          <h1 class="font-display text-2xl font-extrabold tracking-tight">Crea tu cuenta</h1>
        </div>

        <!-- Form fills remaining height -->
        <div class="relative z-10 flex-1 min-h-0 flex flex-col justify-center px-6">
          <div class="w-full max-w-md mx-auto">
            @if (googleVisible) {
            <button
              type="button"
              (click)="onGoogleRegister()"
              class="w-full flex items-center justify-center gap-2.5 py-3 rounded-xl
                     bg-white text-gray-700 font-semibold text-[15px]
                     shadow-md active:scale-[0.98] transition-all">
              <svg viewBox="0 0 24 24" width="18" height="18" xmlns="http://www.w3.org/2000/svg">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
              Continuar con Google
            </button>
            }
            @if (appleVisible) {
              <button
                type="button"
                (click)="onAppleLogin()"
                class="w-full flex items-center justify-center gap-3 py-3.5 rounded-xl
                       bg-black text-white font-semibold text-[15px]
                       ring-1 ring-white/20 shadow-md hover:bg-gray-900
                       active:scale-[0.98] transition-all">
                <svg viewBox="0 0 24 24" width="20" height="20" xmlns="http://www.w3.org/2000/svg" fill="currentColor" aria-hidden="true">
                  <path d="M16.365 12.79c-.024-2.44 1.994-3.61 2.085-3.668-1.136-1.662-2.903-1.89-3.53-1.915-1.503-.152-2.933.885-3.695.885-.76 0-1.938-.863-3.186-.84-1.64.024-3.152.953-3.995 2.42-1.704 2.953-.435 7.326 1.224 9.723.81 1.173 1.775 2.49 3.042 2.443 1.22-.049 1.681-.79 3.157-.79 1.475 0 1.89.79 3.185.766 1.316-.024 2.148-1.196 2.953-2.373.93-1.36 1.313-2.677 1.335-2.745-.029-.013-2.561-.983-2.575-3.906zM13.94 5.62c.672-.815 1.126-1.947 1.002-3.075-.968.04-2.14.645-2.835 1.458-.622.72-1.167 1.872-1.02 2.976 1.08.084 2.18-.548 2.853-1.36z"/>
                </svg>
                Continuar con Apple
              </button>
            }

            @if (googleVisible || appleVisible) {
              <div class="w-full flex items-center gap-3 my-3">
                <div class="flex-1 h-px bg-white/15"></div>
                <span class="text-[11px] text-white/50 uppercase tracking-widest">o con tu correo</span>
                <div class="flex-1 h-px bg-white/15"></div>
              </div>
            }

            <div class="rounded-2xl bg-white/8 backdrop-blur-xl ring-1 ring-white/15 shadow-sabios-card p-4">
              <form [formGroup]="form" (ngSubmit)="onSubmit()" class="flex flex-col gap-2.5">
                <div class="rounded-xl bg-white/8 ring-1 ring-white/15 focus-within:ring-2 focus-within:ring-sabios-accent transition-all px-4">
                  <ion-input type="text" autocomplete="name" formControlName="displayName"
                             placeholder="Tu nombre" class="sabios-glass-input"></ion-input>
                </div>
                <div class="rounded-xl bg-white/8 ring-1 ring-white/15 focus-within:ring-2 focus-within:ring-sabios-accent transition-all px-4">
                  <ion-input type="email" autocomplete="email" inputmode="email" formControlName="email"
                             placeholder="tu@correo.com" class="sabios-glass-input"></ion-input>
                </div>
                <app-password-input controlName="password" autocomplete="new-password"
                                    placeholder="Contraseña (mín. 8)"></app-password-input>
                <app-password-input controlName="confirmPassword" autocomplete="new-password"
                                    placeholder="Repite la contraseña"></app-password-input>

                @if (form.get('password')?.touched && form.get('password')?.errors?.['passwordComplexity']) {
                  <p class="text-[11px] text-red-300 px-1 -mt-1">Incluye al menos una letra y un número.</p>
                } @else if (form.errors?.['passwordsDontMatch'] && form.get('confirmPassword')?.touched) {
                  <p class="text-[11px] text-red-300 px-1 -mt-1">Las contraseñas no coinciden.</p>
                }

                <button
                  type="submit"
                  [disabled]="form.invalid"
                  class="mt-1 w-full py-3.5 rounded-xl bg-sabios-gold text-sabios-primary
                         font-bold tracking-wide shadow-sabios-glow active:scale-[0.98] transition-all
                         disabled:opacity-50 disabled:shadow-none">
                  Crear cuenta
                </button>
              </form>
            </div>
          </div>
        </div>

        <!-- Footer -->
        <div class="relative z-10 shrink-0 text-center text-sm text-white/70 px-6">
          <a class="text-sabios-accent font-semibold cursor-pointer" (click)="goLogin()">
            ¿Ya tienes cuenta? Inicia sesión
          </a>
        </div>
      </div>
    </ion-content>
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
export class AppRegisterPage extends BasePage implements OnInit {
  // Matches RegisterPage: `AuthApi.register` is provided by the auth sibling.
  private readonly authApi = inject(AuthApi) as unknown as { register?(c: RegisterCommand): Promise<void> } & AuthApi;
  private readonly socialAuth = inject(SocialAuthService);
  private readonly formBuilder = inject(FormBuilderService);
  private readonly haptics = inject(HapticsService);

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

  /** Botones sociales gateados por configuración (sin keys → ocultos). */
  protected get googleVisible(): boolean { return this.socialAuth.googleAvailable(); }
  protected get appleVisible(): boolean { return this.socialAuth.appleAvailable(); }

  public async onAppleLogin(): Promise<void> {
    this.haptics.tap();
    try {
      const { identityToken, displayName } = await this.socialAuth.loginApple();
      // Los usuarios de Apple llegan verificados — directo a home, como Google.
      await this.loading.wrap(this.authApi.loginWithApple(identityToken, displayName), 'Creando cuenta...');
      await this.router.navigate(['/home']);
    } catch (err) {
      if (isNetworkError(err)) return;
      const msg = (err as Error)?.message ?? '';
      if (msg.toLowerCase().includes('cancel')) return;
      await this.alert.show({
        header: 'No se pudo crear la cuenta con Apple',
        message: defaultError(err, 'Inténtalo de nuevo'),
        buttons: ['OK'],
      });
    }
  }

  public async onGoogleRegister(): Promise<void> {
    this.haptics.tap();
    try {
      const idToken = await this.socialAuth.loginGoogle();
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
    this.haptics.tap();
    const value = this.form.getRawValue() as RegisterCommand;
    try {
      if (!this.authApi.register) {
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
    this.haptics.tap();
    await this.router.navigate(['/app-login']);
  }
}
