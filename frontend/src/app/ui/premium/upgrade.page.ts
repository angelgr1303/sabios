import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { Browser } from '@capacitor/browser';

import { BasePage } from '@app/ui/shared/base/base.page';
import { defaultError } from '@domain/function/bus.helper';

// TODO(merge):
// import { PremiumApi } from '@domain/service/api/premium.api';

interface ProBenefit { icon: string; label: string; description: string }

const PRO_BENEFITS: ProBenefit[] = [
  { icon: 'people',     label: 'Hasta 50 miembros',     description: 'Mete a toda la peña: amigos, primos, becarios.' },
  { icon: 'trophy',     label: 'Balón de Oro (MVP)',    description: 'Predice quién levanta el premio individual.' },
  { icon: 'hand-right', label: 'Mejor portero',         description: 'Trofeo Yashin / Zamora — solo PRO.' },
  { icon: 'rocket',     label: 'Equipo revelación',     description: 'Acierta la sorpresa del torneo.' },
  { icon: 'flash',      label: '2º y 3º Pichichi',      description: 'Podio de goleadores completo.' },
  { icon: 'star',       label: 'Máximo asistente',      description: 'Recompensa al cerebrito del equipo.' },
  { icon: 'medal',      label: 'MVP por partido',       description: 'Solo en eliminatorias: doble emoción.' },
  { icon: 'dice',       label: 'Comodín joker x2',      description: 'Multiplica tus puntos en una jugada clave.' },
];

/**
 * Liga PRO upsell. Opens the Stripe-hosted checkout via Capacitor Browser; the
 * return URL (`sabios://premium/success?leagueId=X`) is handled in
 * `app.component.ts`.
 */
