import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';
import { AuthApi } from '@domain/service/api/auth.api';
// TODO(merge): sibling agent will provide `Register` + `emptyRegister()` at
// `@domain/command/auth/register.command`. Inline shape until then.
import { FormBuilderService } from '@domain/service/form/form.builder';
import { defaultError } from '@domain/function/bus.helper';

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
 * New-account form. Min 8-char password strength, confirm field has to match,
 * display name is required. Once the API returns successfully the user is
 * already authenticated (the AuthApi stores the JWT) so we route to `/home`.
 */
@Component({
  selector: 'app-register-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, IonicModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar color="primary">
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/landing"></ion-back-button>
        </ion-buttons>
        <ion-title>Crear cuenta</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <div class="max-w-md mx-auto flex flex-col gap-6 pt-6">
        <div class="text-center">
          <div class="text-5xl mb-3">🧠⚽</div>
          <h1 class="text-3xl font-bold text-sabios-primary">Únete a Sabios</h1>
          <p class="text-sabios-muted">Predice. Compite. Demuestra quién es el sabio.</p>
        </div>

        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="flex flex-col gap-3">
          <ion-item lines="full">
            <ion-label position="stacked">Nombre visible</ion-label>
            <ion-input type="text" autocomplete="name" formControlName="displayName" placeholder="Cómo te verán tus amigos"></ion-input>
          </ion-item>
          <ion-item lines="full">
            <ion-label position="stacked">Correo electrónico</ion-label>
            <ion-input type="email" autocomplete="email" inputmode="email" formControlName="email" placeholder="tu@correo.com"></ion-input>
          </ion-item>
          <ion-item lines="full">
            <ion-label position="stacked">Contraseña</ion-label>
            <ion-input type="password" autocomplete="new-password" formControlName="password"></ion-input>
          </ion-item>
          <ion-item lines="full">
            <ion-label position="stacked">Confirmar contraseña</ion-label>
            <ion-input type="password" autocomplete="new-password" formControlName="confirmPassword"></ion-input>
          </ion-item>

          <p class="text-xs text-sabios-muted px-1">Mínimo 8 caracteres. No uses tu nombre o correo.</p>

          @if (form.errors?.['passwordsDontMatch'] && form.get('confirmPassword')?.touched) {
            <p class="text-xs text-sabios-danger px-1">Las contraseñas no coinciden.</p>
          }

          <ion-button expand="block" color="primary" size="large" type="submit" [disabled]="form.invalid">
            Crear cuenta
          </ion-button>
        </form>

        <div class="text-center text-sm text-sabios-muted">
          ¿Ya tienes cuenta?
          <a class="text-sabios-primary font-semibold" (click)="goLogin()">Inicia sesión</a>
        </div>
      </div>
    </ion-content>
  `,
})
export class RegisterPage extends BasePage implements OnInit {
  // TODO(merge): swap to a typed `register()` once `AuthApi.register` is added by the sibling.
  private readonly authApi = inject(AuthApi) as unknown as { register?(c: RegisterCommand): Promise<void> } & AuthApi;
  private readonly formBuilder = inject(FormBuilderService);

  public form!: FormGroup;
  private command: RegisterCommand = emptyRegister();

  public ngOnInit(): void {
    this.form = this.formBuilder.build(this.command as unknown as Record<string, unknown>, [
      { key: 'displayName', validators: [Validators.required, Validators.maxLength(60)] },
      { key: 'email', validators: [Validators.required, Validators.email] },
      { key: 'password', validators: [Validators.required, Validators.minLength(8)] },
      { key: 'confirmPassword', validators: [Validators.required, Validators.minLength(8)] },
    ]);
    this.form.setValidators(passwordsMatchValidator);
    this.form.updateValueAndValidity({ emitEvent: false });
  }

  public async onSubmit(): Promise<void> {
    if (this.form.invalid) return;
    const value = this.form.getRawValue() as RegisterCommand;
    try {
      if (!this.authApi.register) {
        // TODO(merge): remove this branch once sibling adds AuthApi.register.
        throw new Error('Sign-up no disponible en esta build.');
      }
      await this.loading.wrap(this.authApi.register(value), 'Creando cuenta...');
      await this.router.navigate(['/home']);
    } catch (err) {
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
