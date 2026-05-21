import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';
import { SabiosLogoComponent } from '@app/ui/shared/components/sabios-logo.component';

/**
 * Anonymous splash. Two CTAs route to login / register; everything else lives
 * behind authentication.
 *
 * The hero stacks layered backgrounds: a radial gradient, a faint stadium
 * silhouette, low-opacity grid, and floating decorative emojis. All visual
 * elements are inline (SVG + Tailwind) — no external assets.
 */
@Component({
  selector: 'app-landing-page',
  standalone: true,
  imports: [CommonModule, IonicModule, SabiosLogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-content [fullscreen]="true" class="ion-no-padding">
      <div class="relative min-h-full w-full overflow-hidden text-white bg-sabios-hero">

        <!-- Layered background: subtle grid + spotlight -->
        <div class="absolute inset-0 pointer-events-none opacity-[0.07]"
             style="background-image:
               linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px),
               linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px);
               background-size: 32px 32px;">
        </div>

        <!-- Gold spotlight glow top-right -->
        <div class="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-sabios-accent/20 blur-[120px] pointer-events-none"></div>
        <!-- Cool spotlight bottom-left -->
        <div class="absolute -bottom-32 -left-32 w-96 h-96 rounded-full bg-blue-500/20 blur-[120px] pointer-events-none"></div>

        <!-- Stadium silhouette (inline SVG, very subtle) -->
        <svg class="absolute bottom-32 left-1/2 -translate-x-1/2 w-[140%] max-w-none opacity-[0.06] pointer-events-none"
             viewBox="0 0 800 200" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <ellipse cx="400" cy="160" rx="380" ry="40" fill="white"/>
          <path d="M40 160 Q400 60 760 160 L760 200 L40 200 Z" fill="white"/>
          <rect x="180" y="120" width="6" height="30" fill="white"/>
          <rect x="240" y="110" width="6" height="40" fill="white"/>
          <rect x="300" y="105" width="6" height="45" fill="white"/>
          <rect x="500" y="105" width="6" height="45" fill="white"/>
          <rect x="560" y="110" width="6" height="40" fill="white"/>
          <rect x="620" y="120" width="6" height="30" fill="white"/>
        </svg>

        <!-- Floating decorative emojis -->
        <div class="absolute top-20 left-8 text-3xl opacity-20 animate-float" aria-hidden="true">⚽</div>
        <div class="absolute top-40 right-10 text-2xl opacity-25 animate-float-slow" aria-hidden="true">🏆</div>
        <div class="absolute bottom-56 left-12 text-2xl opacity-20 animate-float-slow" aria-hidden="true">🥅</div>
        <div class="absolute top-72 right-6 text-xl opacity-20 animate-float" aria-hidden="true">⭐</div>

        <!-- Floating Mundial 2026 sticker -->
        <div class="absolute top-8 right-6 z-10">
          <div class="relative w-20 h-20 rounded-full bg-sabios-gold text-sabios-primary
                      flex flex-col items-center justify-center font-extrabold
                      shadow-sabios-glow ring-4 ring-white/20 animate-float">
            <span class="text-[10px] tracking-[0.18em] opacity-80">FIFA</span>
            <span class="text-xl leading-none">2026</span>
            <span class="text-[9px] tracking-[0.18em] opacity-80 mt-0.5">MUNDIAL</span>
          </div>
        </div>

        <!-- Hero content -->
        <div class="relative z-10 flex flex-col min-h-screen px-7 pt-20 pb-10">
          <div class="flex-1 flex flex-col items-center justify-center text-center gap-6">
            <app-sabios-logo [size]="140"></app-sabios-logo>

            <div class="space-y-2">
              <h1 class="font-display text-7xl font-extrabold tracking-tight leading-none
                         bg-gradient-to-b from-white to-white/60 bg-clip-text text-transparent">
                SABIOS
              </h1>
              <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full
                          bg-sabios-glass backdrop-blur-md ring-1 ring-white/15
                          text-[11px] font-semibold tracking-[0.2em] uppercase text-sabios-accent">
                <span class="w-1.5 h-1.5 rounded-full bg-sabios-accent"></span>
                Porra del Mundial 2026
                <span class="w-1.5 h-1.5 rounded-full bg-sabios-accent"></span>
              </div>
            </div>

            <p class="text-xl font-medium max-w-xs text-white/90 leading-snug">
              Demuestra quién es el <span class="text-sabios-accent font-bold">sabio</span> del fútbol.
            </p>
            <p class="text-sm text-white/60 max-w-xs">
              Crea tu peña, predice resultados y reta a tus amigos durante todo el Mundial.
            </p>

            <!-- Mini feature row -->
            <div class="flex items-center gap-5 mt-4">
              <div class="flex flex-col items-center gap-1">
                <div class="w-11 h-11 rounded-2xl bg-white/10 backdrop-blur-md ring-1 ring-white/15 flex items-center justify-center text-xl">🎯</div>
                <span class="text-[10px] uppercase tracking-wider text-white/70">Predice</span>
              </div>
              <div class="flex flex-col items-center gap-1">
                <div class="w-11 h-11 rounded-2xl bg-white/10 backdrop-blur-md ring-1 ring-white/15 flex items-center justify-center text-xl">⚽</div>
                <span class="text-[10px] uppercase tracking-wider text-white/70">Compite</span>
              </div>
              <div class="flex flex-col items-center gap-1">
                <div class="w-11 h-11 rounded-2xl bg-white/10 backdrop-blur-md ring-1 ring-white/15 flex items-center justify-center text-xl">🏆</div>
                <span class="text-[10px] uppercase tracking-wider text-white/70">Gana</span>
              </div>
            </div>
          </div>

          <!-- CTAs -->
          <div class="flex flex-col gap-3 mt-8">
            <button
              type="button"
              (click)="goRegister()"
              class="w-full py-4 rounded-2xl bg-sabios-gold text-sabios-primary
                     font-bold text-base tracking-wide shadow-sabios-glow
                     hover:brightness-105 active:scale-[0.98] transition-all">
              Crear cuenta
            </button>
            <button
              type="button"
              (click)="goLogin()"
              class="w-full py-4 rounded-2xl bg-sabios-glass backdrop-blur-md
                     ring-1 ring-white/20 text-white font-semibold text-base
                     hover:bg-white/15 active:scale-[0.98] transition-all">
              Iniciar sesión
            </button>
            <p class="text-center text-[11px] text-white/40 tracking-wide mt-2">
              Pago único por liga PRO · Sin apuestas con dinero real
            </p>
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
export class LandingPage extends BasePage {
  protected async goLogin(): Promise<void> {
    await this.router.navigate(['/auth/login']);
  }

  protected async goRegister(): Promise<void> {
    await this.router.navigate(['/auth/register']);
  }
}
