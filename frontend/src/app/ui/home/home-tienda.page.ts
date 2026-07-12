import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { TranslocoModule, TranslocoService } from '@ngneat/transloco';

import { BasePage } from '@app/ui/shared/base/base.page';
import { CoinBalanceChipComponent } from '@app/ui/shared/components/coin-balance-chip.component';
import { AnimateInDirective } from '@app/ui/shared/directives/animate-in.directive';
import { CoinApi, CoinRewards, CoinLedgerEntry, VideoRewardState } from '@domain/service/api/coin.api';
import { CoinPack, CoinPackId, COIN_PACKS } from '@domain/model/wallet.model';
import { POWER_UP_COST } from '@domain/model/powerup.model';
import { HapticsService } from '@domain/service/haptics/haptics.service';
import { PlatformService } from '@domain/service/platform/platform.service';
import { IapService } from '@domain/service/iap/iap.service';
import { environment } from '@env/environment';
import { AdMobService } from '@domain/service/ads/admob.service';
import { coinFly } from '@domain/function/animation.helper';
import { defaultError } from '@domain/function/bus.helper';
import { formatKickoff } from '@domain/function/date.helper';

/**
 * Tienda — the SabiCoins coin shop tab.
 *
 * Top: a prominent, legally-careful explainer that SabiCoins are an in-game
 * currency (earned by winning predictions + optionally bought), NOT a bet, NOT
 * a game of chance, and carry NO money prizes. Below: the purchasable packs.
 *
 * Buying hits {@link CoinApi.createCheckoutSession}: a `checkoutUrl` redirects
 * to Stripe; a `devUnlock` (Stripe unconfigured in dev) just refetches the
 * wallet and toasts. Mirrors the premium upgrade flow.
 */
