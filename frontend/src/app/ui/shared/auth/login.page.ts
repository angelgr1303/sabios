import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';
import { AuthApi } from '@domain/service/api/auth.api';
import { FormBuilderService } from '@domain/service/form/form.builder';
import { Login, emptyLogin } from '@domain/command/auth/login.command';
import { defaultError } from '@domain/function/bus.helper';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, IonicModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>Login</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <form [formGroup]="form" (ngSubmit)="onSubmit()" class="flex flex-col gap-4 max-w-md mx-auto">
        <ion-item>
          <ion-label position="stacked">Email</ion-label>
          <ion-input type="email" formControlName="email"></ion-input>
        </ion-item>
        <ion-item>
          <ion-label position="stacked">Password</ion-label>
          <ion-input type="password" formControlName="password"></ion-input>
        </ion-item>
        <ion-button expand="block" type="submit" [disabled]="form.invalid">Log in</ion-button>
      </form>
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
      { key: 'password', validators: [Validators.required] },
    ]);
  }

  public async onSubmit(): Promise<void> {
    if (this.form.invalid) return;
    try {
      await this.loading.wrap(this.authApi.login(this.form.getRawValue()), 'Signing in...');
      await this.router.navigate(['/user/dashboard']);
    } catch (err) {
      await this.toast.show(defaultError(err, 'Invalid credentials'), 'error');
    }
  }
}
