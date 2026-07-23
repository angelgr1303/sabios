import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';
import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { defaultError } from '@domain/function/bus.helper';
import { PremiumApi, UpgradeTier } from '@domain/service/api/premium.api';
import { LeagueApi } from '@domain/service/api/league.api';
import { IapService } from '@domain/service/iap/iap.service';
import { PlatformService } from '@domain/service/platform/platform.service';
import { League } from '@domain/model/league.model';
import { AppFooterComponent } from '@app/ui/shared/components/app-footer.component';
import { TranslocoModule } from '@ngneat/transloco';

interface BenefitLine { icon: string; label: string }

const PRO_BENEFITS: BenefitLine[] = [
  { icon: 'people',     label: 'Hasta 10 miembros por liga' },
  { icon: 'sparkles',   label: 'Todas las predicciones PRO' },
  { icon: 'medal',      label: 'Balón de Oro, Bota de Oro, Yashin…' },
  { icon: 'flash',      label: 'Comodín joker x1 por jornada' },
  { icon: 'shield-checkmark', label: 'Sin anuncios' },
];

const PLATINUM_EXCLUSIVES: BenefitLine[] = [
  { icon: 'create-outline',  label: '✏️ Editar reglas de puntuación' },
  { icon: 'flame',           label: '⚡ Multiplicadores por jornada' },
  { icon: 'trophy',          label: '🏆 Trofeo final personalizado' },
  { icon: 'analytics',       label: '📊 Live insights (próximamente)' },
];

const PLATINUM_BENEFITS: BenefitLine[] = [
  { icon: 'infinite',  label: 'Miembros ilimitados' },
  { icon: 'sparkles',  label: 'Todas las predicciones PRO + PLATINUM' },
  { icon: 'flash',     label: 'Comodín joker x2 por jornada' },
  { icon: 'shield-checkmark', label: 'Sin anuncios' },
  ...PLATINUM_EXCLUSIVES,
];

/**
 * Liga PRO / PLATINUM upsell. Shows two tier cards side by side; tapping the
 * CTA hits `PremiumApi.createCheckoutSession(..., tier)` with the chosen tier
 * (web), or buys the `app.sabios.tier.*` product via RevenueCat IAP (native
 * with `iapEnabled` + keys configured).
 *
 * Stripe is not configured in dev — backend may return `devUnlock: true` to
 * indicate an immediate upgrade. The page handles both cases.
 */
