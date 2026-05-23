import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';
import { PasswordInputComponent } from '@app/ui/shared/components/password-input.component';
import { SabiosLogoComponent } from '@app/ui/shared/components/sabios-logo.component';
import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { AuthApi } from '@domain/service/api/auth.api';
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
    SabiosLogoComponent,
    SabiosHeaderComponent,
    PasswordInputComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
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
            <h1 class="font-display text-3xl font-extrabold tracking-tight">Bienvenido de nuevo</h1>
            <p class="text-sm text-white/70">Entra para ver tus ligas y predicciones.</p>
          </div>

          <!-- Glass card -->
          <div class="w-full max-w-md rounded-3xl bg-white/8 backdrop-blur-xl
                      ring-1 ring-white/15 shadow-sabios-card p-6">
            <form [formGroup]="form" (ngSubmit)="onSubmit()" class="flex flex-col gap-4">
              <div class="block">
                <span class="block text-[11px] uppercase tracking-[0.15em] font-semibold text-sabios-accent mb-1.5">
                  Correo electrónico
                </span>
                <div class="rounded-xl bg-white/8 ring-1 ring-white/15 focus-within:ring-2 focus-within:ring-sabios-accent
                            transition-all px-4">
                  <ion-input
                    type="email"
                    autocomplete="email"
                    inputmode="email"
                    formControlName="email"
                    placeholder="tu@correo.com"
                    class="sabios-glass-input">
                  </ion-input>
                </div>
              </div>

              <div class="block">
                <span class="block text-[11px] uppercase tracking-[0.15em] font-semibold text-sabios-accent mb-1.5">
                  Contraseña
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
                    Tu email aún no está verificado. Revisa tu bandeja de entrada (y la carpeta de spam) y pulsa el enlace de activación.
                  </p>
                  <p class="text-xs text-amber-200/60">
                    ¿No lo encuentras? Regístrate de nuevo para recibir otro enlace.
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
                Entrar
              </button>

              <div class="text-center -mt-1">
                <a class="text-xs text-white/70 hover:text-sabios-accent cursor-pointer" (click)="goForgot()">
                  ¿Olvidaste tu contraseña?
                </a>
              </div>
            </form>
          </div>

          <div class="mt-5 text-center text-sm text-white/70">
            ¿No tienes cuenta?
            <a class="text-sabios-accent font-semibold cursor-pointer hover:underline" (click)="goRegister()">
              Crea una
            </a>
          </div>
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
export class LoginPage extends BasePage implements OnInit {
  private readonly authApi = inject(AuthApi);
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
}