@Component({
  selector: 'app-home-tienda-page',
  standalone: true,
  imports: [CommonModule, IonicModule, TranslocoModule, CoinBalanceChipComponent, AnimateInDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
    <ion-header class="ion-no-border">
      <ion-toolbar style="--background: transparent; --border-width: 0;">
        <ion-title style="--color: transparent;">{{ t('home.tabs.tienda') }}</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content [fullscreen]="true" class="ion-no-padding">
      <!-- Native pull-to-refresh: re-pulls wallet, rewards, packs and the first
           ledger page. The ledger's own infinite-scroll is untouched. -->
      <ion-refresher slot="fixed" (ionRefresh)="onRefresh($event)">
        <ion-refresher-content></ion-refresher-content>
      </ion-refresher>

      <!-- Hero band -->
      <div class="relative overflow-hidden bg-sabios-hero text-white px-6 pb-12"
           style="padding-top: calc(1.5rem + env(safe-area-inset-top));">
        <div class="absolute -top-16 -right-16 w-56 h-56 rounded-full bg-sabios-accent/25 blur-[50px] pointer-events-none"></div>
        <div class="absolute -bottom-24 -left-16 w-56 h-56 rounded-full bg-sabios-accent/20 blur-[50px] pointer-events-none"></div>

        <div class="relative flex flex-col items-center text-center gap-3 pt-4">
          <div class="relative">
            <div class="absolute inset-0 rounded-full bg-sabios-accent/30 blur-2xl"></div>
            <div class="relative w-16 h-16 rounded-full bg-sabios-gold ring-4 ring-white/20
                        flex items-center justify-center shadow-sabios-glow">
              <img src="assets/icons/sabicoin.svg" alt="" width="36" height="36"
                   style="width:36px;height:36px;" />
            </div>
          </div>
          <div>
            <h1 class="font-display text-2xl font-extrabold tracking-tight">{{ t('tienda.title') }}</h1>
            <p class="text-sm text-white/70 max-w-xs mx-auto">{{ t('tienda.subtitle') }}</p>
          </div>
          <div class="mt-1 inline-flex items-center gap-2">
            <span class="text-xs text-white/70">{{ t('tienda.balance') }}</span>
            <app-coin-balance-chip></app-coin-balance-chip>
          </div>
        </div>
      </div>

      <!-- Content -->
      <div class="-mt-6 px-4 pb-28 relative z-10 flex flex-col gap-4">

        <!-- Explainer: what are SabiCoins / NOT gambling -->
        <div appAnimateIn [animateInIndex]="0"
             class="rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 p-5">
          <div class="flex items-center gap-3 mb-3">
            <div class="w-10 h-10 rounded-xl bg-sabios-accent/15 flex items-center justify-center">
              <ion-icon name="help-circle" class="text-xl text-sabios-gold-dk dark:text-sabios-accent"></ion-icon>
            </div>
            <h2 class="font-display text-lg font-extrabold text-sabios-primary">{{ t('tienda.whatAre.title') }}</h2>
          </div>
          <p class="text-sm text-sabios-primary leading-snug mb-3">{{ t('tienda.whatAre.body') }}</p>

          <ul class="space-y-2 mb-3">
            <li class="flex items-start gap-2">
              <ion-icon name="checkmark-circle" class="text-sabios-success text-base mt-0.5"></ion-icon>
              <span class="text-sm text-sabios-primary leading-snug">{{ t('tienda.howEarn') }}</span>
            </li>
            <li class="flex items-start gap-2">
              <ion-icon name="checkmark-circle" class="text-sabios-success text-base mt-0.5"></ion-icon>
              <span class="text-sm text-sabios-primary leading-snug">{{ t('tienda.howBuy') }}</span>
            </li>
            <li class="flex items-start gap-2">
              <ion-icon name="flash" class="text-sabios-accent text-base mt-0.5"></ion-icon>
              <span class="text-sm text-sabios-primary leading-snug">{{ t('tienda.spendOn') }}</span>
            </li>
          </ul>

          <!-- NOT gambling callout -->
          <div class="rounded-xl bg-amber-50 ring-1 ring-amber-200 p-3 flex items-start gap-2">
            <ion-icon name="shield-checkmark" class="text-amber-600 text-lg mt-0.5"></ion-icon>
            <p class="text-xs text-amber-900 leading-snug font-semibold">{{ t('tienda.notGambling') }}</p>
          </div>
        </div>

        <!-- What to spend them on: power-ups -->
        <div appAnimateIn [animateInIndex]="1"
             class="rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 p-5">
          <div class="flex items-center gap-3 mb-1">
            <div class="w-10 h-10 rounded-xl bg-sabios-accent/15 flex items-center justify-center">
              <ion-icon name="flash" class="text-xl text-sabios-accent"></ion-icon>
            </div>
            <h2 class="font-display text-lg font-extrabold text-sabios-primary">{{ t('tienda.spend.title') }}</h2>
          </div>
          <p class="text-xs text-sabios-muted mb-3">{{ t('tienda.spend.subtitle') }}</p>

          <ul class="space-y-3">
            @for (pu of spendItems; track pu.key) {
              <li class="flex items-start gap-3">
                <div class="w-9 h-9 rounded-lg bg-sabios-bg flex items-center justify-center shrink-0">
                  <ion-icon [name]="pu.icon" class="text-lg" [style.color]="pu.color"></ion-icon>
                </div>
                <div class="flex-1 min-w-0">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-sm font-bold text-sabios-primary">{{ t(pu.titleKey) }}</span>
                    @if (pu.cost) {
                      <span class="shrink-0 inline-flex items-center gap-1 text-xs font-extrabold text-sabios-gold">
                        {{ pu.cost }}
                        <img src="assets/icons/sabicoin.svg" alt="" width="13" height="13"
                             style="width:13px;height:13px;" />
                      </span>
                    }
                  </div>
                  <p class="text-xs text-sabios-muted leading-snug mt-0.5">{{ t(pu.bodyKey) }}</p>
                </div>
              </li>
            }
          </ul>

          <div class="rounded-xl bg-amber-50 ring-1 ring-amber-200 p-3 flex items-start gap-2 mt-4">
            <ion-icon name="shield-checkmark" class="text-amber-600 text-base mt-0.5"></ion-icon>
            <p class="text-[11px] text-amber-900 leading-snug font-semibold">{{ t('tienda.spend.legalNote') }}</p>
          </div>
        </div>

        <!-- Rewards per correct prediction -->
        @if (rewards) {
          <div appAnimateIn [animateInIndex]="2"
               class="rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 p-5">
            <h2 class="font-display text-lg font-extrabold text-sabios-primary mb-1">{{ t('tienda.rewards.title') }}</h2>
            <p class="text-xs text-sabios-muted mb-3">{{ t('tienda.rewards.subtitle') }}</p>
            <ul class="divide-y divide-slate-100 dark:divide-slate-700">
              @for (r of rewardRows(); track r.key) {
                <li class="flex items-center justify-between py-2">
                  <span class="text-sm text-sabios-primary">{{ t(r.key) }}</span>
                  <span class="inline-flex items-center gap-1 text-sm font-extrabold text-sabios-gold">
                    +{{ r.amount }}
                    <img src="assets/icons/sabicoin.svg" alt="" width="16" height="16"
                         style="width:16px;height:16px;" />
                  </span>
                </li>
              }
            </ul>
          </div>
        }

        <!-- Rewarded video → free SabiCoins (native only) -->
        @if (showRewardedAd) {
          <div appAnimateIn variant="pop" [animateInIndex]="2"
               class="relative overflow-hidden rounded-2xl bg-sabios-hero text-white
                      shadow-sabios-card ring-1 ring-sabios-gold/30 p-5">
            <div class="absolute -top-10 -right-10 w-32 h-32 rounded-full bg-amber-400/25 blur-2xl pointer-events-none"></div>
            <div class="relative flex items-center gap-4">
              <div class="w-12 h-12 rounded-xl bg-sabios-gold/20 ring-1 ring-sabios-gold/40
                          flex items-center justify-center shrink-0">
                <ion-icon name="play-circle" class="text-2xl text-sabios-gold"></ion-icon>
              </div>
              <div class="flex-1 min-w-0">
                <h2 class="font-display text-base font-extrabold leading-tight">{{ t('tienda.rewardedVideo.title') }}</h2>
                <p class="text-xs text-white/70 leading-snug mt-0.5">{{ t('tienda.rewardedVideo.subtitle') }}</p>
                @if (videoReward) {
                  <p class="text-[11px] text-sabios-gold font-bold mt-1">
                    {{ t('tienda.rewardedVideo.remaining', { remaining: videoReward.remaining, cap: videoReward.cap }) }}
                  </p>
                }
              </div>
            </div>
            <button
              type="button"
              (click)="watchRewarded($event)"
              [disabled]="!canWatchVideo"
              class="sb-btn sb-btn-gold mt-4 w-full tracking-wide">
              <ion-icon name="play" class="text-base"></ion-icon>
              {{ (videoReward && videoReward.remaining <= 0)
                  ? t('tienda.rewardedVideo.capReached')
                  : t('tienda.rewardedVideo.cta') }}
            </button>
          </div>
        }

        <!-- Pack cards (hidden on native until IAP is configured) -->
        @if (canBuyPacks) {
        <div class="grid grid-cols-1 gap-3">
          @for (pack of packs; track pack.id; let i = $index) {
            <div appAnimateIn variant="pop" [animateInIndex]="i + 3"
                 class="relative rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 p-4
                        flex items-center gap-4 overflow-hidden">
              @if (pack.onSale) {
                <span class="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-sabios-accent
                             text-white text-[10px] font-extrabold tracking-wider shadow-sabios-glow">
                  {{ t('tienda.onSale') }}
                </span>
              } @else if (pack.bonusLabel) {
                <span class="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-sabios-gold
                             text-sabios-primary text-[10px] font-extrabold tracking-wider shadow-sabios-glow">
                  {{ pack.bonusLabel }}
                </span>
              }
              <div class="w-12 h-12 rounded-xl bg-sabios-accent/15 flex items-center justify-center shrink-0">
                <img src="assets/icons/sabicoin.svg" alt="" width="28" height="28"
                     style="width:28px;height:28px;" />
              </div>
              <div class="flex-1 min-w-0">
                <div class="font-display text-xl font-extrabold text-sabios-primary leading-none">
                  {{ pack.coins }} <span class="text-sm font-bold text-sabios-muted">{{ t('tienda.coins') }}</span>
                </div>
                <div class="text-xs text-sabios-muted mt-1">{{ t('tienda.pack.' + pack.id) }}</div>
              </div>
              <button
                type="button"
                (click)="buy(pack, $event)"
                class="shrink-0 px-4 py-2.5 rounded-xl bg-sabios-gold text-sabios-primary
                       font-extrabold tracking-wide shadow-sabios-glow
                       hover:brightness-105 active:scale-[0.97] transition-all
                       inline-flex flex-col items-center leading-tight gap-0.5">
                @if (pack.onSale && pack.salePriceEur != null) {
                  <span class="text-[11px] font-bold text-sabios-primary/60 line-through">
                    {{ pack.priceEur.toFixed(2) }} €
                  </span>
                  <span>{{ pack.salePriceEur.toFixed(2) }} €</span>
                } @else {
                  <span>{{ pack.priceEur.toFixed(2) }} €</span>
                }
              </button>
            </div>
          }
        </div>
        }

        <!-- Coin movements / ledger history -->
        <div class="rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 p-5">
          <h2 class="font-display text-lg font-extrabold text-sabios-primary mb-1">{{ t('wallet.history.title') }}</h2>
          <p class="text-xs text-sabios-muted mb-3">{{ t('wallet.history.subtitle') }}</p>

          @if (historyError) {
            <p class="text-sm text-sabios-muted py-4 text-center">{{ t('wallet.history.loadError') }}</p>
          } @else if (history.length === 0) {
            <p class="text-sm text-sabios-muted py-4 text-center">{{ t('wallet.history.empty') }}</p>
          } @else {
            <ul class="divide-y divide-slate-100 dark:divide-slate-700">
              @for (h of history; track h.id) {
                <li class="flex items-center justify-between gap-3 py-2.5">
                  <div class="flex items-center gap-3 min-w-0">
                    <div class="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                         [class]="h.delta >= 0
                           ? 'bg-emerald-100 dark:bg-emerald-500/15'
                           : 'bg-rose-100 dark:bg-rose-500/15'">
                      <ion-icon
                        [name]="h.delta >= 0 ? 'arrow-up' : 'arrow-down'"
                        class="text-sm"
                        [class]="h.delta >= 0
                          ? 'text-emerald-600 dark:text-emerald-300'
                          : 'text-rose-600 dark:text-rose-300'">
                      </ion-icon>
                    </div>
                    <div class="min-w-0">
                      <div class="text-sm font-semibold text-sabios-primary truncate">{{ reasonLabel(h.reason) }}</div>
                      <div class="text-[11px] text-sabios-muted">{{ formatDate(h.createdAt) }}</div>
                    </div>
                  </div>
                  <span class="shrink-0 inline-flex items-center gap-1 text-sm font-extrabold"
                        [class.text-sabios-success]="h.delta >= 0"
                        [class.text-sabios-danger]="h.delta < 0">
                    {{ h.delta >= 0 ? '+' : '' }}{{ h.delta }}
                    <img src="assets/icons/sabicoin.svg" alt="" width="14" height="14"
                         style="width:14px;height:14px;" />
                  </span>
                </li>
              }
            </ul>

            @if (isLoadingMore && history.length > 0) {
              <div class="flex items-center justify-center py-3">
                <ion-spinner name="crescent" color="primary"></ion-spinner>
              </div>
            } @else if (!canLoadMore && history.length >= HISTORY_PAGE) {
              <p class="text-center text-[11px] text-sabios-muted py-3">{{ t('wallet.history.allLoaded') }}</p>
            }
          }
        </div>

        <p class="text-center text-[11px] text-sabios-muted px-4 mt-1">{{ t('tienda.disclaimer') }}</p>
      </div>

      <!-- Progressive load: pulls the next ledger page as the user nears the
           bottom. Disabled once there is nothing more to fetch, so heavy users
           never render thousands of rows at once. -->
      <ion-infinite-scroll [disabled]="!canLoadMore" (ionInfinite)="onInfiniteScroll($event)">
        <ion-infinite-scroll-content loadingSpinner="crescent"></ion-infinite-scroll-content>
      </ion-infinite-scroll>
    </ion-content>
    </ng-container>
  `,
  styles: [`
    ion-content { --background: var(--sabios-bg); }
  `],
})
export class HomeTiendaPage extends BasePage implements OnInit {
  private readonly coinApi = inject(CoinApi);
  private readonly transloco = inject(TranslocoService);
  private readonly haptics = inject(HapticsService);
  private readonly platform = inject(PlatformService);
  private readonly iap = inject(IapService);
  private readonly adMob = inject(AdMobService);

  /** Native-only: show the "watch a video for SabiCoins" button when AdMob is live. */
  protected readonly showRewardedAd = this.platform.isNative && this.adMob.isAvailable();

  /**
   * Whether purchasable packs are shown at all. On the web, Stripe is always
   * an option; on native, digital goods MUST go through IAP — while RevenueCat
   * / store products aren't configured, showing "buy" buttons that can only
   * fail is both bad UX and an App Review rejection risk, so we hide the packs
   * and the Tienda leads with the free ways to earn coins.
   *
   * En builds de desarrollo los packs se muestran igualmente para poder
   * revisar la sección (el tap enseña el aviso "no disponible", nunca cobra);
   * en producción siguen ocultos hasta configurar RevenueCat.
   */
  protected readonly canBuyPacks =
    this.platform.isWeb || this.iap.isAvailable() || !environment.production;

  /** Pack catalog with live prices. Seeded with the static catalog so the UI
   *  renders instantly, then replaced with the server's (sale-aware) prices. */
  public packs: CoinPack[] = COIN_PACKS;
  protected rewards: CoinRewards | null = null;

  /** Today's rewarded-video state (per-video reward + how many remain today).
   *  Null until fetched; the server enforces the daily cap authoritatively. */
  protected videoReward: VideoRewardState | null = null;
  /** True while a rewarded video is being watched/claimed (guards double taps). */
  protected claimingVideo = false;

  /** Coin ledger history (newest first), surfaced as a movements list. */
  protected history: CoinLedgerEntry[] = [];
  protected historyError = false;
  protected canLoadMore = false;
  /** True while a page request is in flight (guards against double-fetch). */
  protected isLoadingMore = false;
  /** Rows per ledger page. Exposed to the template for the "all loaded" hint. */
  protected readonly HISTORY_PAGE = 20;

  /**
   * Static "what to spend coins on" rows. Costs mirror the backend
   * `app.powerup.cost.*` defaults via {@link POWER_UP_COST} (display only —
   * the authoritative debit happens server-side).
   */
  protected readonly spendItems: ReadonlyArray<{
    key: string; titleKey: string; bodyKey: string; icon: string; color: string; cost?: number;
  }> = [
    { key: 'doubleOrNothing', titleKey: 'tienda.spend.doubleOrNothing.title', bodyKey: 'tienda.spend.doubleOrNothing.body', icon: 'flash', color: '#f59e0b', cost: POWER_UP_COST.double_or_nothing },
    { key: 'spy', titleKey: 'tienda.spend.spy.title', bodyKey: 'tienda.spend.spy.body', icon: 'eye', color: '#6366f1', cost: POWER_UP_COST.spy },
    { key: 'sabotage', titleKey: 'tienda.spend.sabotage.title', bodyKey: 'tienda.spend.sabotage.body', icon: 'swap-horizontal', color: '#ef4444', cost: POWER_UP_COST.sabotage },
    { key: 'shield', titleKey: 'tienda.spend.shield.title', bodyKey: 'tienda.spend.shield.body', icon: 'shield', color: '#10b981', cost: POWER_UP_COST.shield },
    { key: 'repick', titleKey: 'tienda.spend.repick.title', bodyKey: 'tienda.spend.repick.body', icon: 'refresh', color: '#3b82f6', cost: POWER_UP_COST.repick },
  ];

  /** Known ledger reasons → i18n keys under `wallet.reason.*`. */
  private static readonly KNOWN_REASONS = new Set([
    'prediction_reward', 'purchase', 'powerup_sabotage', 'powerup_shield', 'powerup_repick',
    'powerup_double_or_nothing', 'powerup_spy', 'admin_adjust', 'matchday_rank', 'prediction_streak',
    'reward_video',
  ]);

  public ngOnInit(): void {
    void this.loadAll();
  }

  /**
   * Loads everything the page renders above the ledger pagination: the wallet
   * balance, the per-prediction rewards, the (sale-aware) pack prices and the
   * first ledger page. Reused by both {@link ngOnInit} and pull-to-refresh so
   * the API logic lives in exactly one place. Awaitable for the refresher.
   */
  private async loadAll(): Promise<void> {
    await Promise.all([
      // Hydrate the balance chip with the authoritative server balance.
      this.coinApi.fetchWallet().catch(() => undefined),
      // Show users exactly how many SabiCoins each correct prediction awards.
      this.coinApi
        .fetchRewards()
        .then((r) => {
          this.rewards = r;
          this.cdr.markForCheck();
        })
        .catch(() => undefined),
      // Pull current prices so any live admin sale is reflected (with strike-through).
      this.coinApi
        .fetchPacks()
        .then((p) => {
          this.packs = p;
          this.cdr.markForCheck();
        })
        .catch(() => undefined),
      // Native only: how many rewarded videos remain today (server-enforced cap).
      this.showRewardedAd
        ? this.coinApi
            .fetchVideoRewardState()
            .then((s) => {
              this.videoReward = s;
              this.cdr.markForCheck();
            })
            .catch(() => undefined)
        : Promise.resolve(),
      // Surface the coin ledger (matchday-rank prizes, streak bonuses, power-up
      // debits, purchases, prediction rewards).
      this.loadHistory(0),
    ]);
  }

  /**
   * Native pull-to-refresh: a medium tactile thud, then re-pulls all page data
   * via the shared {@link loadAll}. `complete()` always runs (try/finally) so the
   * refresher spinner dismisses even if a fetch rejects.
   */
  protected async onRefresh(ev: CustomEvent): Promise<void> {
    this.haptics.impact();
    try {
      await this.loadAll();
    } finally {
      await (ev.target as HTMLIonRefresherElement).complete();
    }
  }

  /** Loads (or appends) a page of ledger history. `isLoadingMore` guards against
   *  overlapping fetches (a fast scroll can fire the infinite-scroll twice). */
  private async loadHistory(offset: number): Promise<void> {
    if (this.isLoadingMore) return;
    this.isLoadingMore = true;
    const limit = this.HISTORY_PAGE;
    try {
      const page = await this.coinApi.fetchHistory(limit, offset);
      this.history = offset === 0 ? page.rows : [...this.history, ...page.rows];
      this.canLoadMore = page.hasMore;
      this.historyError = false;
    } catch {
      if (offset === 0) this.historyError = true;
    } finally {
      this.isLoadingMore = false;
      this.cdr.markForCheck();
    }
  }

  /**
   * `ion-infinite-scroll` handler: appends the next page as the user nears the
   * bottom, then re-enables the spinner for the following page. Always completes
   * the event so the loading indicator dismisses even on error.
   */
  protected async onInfiniteScroll(event: Event): Promise<void> {
    await this.loadHistory(this.history.length);
    const target = event.target as HTMLIonInfiniteScrollElement;
    await target.complete();
  }

  /** Maps a ledger `reason` to a localized label (falls back to `unknown`). */
  protected reasonLabel(reason: string): string {
    const key = HomeTiendaPage.KNOWN_REASONS.has(reason) ? reason : 'unknown';
    return this.transloco.translate('wallet.reason.' + key);
  }

  /** Localized short date+time for a ledger entry (UTC-safe via date.helper). */
  protected formatDate(iso: string): string {
    return formatKickoff(iso, { withZone: false });
  }

  /** Reward rows in display order, mapping each to its i18n label key. */
  protected rewardRows(): Array<{ key: string; amount: number }> {
    const r = this.rewards;
    if (!r) return [];
    const rows = [
      { key: 'tienda.rewards.matchExact', amount: r.matchExact },
      { key: 'tienda.rewards.matchOutcome', amount: r.matchOutcome },
      { key: 'tienda.rewards.matchMvp', amount: r.matchMvp },
      { key: 'tienda.rewards.matchScorer', amount: r.matchScorer },
    ];
    // Older backends omit the assister reward — only render it when present.
    if (typeof r.matchAssister === 'number') {
      rows.push({ key: 'tienda.rewards.matchAssister', amount: r.matchAssister });
    }
    rows.push(
      { key: 'tienda.rewards.matchCards', amount: r.matchCards },
      { key: 'tienda.rewards.globalCorrect', amount: r.globalCorrect },
    );
    return rows;
  }

  /** Whether the "watch a video" button can be tapped right now: native ad
   *  available, not mid-claim, and the server says videos remain today. */
  protected get canWatchVideo(): boolean {
    return !this.claimingVideo && (this.videoReward?.remaining ?? 1) > 0;
  }

  /**
   * Native rewarded-video flow: show an AdMob rewarded ad and, only if the user
   * earned the reward (the reward event fired), credit the wallet server-side
   * and give coins-fly + haptic + toast feedback. If the ad is dismissed early
   * or unavailable, nothing happens (no charge, no credit).
   *
   * The daily cap is enforced by the server; the returned state refreshes the
   * remaining counter and disables the button when 0 remain. A cap hit (HTTP
   * 409) still re-reads the state so the UI settles on the correct disabled view.
   */
  protected async watchRewarded(event?: Event): Promise<void> {
    if (!this.canWatchVideo) return;
    const target = event?.currentTarget as HTMLElement | undefined;
    this.claimingVideo = true;
    try {
      const rewarded = await this.adMob.showRewarded();
      if (!rewarded) return;
      const state = await this.coinApi.rewardVideo();
      this.videoReward = state;
      coinFly(target);
      this.haptics.success();
      await this.toast.show(this.transloco.translate('tienda.purchasedToast'), 'success');
    } catch (err) {
      // On any failure (incl. the cap-reached 409) re-sync the server state so
      // the remaining counter / disabled button reflect reality.
      await this.coinApi.fetchVideoRewardState().then((s) => (this.videoReward = s)).catch(() => undefined);
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    } finally {
      this.claimingVideo = false;
      this.cdr.markForCheck();
    }
  }

  protected async buy(pack: CoinPack, event?: Event): Promise<void> {
    // Native shells must sell digital goods through the store (App Store /
    // Play), never Stripe — route coin packs through RevenueCat IAP there.
    if (this.platform.isNative) {
      await this.buyNative(pack, event);
      return;
    }
    try {
      const session = await this.loading.wrap(
        this.coinApi.createCheckoutSession(pack.id as CoinPackId),
        this.transloco.translate('common.loading'),
      );
      if (session.devUnlock) {
        // Coins-fly feedback from the pressed button before the balance ticks up.
        coinFly(event?.currentTarget as HTMLElement | undefined);
        await this.coinApi.fetchWallet();
        await this.toast.show(this.transloco.translate('tienda.purchasedToast'), 'success');
        return;
      }
      if (!session.checkoutUrl) {
        await this.alert.show({
          header: this.transloco.translate('tienda.unavailable.title'),
          message: this.transloco.translate('tienda.unavailable.body'),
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
   * Native coin purchase via RevenueCat (StoreKit / Play Billing). On success
   * the wallet is credited server-side by the RevenueCat webhook, so we just
   * refetch the balance. When IAP isn't configured yet (no store products), we
   * surface the "unavailable" message instead of charging.
   */
  private async buyNative(pack: CoinPack, event?: Event): Promise<void> {
    try {
      const outcome = await this.loading.wrap(
        this.iap.purchase(pack.id as CoinPackId),
        this.transloco.translate('common.loading'),
      );
      if (outcome === 'purchased') {
        coinFly(event?.currentTarget as HTMLElement | undefined);
        this.haptics.success();
        await this.coinApi.fetchWallet();
        await this.toast.show(this.transloco.translate('tienda.purchasedToast'), 'success');
        return;
      }
      if (outcome === 'cancelled') {
        return;
      }
      if (outcome === 'unavailable') {
        await this.alert.show({
          header: this.transloco.translate('tienda.unavailable.title'),
          message: this.transloco.translate('tienda.unavailable.body'),
          buttons: ['OK'],
        });
        return;
      }
      await this.alert.show({
        header: 'Error',
        message: this.transloco.translate('tienda.unavailable.body'),
        buttons: ['OK'],
      });
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    }
  }
}
