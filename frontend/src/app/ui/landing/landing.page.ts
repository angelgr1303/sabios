import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';

/**
 * Anonymous splash. Two CTAs route to login / register; everything else lives
 * behind authentication.
 */
@Component({
  selector: 'app-landing-page',
  standalone: true,
  imports: [CommonModule, IonicModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-content [fullscreen]="true" class="ion-no-padding">
      <div class="min-h-full w-full flex flex-col bg-gradient-to-br from-sabios-primary to-[#1a3258] text-white">
        <div class="flex-1 flex flex-col items-center justify-center px-8 text-center gap-6 pt-20">
          <div class="text-7xl leading-none select-none" aria-hidden="true">🧠⚽</div>
          <h1 class="text-5xl font-extrabold tracking-tight">Sabios</h1>
          <p class="text-lg text-white/80 max-w-xs">
            Demuestra quién es el sabio del fútbol.
          </p>
          <p class="text-sm text-white/60 max-w-xs">
            Porra del Mundial 2026 con tus amigos: predicciones, leaderboard y picadita.
          </p>
        </div>
        <div class="flex flex-col gap-3 px-8 pb-12 pt-6">
          <ion-button expand="block" color="secondary" size="large" (click)="goRegister()">
            Crear cuenta
          </ion-button>
          <ion-button expand="block" fill="outline" color="light" size="large" (click)="goLogin()">
            Iniciar sesión
          </ion-button>
        </div>
      </div>
    </ion-content>
  `,
})
export class LandingPage extends BasePage {
  protected async goLogin(): Promise<void> {
    await this.router.navigate(['/auth/login']);
  }

  protected async goRegister(): Promise<void> {
    await this.router.navigate(['/auth/register']);
  }
}