@Component({
  selector: 'app-upgrade-page',
  standalone: true,
  imports: [CommonModule, IonicModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar style="--background: transparent; --color: #ffffff; --border-width: 0;" class="sabios-floating-toolbar">
        <ion-buttons slot="start">
          <ion-back-button [defaultHref]="'/leagues/' + leagueId" color="light"></ion-back-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content [fullscreen]="true" class="ion-no-padding">
      <div class="relative overflow-hidden bg-sabios-hero text-white pb-20">

        <!-- Hero (gold gradient panel) -->
        <div class="relative px-6 pt-16 pb-12">
          <!-- decorative spotlights -->
          <div class="absolute -top-32 -right-24 w-72 h-72 rounded-full bg-sabios-accent/40 blur-[120px] pointer-events-none"></div>
          <div class="absolute -bottom-32 -left-20 w-72 h-72 rounded-full bg-sabios-accent/30 blur-[120px] pointer-events-none"></div>

          <div class="relative flex flex-col items-center text-center gap-4">
            <div class="relative">
              <div class="absolute inset-0 rounded-full bg-sabios-accent/50 blur-2xl animate-glow"></div>
              <div class="relative w-24 h-24 rounded-full bg-sabios-gold ring-4 ring-white/20
                          flex items-center justify-center text-5xl shadow-sabios-glow animate-float">
                👑
              </div>
            </div>

            <div class="space-y-1">
              <p class="text-[11px] uppercase tracking-[0.25em] font-bold text-sabios-accent">
                Sabios Premium
              </p>
              <h1 class="font-display text-5xl font-extrabold tracking-tighter
                         bg-gradient-to-b from-white to-sabios-accent bg-clip-text text-transparent">
                Liga PRO
              </h1>
              <p class="text-base text-white/80 max-w-xs mx-auto">
                Sube tu liga al nivel pro. Desbloquea todas las funciones.
              </p>
            </div>

            <!-- Price block -->
            <div class="mt-3 inline-flex flex-col items-center gap-1 px-7 py-4 rounded-2xl
                        bg-sabios-glass backdrop-blur-md ring-1 ring-white/15">
              <div class="flex items-baseline gap-1">
                <span class="font-display text-6xl font-extrabold leading-none
                             bg-sabios-gold bg-clip-text text-transparent">7</span>
                <span class="font-display text-4xl font-extrabold text-sabios-accent">€</span>
              </div>
              <span class="text-[11px] uppercase tracking-[0.18em] text-white/70 font-semibold">
                Pago único · Por liga
              </span>
            </div>

            <p class="inline-flex items-center gap-1.5 text-xs text-white/70 mt-1">
              <ion-icon name="shield-checkmark" class="text-sabios-accent text-base"></ion-icon>
              Pago único, sin suscripciones
            </p>
          </div>
        </div>

        <!-- Benefits -->
        <div class="px-4 -mt-4">
          <div class="rounded-3xl bg-white/95 backdrop-blur-md shadow-sabios-card ring-1 ring-white/40 p-4">
            <h2 class="px-2 pb-2 text-[11px] uppercase tracking-[0.18em] font-bold text-sabios-muted">
              Lo que desbloqueas
            </h2>
            <div class="flex flex-col gap-1.5">
              @for (b of benefits; track b.label) {
                <div class="group flex items-start gap-3 px-3 py-3 rounded-2xl
                            hover:bg-sabios-bg hover:-translate-y-0.5 transition-all">
                  <div class="flex-none w-10 h-10 rounded-xl bg-sabios-gold
                              flex items-center justify-center shadow-sabios-card">
                    <ion-icon [name]="b.icon" class="text-xl text-sabios-primary"></ion-icon>
                  </div>
                  <div class="flex-1 min-w-0">
                    <div class="flex items-center gap-2">
                      <h3 class="text-sm font-extrabold text-sabios-primary">{{ b.label }}</h3>
                      <ion-icon name="checkmark-circle" class="text-base text-sabios-success"></ion-icon>
                    </div>
                    <p class="text-xs text-sabios-muted leading-snug">{{ b.description }}</p>
                  </div>
                </div>
              }
            </div>
          </div>
        </div>

        <!-- Disclaimer -->
        <p class="text-[11px] text-white/50 text-center px-8 mt-6">
          Sabios no es una casa de apuestas. La Liga PRO desbloquea funciones de la app, no premios.
        </p>

        <!-- Sticky CTA -->
        <div class="px-4 mt-6">
          <button
            type="button"
            (click)="checkout()"
            class="relative w-full py-4 rounded-2xl bg-sabios-gold text-sabios-primary
                   font-extrabold text-base tracking-wide shadow-sabios-glow
                   hover:brightness-105 active:scale-[0.98] transition-all
                   overflow-hidden">
            <span class="absolute inset-0 bg-sabios-shimmer opacity-60 animate-shimmer
                         bg-[length:200%_100%] pointer-events-none"></span>
            <span class="relative inline-flex items-center justify-center gap-2">
              <ion-icon name="sparkles" class="text-lg"></ion-icon>
              Activar PRO
              <ion-icon name="arrow-forward" class="text-lg"></ion-icon>
            </span>
          </button>
          <p class="text-center text-[11px] text-white/40 mt-3 tracking-wide">
            Pago seguro mediante Stripe · Sin renovaciones automáticas
          </p>
        </div>
      </div>
    </ion-content>
  `,
  styles: [`
    :host { --ion-background-color: #04102a; }
    ion-content { --background: #04102a; }
    .sabios-floating-toolbar { position: absolute; top: 0; left: 0; right: 0; z-index: 30; }
  `],
})
export class UpgradePage extends BasePage implements OnInit {
  // TODO(merge): private readonly premiumApi = inject(PremiumApi);

  public leagueId: string | null = null;
  public readonly benefits = PRO_BENEFITS;

  public ngOnInit(): void {
    this.leagueId = this.paramOrNull('id');
  }

  protected async checkout(): Promise<void> {
    if (!this.leagueId) return;
    try {
      // TODO(merge): const { checkoutUrl } = await this.premiumApi.createCheckoutSession(this.leagueId);
      const checkoutUrl: string | null = null; // stub until sibling API lands
      if (!checkoutUrl) {
        await this.alert.show({
          header: 'Pagos no disponibles',
          message: 'La integración con Stripe se conectará en la siguiente versión.',
          buttons: ['OK'],
        });
        return;
      }
      await Browser.open({ url: checkoutUrl });
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }
}