@Component({
  selector: 'app-upgrade-page',
  standalone: true,
  imports: [CommonModule, IonicModule, AppFooterComponent, SabiosHeaderComponent, TranslocoModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
    <app-sabios-header
      title=""
      [backHref]="leagueId ? ('/leagues/' + leagueId) : '/home/leagues'"
      [transparent]="true">
    </app-sabios-header>

    <ion-content [fullscreen]="true" class="ion-no-padding">
      <div class="relative overflow-hidden bg-sabios-hero text-white pb-24">

        <!-- Hero -->
        <div class="relative px-6 pb-10"
             style="padding-top: calc(env(safe-area-inset-top) + 3.25rem);">
          <div class="absolute -top-32 -right-24 w-72 h-72 rounded-full bg-sabios-accent/40 blur-[60px] pointer-events-none"></div>
          <div class="absolute -bottom-32 -left-20 w-72 h-72 rounded-full bg-sabios-accent/30 blur-[60px] pointer-events-none"></div>

          <div class="relative flex flex-col items-center text-center gap-4">
            <div class="relative">
              <div class="absolute inset-0 rounded-full bg-sabios-accent/50 blur-2xl"></div>
              <div class="relative w-20 h-20 rounded-full bg-sabios-gold ring-4 ring-white/20
                          flex items-center justify-center text-4xl"
                   style="box-shadow: var(--sb-glow-gold-strong), var(--sb-inset-hi);">
                👑
              </div>
            </div>
            <div class="space-y-1">
              <p class="text-[11px] uppercase tracking-[0.25em] font-bold text-sabios-accent">
                {{ t('premium.title') }}
              </p>
              <h1 class="font-display text-4xl font-extrabold tracking-tighter
                         bg-gradient-to-b from-white to-sabios-accent bg-clip-text text-transparent">
                {{ t('premium.subtitle') }}
              </h1>
              <p class="text-sm text-white/70 max-w-xs mx-auto">
                {{ t('premium.description') }}
              </p>
            </div>
          </div>
        </div>

        <!-- Tier cards -->
        <div class="px-4 space-y-4 md:space-y-0 md:grid md:grid-cols-2 md:gap-4">

          <!-- PRO card -->
          <div class="rounded-3xl bg-white/95 backdrop-blur-md shadow-sabios-card ring-1 ring-white/40 p-5 relative overflow-hidden">
            <div class="absolute -top-12 -right-12 w-32 h-32 rounded-full bg-sabios-accent/20 blur-2xl pointer-events-none"></div>
            <div class="relative">
              <div class="flex items-center justify-between mb-3">
                <div>
                  <p class="text-[10px] uppercase tracking-[0.18em] text-sabios-muted font-bold">
                    {{ t('premium.plan') }}
                  </p>
                  <h2 class="font-display text-2xl font-extrabold text-sabios-primary tracking-tight">
                    {{ t('premium.pro.name') }}
                  </h2>
                </div>
                <span class="sabios-pro-pill">{{ t('premium.pro.badge') }}</span>
              </div>

              <div class="flex items-baseline gap-1 mb-4 mt-1">
                <span class="font-display text-5xl font-extrabold leading-none text-sabios-primary">9,99</span>
                <span class="font-display text-2xl font-extrabold text-sabios-primary">€</span>
                <span class="text-xs text-sabios-muted ml-2">{{ t('premium.pro.perPayment') }}</span>
              </div>

              <ul class="space-y-2 mb-4">
                @for (b of proBenefits; track b.label) {
                  <li class="flex items-start gap-2">
                    <ion-icon name="checkmark-circle" class="text-sabios-success text-base mt-0.5"></ion-icon>
                    <span class="text-sm text-sabios-primary leading-snug">{{ b.label }}</span>
                  </li>
                }
              </ul>

              <button
                type="button"
                (click)="activate('pro')"
                [disabled]="currentTier === 'pro' || currentTier === 'platinum'"
                class="w-full py-3 rounded-2xl bg-sabios-gold text-sabios-primary
                       font-extrabold tracking-wide shadow-sabios-glow
                       hover:brightness-105 active:scale-[0.98] transition-all
                       disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed
                       inline-flex items-center justify-center gap-2">
                @if (currentTier === 'pro' || currentTier === 'platinum') {
                  <ion-icon name="checkmark"></ion-icon>
                  {{ t('premium.pro.active') }}
                } @else {
                  <ion-icon name="sparkles"></ion-icon>
                  {{ t('premium.pro.cta') }}
                }
              </button>
            </div>
          </div>

          <!-- PLATINUM card -->
          <div class="relative rounded-3xl bg-white/95 backdrop-blur-md shadow-sabios-card
                      ring-2 ring-sabios-accent p-5 overflow-hidden">
            <span class="absolute top-3 right-3 px-2 py-0.5 rounded-full
                         bg-sabios-gold text-sabios-primary text-[10px] font-extrabold
                         tracking-wider shadow-sabios-glow">
              ★ MEJOR VALOR
            </span>
            <div class="absolute -top-16 -left-16 w-48 h-48 rounded-full bg-sabios-accent/30 blur-2xl pointer-events-none"></div>
            <div class="relative">
              <div class="flex items-center justify-between mb-3">
                <div>
                  <p class="text-[10px] uppercase tracking-[0.18em] text-sabios-muted font-bold">
                    {{ t('premium.plan') }}
                  </p>
                  <h2 class="font-display text-2xl font-extrabold text-sabios-primary tracking-tight">
                    {{ t('premium.platinum.name') }}
                  </h2>
                </div>
                <span class="sabios-pro-pill sabios-platinum-pill">{{ t('premium.platinum.badge') }}</span>
              </div>

              <div class="flex items-baseline gap-1 mb-4 mt-1">
                <span class="font-display text-5xl font-extrabold leading-none text-sabios-primary">14,99</span>
                <span class="font-display text-2xl font-extrabold text-sabios-primary">€</span>
                <span class="text-xs text-sabios-muted ml-2">{{ t('premium.platinum.perPayment') }}</span>
              </div>

              <ul class="space-y-2 mb-4">
                @for (b of platinumBenefits; track b.label) {
                  <li class="flex items-start gap-2">
                    <ion-icon name="checkmark-circle" class="text-sabios-success text-base mt-0.5"></ion-icon>
                    <span class="text-sm text-sabios-primary leading-snug">{{ b.label }}</span>
                  </li>
                }
              </ul>

              <button
                type="button"
                (click)="activate('platinum')"
                [disabled]="currentTier === 'platinum'"
                class="w-full py-3 rounded-2xl bg-gradient-to-r from-[#f9d976] to-[#f4c95d]
                       text-sabios-primary font-extrabold tracking-wide shadow-sabios-glow
                       hover:brightness-105 active:scale-[0.98] transition-all
                       disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed
                       inline-flex items-center justify-center gap-2">
                @if (currentTier === 'platinum') {
                  <ion-icon name="checkmark"></ion-icon>
                  {{ t('premium.platinum.active') }}
                } @else {
                  <ion-icon name="diamond"></ion-icon>
                  {{ t('premium.platinum.cta') }}
                }
              </button>
            </div>
          </div>
        </div>

        <!-- Reassurance -->
        <div class="px-6 mt-6 space-y-3">
          <p class="text-center text-xs text-white/70">
            <ion-icon name="shield-checkmark" class="text-sabios-accent align-middle"></ion-icon>
            {{ t('premium.footer') }}
          </p>
          <div class="rounded-2xl bg-sabios-glass backdrop-blur-md ring-1 ring-white/15 p-4 text-xs text-white/80 leading-snug">
            <p class="font-bold text-sabios-accent mb-1">{{ t('premium.faqUpgrade') }}</p>
            <p>{{ t('premium.faqUpgradeAnswer') }}</p>
          </div>
          <p class="text-center text-[10px] text-white/40 px-4">
            {{ t('premium.disclaimer') }}
          </p>
        </div>
        <div class="h-24"></div>
      </div>
    </ion-content>
    <app-footer active="leagues"></app-footer>
    </ng-container>
  `,
  styles: [`
    :host { --ion-background-color: #04102a; }
    ion-content { --background: #04102a; }
    .sabios-floating-toolbar { position: absolute; top: 0; left: 0; right: 0; z-index: 30; }
    .sabios-platinum-pill {
      background: linear-gradient(135deg, #f9d976, #f39f86);
      box-shadow: 0 0 12px rgba(244, 201, 93, 0.6);
      color: #0b1d3a;
      letter-spacing: 0.1em;
    }
  `],
})
export class UpgradePage extends BasePage implements OnInit {
  private readonly premiumApi = inject(PremiumApi);
  private readonly leagueApi = inject(LeagueApi);
  private readonly platform = inject(PlatformService);
  private readonly iap = inject(IapService);

  public leagueId: string | null = null;
  public league: League | null = null;
  public readonly proBenefits = PRO_BENEFITS;
  public readonly platinumBenefits = PLATINUM_BENEFITS;

  public ngOnInit(): void {
    this.leagueId = this.paramOrNull('id');
    if (this.leagueId) {
      this.subscribe(this.leagueApi.byId$(this.leagueId), (l) => (this.league = l));
      void this.leagueApi.fetchById(this.leagueId).catch(() => undefined);
    }
  }

  protected get currentTier(): string {
    return this.league?.tier ?? 'free';
  }

  protected async activate(tier: UpgradeTier): Promise<void> {
    if (!this.leagueId) return;
    if (this.league?.seasonFinished) {
      await this.toast.show('La temporada de esta liga ha terminado: no se puede mejorar.', 'info');
      return;
    }
    // Nativo con IAP configurado (RevenueCat): compra dentro de la app. Cuando
    // iapEnabled es false o faltan las claves, cae al flujo de siempre
    // (informativo en nativo, Stripe en web) — nada cambia hasta tener claves.
    if (this.platform.isNative && this.iap.isAvailable()) {
      await this.activateNative(tier);
      return;
    }
    try {
      const session = await this.loading.wrap(
        this.premiumApi.createCheckoutSession(this.leagueId, tier),
        'Procesando...',
      );
      if (session.devUnlock) {
        await this.leagueApi.fetchById(this.leagueId);
        await this.toast.show(
          tier === 'platinum' ? 'PLATINUM activado (dev)' : 'PRO activado (dev)',
          'success',
        );
        await this.router.navigate(['/leagues', this.leagueId]);
        return;
      }
      if (!session.checkoutUrl || this.platform.isNative) {
        // Nativo sin IAP disponible: abrir Stripe Checkout dentro del WebView
        // para un bien digital viola App Store 3.1.1 / Play Payments — hasta
        // que iapEnabled + claves RevenueCat estén activos, solo informamos.
        // (Sin promesas de "próximamente": Apple lo trata como app incompleta.)
        await this.alert.show({
          header: 'Pagos no disponibles',
          message: 'Los pagos no están disponibles en este momento. Inténtalo más tarde.',
          buttons: ['OK'],
        });
        return;
      }
      window.location.href = session.checkoutUrl;
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  /**
   * Compra nativa del tier vía RevenueCat (StoreKit / Play Billing). El
   * upgrade lo aplica el webhook RevenueCat → backend en el servidor, así que
   * tras comprar se re-lee la liga con reintentos hasta que el tier se
   * refleje; si tarda más de la cuenta, se avisa de que se está activando.
   */
  private async activateNative(tier: UpgradeTier): Promise<void> {
    if (!this.leagueId) return;
    try {
      const outcome = await this.loading.wrap(
        this.iap.purchaseTier(tier, this.leagueId),
        'Procesando...',
      );
      if (outcome === 'cancelled') return;
      if (outcome === 'unavailable') {
        await this.alert.show({
          header: 'Pagos no disponibles',
          message: 'Los pagos no están disponibles en este momento. Inténtalo más tarde.',
          buttons: ['OK'],
        });
        return;
      }
      if (outcome !== 'purchased') {
        await this.alert.show({
          header: 'Error',
          message: 'No se pudo completar la compra. Si el cargo llegó a realizarse, la mejora se activará en unos minutos.',
          buttons: ['OK'],
        });
        return;
      }
      const applied = await this.loading.wrap(
        this.waitForTier(this.leagueId, tier),
        'Activando tu mejora...',
      );
      if (applied) {
        await this.toast.show(
          tier === 'platinum' ? '¡Liga PLATINUM activada!' : '¡Liga PRO activada!',
          'success',
        );
      } else {
        await this.toast.show(
          'Compra realizada. Tu mejora se está activando y aparecerá en unos minutos.',
          'info',
        );
      }
      await this.router.navigate(['/leagues', this.leagueId]);
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }

  /** Reintenta leer la liga (backoff, ~20 s máx.) hasta que el webhook haya aplicado el tier. */
  private async waitForTier(leagueId: string, tier: UpgradeTier): Promise<boolean> {
    const delaysMs = [1500, 2500, 4000, 6000, 8000];
    for (const delay of delaysMs) {
      await new Promise((resolve) => setTimeout(resolve, delay));
      const detail = await this.leagueApi.fetchDetail(leagueId).catch(() => null);
      const current = detail?.summary?.tier;
      // PLATINUM también satisface una compra PRO (nunca puede haber downgrade).
      if (current === tier || current === 'platinum') return true;
    }
    return false;
  }
}
