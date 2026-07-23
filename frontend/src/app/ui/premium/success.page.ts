import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';
import { AppFooterComponent } from '@app/ui/shared/components/app-footer.component';
import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { AnimateInDirective } from '@app/ui/shared/directives/animate-in.directive';
import { LeagueApi } from '@domain/service/api/league.api';
import { ApiClient } from '@domain/service/network/api.client';
import { AnalyticsService } from '@domain/service/analytics/analytics.service';
import { HapticsService } from '@domain/service/haptics/haptics.service';
import { defer } from '@domain/function/promise.helper';
import { TranslocoModule } from '@ngneat/transloco';

/**
 * Landing page Stripe redirects to after a successful Checkout session.
 *
 * Reads `?leagueId=` and `?tier=` query params, shows a 🎉 celebration and a
 * CTA back to the league. Also re-fetches the league so its tier reflects
 * the upgrade in case the webhook landed before the redirect.
 */
@Component({
  selector: 'app-premium-success-page',
  standalone: true,
  imports: [CommonModule, IonicModule, AppFooterComponent, SabiosHeaderComponent, TranslocoModule, AnimateInDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
    <app-sabios-header title="" backHref="/home/leagues" [transparent]="true"></app-sabios-header>
    <ion-content [fullscreen]="true" class="ion-no-padding">
      <div class="relative min-h-full overflow-hidden bg-sabios-hero text-white px-6 pt-24 pb-12">
        <div class="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-sabios-accent/30 blur-[60px] pointer-events-none"></div>
        <div class="absolute -bottom-32 -left-24 w-80 h-80 rounded-full bg-sabios-accent/25 blur-[60px] pointer-events-none"></div>

        <div class="relative flex flex-col items-center text-center gap-6 mt-6">
          <div class="relative" appAnimateIn variant="pop">
            <div class="absolute inset-0 rounded-full bg-sabios-accent/50 blur-2xl"></div>
            <div class="relative w-24 h-24 rounded-full bg-sabios-gold ring-4 ring-white/20
                        flex items-center justify-center text-5xl"
                 style="box-shadow: var(--sb-glow-gold-strong), var(--sb-inset-hi);">
              🎉
            </div>
          </div>

          <div class="space-y-1">
            <p class="text-[11px] uppercase tracking-[0.25em] font-bold text-sabios-accent">
              {{ t('premium.success.title') }}
            </p>
            <h1 class="font-display text-3xl font-extrabold tracking-tight
                       bg-gradient-to-b from-white to-sabios-accent bg-clip-text text-transparent">
              {{ isCoins ? t('premium.success.coinsSubtitle') : t('premium.success.subtitle', { tier: tierLabel() }) }}
            </h1>
            <p class="text-sm text-white/70 max-w-xs mx-auto mt-2">
              {{ isCoins ? t('premium.success.coinsUnlocked') : t('premium.success.unlocked') }}
            </p>
          </div>

          <div class="rounded-2xl bg-sabios-glass backdrop-blur-md ring-1 ring-white/15
                      p-5 w-full max-w-sm text-left">
            <p class="text-[11px] uppercase tracking-[0.18em] text-sabios-accent font-bold mb-2">
              {{ t('premium.success.whatNow') }}
            </p>
            <ul class="space-y-2 text-sm text-white/85">
              <li class="flex items-start gap-2">
                <ion-icon name="sparkles" class="text-sabios-accent mt-0.5"></ion-icon>
                <span>{{ isCoins ? t('premium.success.coinsGoBack') : t('premium.success.goBack') }}</span>
              </li>
              <li class="flex items-start gap-2">
                <ion-icon [name]="isCoins ? 'flash' : 'people'" class="text-sabios-accent mt-0.5"></ion-icon>
                <span>{{ isCoins ? t('premium.success.coinsSpend') : t('premium.success.inviteMore', { limit: tier === 'platinum' ? 'los que quieras' : '10' }) }}</span>
              </li>
            </ul>
          </div>

          <button
            type="button"
            (click)="goBackToLeague()"
            class="sb-btn sb-btn-gold mt-2 w-full max-w-sm tracking-wide">
            <ion-icon name="arrow-forward"></ion-icon>
            {{ isCoins ? t('premium.success.coinsCta') : t('premium.success.cta') }}
          </button>
        </div>
      </div>
      <div class="h-24"></div>
    </ion-content>
    <app-footer active="leagues"></app-footer>
    </ng-container>
  `,
  styles: [`
    :host { --ion-background-color: #04102a; }
    ion-content { --background: #04102a; }
  `],
})
export class PremiumSuccessPage extends BasePage implements OnInit {
  private readonly leagueApi = inject(LeagueApi);
  private readonly api = inject(ApiClient);
  private readonly analytics = inject(AnalyticsService);
  private readonly haptics = inject(HapticsService);

  public leagueId: string | null = null;
  public tier: string = 'pro';
  public sessionId: string | null = null;
  /** True when Stripe redirected here after a SabiCoins pack checkout. */
  public isCoins = false;

  public ngOnInit(): void {
    const qp = this.route.snapshot.queryParamMap;
    this.leagueId = qp.get('leagueId');
    this.tier = (qp.get('tier') || 'pro').toLowerCase();
    this.sessionId = qp.get('session_id');
    this.isCoins = qp.get('product') === 'coinpack';

    // Rare celebration moment — one-shot success haptic alongside the pop-in.
    this.haptics.success();

    // GA4 conversion. Keyed by the Stripe session_id so a page refresh doesn't
    // double-count (GA dedups by transaction_id). Attributed to the original
    // campaign (e.g. TikTok) via the persistent first-party session.
    this.analytics.trackPurchase({
      tier: this.tier,
      leagueId: this.leagueId,
      transactionId: this.sessionId,
    });

    defer(async () => {
      // If Stripe gave us a session_id (which happens when the success URL
      // contains {CHECKOUT_SESSION_ID}), call the backend so it can verify
      // the payment with Stripe and flip our local entitlement +
      // upgrade the league. Necessary in local dev where the webhook can't
      // reach our backend.
      if (this.sessionId) {
        try {
          await this.api.post('/premium/complete', { sessionId: this.sessionId });
        } catch { /* backend will surface — keep landing UI alive */ }
      }
      if (this.leagueId) {
        try { await this.leagueApi.fetchById(this.leagueId); } catch { /* noop */ }
        // Refetch the full list too — tier change should reflect in /home/leagues.
        try { await this.leagueApi.fetchAll(); } catch { /* noop */ }
      }
    });
  }

  protected tierLabel(): string {
    return this.tier === 'platinum' ? 'PLATINUM' : 'PRO';
  }

  protected async goBackToLeague(): Promise<void> {
    if (this.isCoins) {
      await this.router.navigate(['/home/tienda']);
      return;
    }
    if (this.leagueId) {
      await this.router.navigate(['/leagues', this.leagueId]);
      return;
    }
    await this.router.navigate(['/home/leagues']);
  }
}
