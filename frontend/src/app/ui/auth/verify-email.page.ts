import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';
import { SabiosLogoComponent } from '@app/ui/shared/components/sabios-logo.component';
import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { AuthApi } from '@domain/service/api/auth.api';
import { MeApi } from '@domain/service/api/me.api';
import { defaultError } from '@domain/function/bus.helper';

type VerifyState = 'pending' | 'success' | 'error';

/**
 * Public landing for the {@code /auth/verify-email?token=...} magic link.
 *
 * <p>On init: GETs the verify endpoint, shows a success state with a CTA back
 * to login (or home, when already signed in). Errors show the failure with a
 * resend-from-app affordance.</p>
 */
@Component({
  selector: 'app-verify-email-page',
  standalone: true,
  imports: [CommonModule, IonicModule, SabiosLogoComponent, SabiosHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-content class="ion-no-padding" [scrollY]="true">
      <div class="relative w-full overflow-x-hidden bg-sabios-hero text-white">
        <div class="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-sabios-accent/20 blur-[100px] pointer-events-none"></div>
        <div class="absolute -bottom-24 -left-20 w-72 h-72 rounded-full bg-blue-500/20 blur-[100px] pointer-events-none"></div>

        <app-sabios-header title="" backHref="/auth/login" [transparent]="true"></app-sabios-header>

        <div class="relative z-10 flex flex-col items-center justify-center px-6 pt-20" style="padding-bottom: calc(3rem + env(safe-area-inset-bottom)); min-height: calc(100vh - 80px);">
          <app-sabios-logo [size]="92"></app-sabios-logo>

          <div class="mt-6 w-full max-w-md rounded-3xl bg-white/8 backdrop-blur-xl ring-1 ring-white/15 shadow-sabios-card p-6 text-center">
            @switch (state) {
              @case ('pending') {
                <div class="text-5xl mb-3">⏳</div>
                <h1 class="font-display text-2xl font-extrabold mb-2">Verificando…</h1>
                <p class="text-sm text-white/70">Un momento, por favor.</p>
              }
              @case ('success') {
                <div class="text-5xl mb-3">🏆</div>
                <h1 class="font-display text-2xl font-extrabold mb-2">¡Cuenta verificada!</h1>
                <p class="text-sm text-white/70 mb-5">Ya puedes empezar a competir con tus amigos.</p>
                <button
                  type="button"
                  (click)="goNext()"
                  class="w-full py-3 rounded-xl bg-sabios-gold text-sabios-primary
                         font-bold tracking-wide shadow-sabios-glow">
                  Continuar
                </button>
              }
              @case ('error') {
                <div class="text-5xl mb-3">⚠️</div>
                <h1 class="font-display text-2xl font-extrabold mb-2">Enlace inválido</h1>
                <p class="text-sm text-white/70 mb-5">{{ errorMessage || 'Este enlace ha caducado o ya se usó.' }}</p>
                <button
                  type="button"
                  (click)="goLogin()"
                  class="w-full py-3 rounded-xl bg-sabios-gold text-sabios-primary
                         font-bold tracking-wide shadow-sabios-glow">
                  Volver al inicio
                </button>
              }
            }
          </div>
        </div>
      </div>
    </ion-content>
  `,
  styles: [`
    :host { --ion-background-color: #04102a; }
    ion-content { --background: #04102a; }
  `],
})
export class VerifyEmailPage extends BasePage implements OnInit {
  private readonly authApi = inject(AuthApi);
  private readonly meApi = inject(MeApi);

  public state: VerifyState = 'pending';
  public errorMessage = '';

  public async ngOnInit(): Promise<void> {
    const token = this.route.snapshot.queryParamMap.get('token');
    if (!token) {
      this.state = 'error';
      this.errorMessage = 'Falta el token en el enlace.';
      this.cdr.markForCheck();
      return;
    }
    try {
      await this.authApi.verifyEmail(token);
      // Refresh /me so the cached user picks up emailVerified=true if logged in.
      try { await this.meApi.fetchMe(); } catch { /* anonymous — ignore */ }
      this.state = 'success';
    } catch (err) {
      this.state = 'error';
      this.errorMessage = defaultError(err, 'Este enlace ha caducado o ya se usó.');
    }
    this.cdr.markForCheck();
  }

  protected async goNext(): Promise<void> {
    const me = this.meApi.syncMe();
    await this.router.navigate([me ? '/home' : '/auth/login']);
  }

  protected async goLogin(): Promise<void> {
    await this.router.navigate(['/auth/login']);
  }
}
