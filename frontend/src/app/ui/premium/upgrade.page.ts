import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { Browser } from '@capacitor/browser';

import { BasePage } from '@app/ui/shared/base/base.page';
import { defaultError } from '@domain/function/bus.helper';

// TODO(merge):
// import { PremiumApi } from '@domain/service/api/premium.api';

interface ProBenefit { icon: string; label: string }

const PRO_BENEFITS: ProBenefit[] = [
  { icon: 'people',            label: 'Hasta 50 miembros por liga' },
  { icon: 'trophy',            label: 'Balón de Oro (MVP)' },
  { icon: 'hand-right',        label: 'Mejor portero (Yashin/Zamora)' },
  { icon: 'rocket',            label: 'Equipo revelación' },
  { icon: 'flash',             label: '2º y 3º Pichichi (podio)' },
  { icon: 'star',              label: 'Máximo asistente' },
  { icon: 'medal',             label: 'MVP por partido en eliminatorias' },
  { icon: 'dice',              label: 'Comodín joker x2 puntos' },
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
      <ion-toolbar color="primary">
        <ion-buttons slot="start">
          <ion-back-button [defaultHref]="'/leagues/' + leagueId"></ion-back-button>
        </ion-buttons>
        <ion-title>Liga PRO</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <div class="text-center px-2 py-6 rounded-3xl mb-4"
           style="background: linear-gradient(135deg, #f4c95d, #e6a832); color: #0b1d3a;">
        <div class="text-5xl mb-2">🏆</div>
        <h1 class="text-3xl font-extrabold">Liga PRO</h1>
        <p class="text-base font-medium opacity-90">Desbloquea todas las funciones</p>
        <div class="mt-4 text-5xl font-extrabold">7€</div>
        <p class="text-sm opacity-80">Un pago. Sin renovación. Por liga.</p>
      </div>

      <ion-list inset="true" class="sabios-card">
        @for (b of benefits; track b.label) {
          <ion-item>
            <ion-icon slot="start" [name]="b.icon" color="secondary"></ion-icon>
            <ion-label class="font-medium">{{ b.label }}</ion-label>
          </ion-item>
        }
      </ion-list>

      <p class="text-xs text-sabios-muted text-center px-4 mt-4">
        Sabios no es una casa de apuestas. La Liga PRO desbloquea funciones de la app, no premios.
      </p>

      <ion-button expand="block" color="secondary" size="large" class="mt-6" (click)="checkout()">
        Activar PRO
      </ion-button>
    </ion-content>
  `,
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
