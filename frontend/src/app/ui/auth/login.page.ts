import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';
import { AuthApi } from '@domain/service/api/auth.api';
import { FormBuilderService } from '@domain/service/form/form.builder';
import { Login, emptyLogin } from '@domain/command/auth/login.command';
import { defaultError } from '@domain/function/bus.helper';

/**
 * Email + password login. On success, lands the user on `/home`. On failure,
 * shows an Ionic alert with the backend's message (fallback: generic).
 */
@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, IonicModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar color="primary">
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/landing"></ion-back-button>
        </ion-buttons>
        <ion-title>Iniciar sesión</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <div class="max-w-md mx-auto flex flex-col gap-6 pt-6">
        <div class="text-center">
          <div class="text-5xl mb-3">🧠⚽</div>
          <h1 class="text-3xl font-bold text-sabios-primary">Bienvenido de nuevo</h1>
          <p class="text-sabios-muted">Entra para ver tus ligas y predicciones.</p>
        </div>

        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="flex flex-col gap-3">
          <ion-item lines="full">
            <ion-label position="stacked">Correo electrónico</ion-label>
            <ion-input
              type="email"
              autocomplete="email"
              inputmode="email"
              formControlName="email"
              placeholder="tu@correo.com">
            </ion-input>
          </ion-item>
          <ion-item lines="full">
            <ion-label position="stacked">Contraseña</ion-label>
            <ion-input
              type="password"
              autocomplete="current-password"
              formControlName="password">
            </ion-input>
          </ion-item>

          <ion-button expand="block" color="primary" size="large" type="submit" [disabled]="form.invalid">
            Entrar
          </ion-button>
        </form>

        <div class="text-center text-sm text-sabios-muted">
          ¿No tienes cuenta?
          <a class="text-sabios-primary font-semibold" (click)="goRegister()">Crea una</a>
        </div>
      </div>
    </ion-content>
  `,
})
export class LoginPage extends BasePage implements OnInit {
  private readonly authApi = inject(AuthApi);
  private readonly formBuilder = inject(FormBuilderService);

  public form!: FormGroup;
  private command: Login = emptyLogin();

  public ngOnInit(): void {
    this.form = this.formBuilder.build(this.command as unknown as Record<string, unknown>, [
      { key: 'email', validators: [Validators.required, Validators.email] },
      { key: 'password', validators: [Validators.required, Validators.minLength(1)] },
    ]);
  }

  public async onSubmit(): Promise<void> {
    if (this.form.invalid) return;
    try {
      await this.loading.wrap(this.authApi.login(this.form.getRawValue()), 'Entrando...');
      await this.router.navigate(['/home']);
    } catch (err) {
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
}
