import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { TranslocoModule, TranslocoService } from '@ngneat/transloco';

import { BasePage } from '@app/ui/shared/base/base.page';
import { ProBadgeComponent } from '@app/ui/shared/components/pro-badge.component';
import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { LeaderboardSegmentComponent } from './leaderboard-segment.component';
import { PredictionsSegmentComponent } from './predictions-segment.component';
import { MatchesSegmentComponent } from './matches-segment.component';
import { MembersSegmentComponent } from './members-segment.component';
import { ScoringSegmentComponent } from './scoring-segment.component';
import { AppFooterComponent } from '@app/ui/shared/components/app-footer.component';
import { AuthStore } from '@domain/store/auth/auth.store';
import { LeagueApi } from '@domain/service/api/league.api';
import { League, isPro as leagueIsPro } from '@domain/model/league.model';
import { defer } from '@domain/function/promise.helper';

const INTERSTITIAL_KEY = 'sabios_interstitial_count';
const REOPEN_UPSELL_KEY = 'sabios_reopen_upsell_seen';
const PRICE_DROP_KEY = 'sabios_pricedrop_seen';

type SegmentKey = 'leaderboard' | 'predictions' | 'matches' | 'members' | 'scoring';

interface SegmentTab { key: SegmentKey; label: string; icon: string }

/**
 * Detail page for a single league. Holds the banner header, a 4-way segment,
 * and renders the matching segment component below.
 */
@Component({
  selector: 'app-league-detail-page',
  standalone: true,
  imports: [
    CommonModule,
    IonicModule,
    TranslocoModule,
    ProBadgeComponent,
    SabiosHeaderComponent,
    LeaderboardSegmentComponent,
    PredictionsSegmentComponent,
    MatchesSegmentComponent,
    MembersSegmentComponent,
    ScoringSegmentComponent,
    AppFooterComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
    <app-sabios-header
      title=""
      backHref="/home/leagues"
      [transparent]="true">
      <ion-button trailing (click)="shareInvite()">
        <ion-icon slot="icon-only" name="share-social-outline"></ion-icon>
      </ion-button>
    </app-sabios-header>

    <ion-content [fullscreen]="true" class="ion-no-padding">
      <!-- Hero banner -->
      <div class="relative overflow-hidden text-white px-6 pt-20 pb-16" [style.background]="bannerStyle()">
        <!-- soft layered glows -->
        <div class="absolute -top-16 -right-16 w-64 h-64 rounded-full bg-white/15 blur-2xl pointer-events-none"></div>
        <div class="absolute -bottom-20 -left-20 w-72 h-72 rounded-full bg-black/30 blur-2xl pointer-events-none"></div>
        <!-- subtle grid overlay -->
        <div class="absolute inset-0 pointer-events-none opacity-[0.08]"
             style="background-image:
               linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px),
               linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px);
               background-size: 28px 28px;">
        </div>

        <div class="relative flex flex-col items-center text-center gap-3">
          <div class="relative">
            <div class="w-28 h-28 rounded-3xl bg-white/15 backdrop-blur-md ring-1 ring-white/25
                        flex items-center justify-center text-7xl leading-none shadow-sabios-card animate-float-slow">
              @if (league?.crestImageUrl) {
                <img [src]="league!.crestImageUrl" class="w-28 h-28 rounded-3xl object-cover" [alt]="t('leagues.detail.crestAlt')" />
              } @else {
                {{ league?.crestEmoji || '⚽' }}
              }
            </div>
            @if (isOwner()) {
              @if (league?.tier === 'platinum') {
                <label class="absolute -bottom-1 -right-1 w-8 h-8 rounded-full
                              bg-sabios-gold text-sabios-primary
                              flex items-center justify-center
                              shadow-sabios-glow cursor-pointer
                              ring-2 ring-white/30
                              active:scale-90 transition-transform">
                  <ion-icon name="pencil" class="text-sm"></ion-icon>
                  <input type="file" accept="image/*" class="hidden"
                         #crestInput (change)="onCrestFileSelected($event)" />
                </label>
              } @else {
                <button type="button" (click)="goUpgrade()"
                  class="absolute -bottom-1 -right-1 w-8 h-8 rounded-full
                         bg-white/30 text-white/60
                         flex items-center justify-center
                         ring-2 ring-white/20
                         active:scale-90 transition-transform">
                  <ion-icon name="lock-closed" class="text-xs"></ion-icon>
                </button>
              }
            }
          </div>
          <div class="flex items-center gap-2">
            <h1 class="font-display text-3xl font-extrabold tracking-tight">
              {{ league?.name || 'Liga' }}
            </h1>
            @if (league?.tier === 'pro' || league?.tier === 'platinum') {
              <app-pro-badge [tier]="league?.tier === 'platinum' ? 'platinum' : 'pro'"></app-pro-badge>
            }
            @if (isOwner()) {
              <button type="button" (click)="promptRename()"
                class="w-7 h-7 rounded-full bg-white/15 ring-1 ring-white/25 text-white/80
                       flex items-center justify-center active:scale-90 transition-transform"
                aria-label="Renombrar liga">
                <ion-icon name="pencil" class="text-sm"></ion-icon>
              </button>
            }
          </div>
          @if (league?.motto) {
            <p class="text-sm italic text-white/80 max-w-xs">"{{ league!.motto }}"</p>
          }
          @if (league?.inviteCode) {
            <button
              type="button"
              (click)="copyInviteCode()"
              class="mt-1 inline-flex items-center gap-2 px-3 py-1.5 rounded-full
                     bg-sabios-glass backdrop-blur-md ring-1 ring-white/20
                     text-xs font-semibold hover:bg-white/15 active:scale-95 transition-all">
              <ion-icon [name]="codeCopied ? 'checkmark-circle' : 'key-outline'" [class.text-sabios-accent]="!codeCopied" [class.text-green-400]="codeCopied"></ion-icon>
              <span class="font-mono tracking-[0.3em]">{{ codeCopied ? t('leagues.detail.copied') : league!.inviteCode }}</span>
            </button>
          }
        </div>
      </div>

      <!-- Stylised segment chips. iOS/Android style: only the active tab
           shows its label, others are icon-only. Avoids label overflow
           outside the gold pill on narrow screens. -->
      <div class="-mt-8 px-3 mb-3 relative z-10">
        <div class="flex gap-1 p-1.5 rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5">
          @for (tab of tabs; track tab.key) {
            <button
              type="button"
              (click)="setSegment(tab.key)"
              [class.sabios-chip-active]="segment === tab.key"
              class="sabios-chip"
              [attr.aria-label]="t('leagues.detail.tabs.' + tab.key)">
              <ion-icon [name]="tab.icon" class="text-lg"></ion-icon>
              @if (segment === tab.key) {
                <span class="text-[12px] font-semibold whitespace-nowrap">{{ t('leagues.detail.tabs.' + tab.key) }}</span>
              }
            </button>
          }
        </div>
      </div>

      <!-- Segment body -->
      <div class="px-2 pb-32">
        @switch (segment) {
          @case ('leaderboard') {
            <app-leaderboard-segment [leagueId]="leagueId"></app-leaderboard-segment>
          }
          @case ('predictions') {
            <app-predictions-segment [leagueId]="leagueId"></app-predictions-segment>
          }
          @case ('matches') {
            <app-matches-segment [leagueId]="leagueId"></app-matches-segment>
          }
          @case ('members') {
            <app-members-segment
              [leagueId]="leagueId"
              [isOwner]="isOwner()"
              [currentUserId]="currentUserId()"
              [league]="league"
              (deleteRequested)="confirmDelete()">
            </app-members-segment>
          }
          @case ('scoring') {
            <app-scoring-segment [leagueId]="leagueId"></app-scoring-segment>
          }
        }
      </div>

      @if (showUpgradeCta()) {
        <div class="fixed left-0 right-0 px-3 pb-2 pointer-events-none z-30"
             style="bottom: calc(72px + env(safe-area-inset-bottom));">
          <button
            type="button"
            (click)="goUpgrade()"
            class="pointer-events-auto w-full py-3.5 rounded-2xl bg-sabios-gold text-sabios-primary
                   font-extrabold tracking-wide shadow-sabios-glow
                   hover:brightness-105 active:scale-[0.98] transition-all
                   inline-flex items-center justify-center gap-2">
            <span class="text-xl">👑</span>
            {{ upgradeCtaLabel() }}
            <ion-icon name="sparkles" class="text-lg"></ion-icon>
          </button>
        </div>
      }
      @if (showPriceDrop) {
        <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm"
             (click)="dismissPriceDrop()">
          <div class="mx-6 w-full max-w-sm rounded-3xl bg-sabios-glass backdrop-blur-xl
                      ring-1 ring-white/20 shadow-sabios-card p-8 text-center text-white"
               (click)="$event.stopPropagation()">
            <div class="text-4xl mb-2">🎉</div>
            <h2 class="font-display text-2xl font-extrabold mb-3">{{ t('leagues.priceDrop.title') }}</h2>
            <p class="text-sm text-white/90 mb-5">{{ t('leagues.priceDrop.message') }}</p>
            <div class="flex justify-center gap-3 mb-6">
              <div class="flex-1 rounded-2xl bg-white/10 ring-1 ring-white/15 p-3">
                <div class="text-[11px] uppercase tracking-wider text-white/60 font-bold">PRO</div>
                <div class="text-xs text-white/50 line-through">10 €</div>
                <div class="font-display text-xl font-extrabold text-sabios-gold">4,99 €</div>
              </div>
              <div class="flex-1 rounded-2xl bg-white/10 ring-1 ring-white/15 p-3">
                <div class="text-[11px] uppercase tracking-wider text-white/60 font-bold">PLATINUM</div>
                <div class="text-xs text-white/50 line-through">15 €</div>
                <div class="font-display text-xl font-extrabold text-sabios-gold">8,99 €</div>
              </div>
            </div>
            <button type="button" (click)="goUpgradeFromPriceDrop()"
              class="w-full py-3 rounded-2xl bg-sabios-gold text-sabios-primary
                     font-extrabold tracking-wide shadow-sabios-glow
                     hover:brightness-105 active:scale-[0.98] transition-all text-base">
              {{ t('leagues.priceDrop.cta') }}
            </button>
            <button type="button" (click)="dismissPriceDrop()"
              class="mt-3 text-xs text-white/50 hover:text-white/70 transition-colors">
              {{ t('leagues.priceDrop.dismiss') }}
            </button>
          </div>
        </div>
      }
      @if (showReopenUpsell && !showPriceDrop) {
        <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm"
             (click)="dismissReopenUpsell()">
          <div class="mx-6 w-full max-w-sm rounded-3xl bg-sabios-glass backdrop-blur-xl
                      ring-1 ring-white/20 shadow-sabios-card p-8 text-center text-white"
               (click)="$event.stopPropagation()">
            <h2 class="font-display text-2xl font-extrabold mb-4">{{ t('leagues.reopenUpsell.title') }}</h2>
            <p class="text-sm text-white/90 mb-6">{{ t('leagues.reopenUpsell.message') }}</p>
            <button type="button" (click)="goPlatinumFromUpsell()"
              class="w-full py-3 rounded-2xl bg-sabios-gold text-sabios-primary
                     font-extrabold tracking-wide shadow-sabios-glow
                     hover:brightness-105 active:scale-[0.98] transition-all text-base
                     inline-flex items-center justify-center gap-2">
              <span class="text-xl">👑</span>
              {{ t('leagues.reopenUpsell.cta') }}
            </button>
            <button type="button" (click)="dismissReopenUpsell()"
              class="mt-3 text-xs text-white/50 hover:text-white/70 transition-colors">
              {{ t('leagues.reopenUpsell.dismiss') }}
            </button>
          </div>
        </div>
      }
      @if (showInterstitial && !showReopenUpsell && !showPriceDrop) {
        <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm"
             (click)="dismissInterstitial()">
          <div class="mx-6 w-full max-w-sm rounded-3xl bg-sabios-glass backdrop-blur-xl
                      ring-1 ring-white/20 shadow-sabios-card p-8 text-center text-white"
               (click)="$event.stopPropagation()">
            <h2 class="font-display text-2xl font-extrabold mb-4">{{ t('leagues.interstitial.title') }}</h2>
            <ul class="text-left text-sm space-y-2 mb-6 text-white/90">
              <li>{{ t('leagues.interstitial.noAds') }}</li>
              <li>{{ t('leagues.interstitial.moreMembers') }}</li>
              <li>{{ t('leagues.interstitial.advancedPredictions') }}</li>
              <li>{{ t('leagues.interstitial.joker') }}</li>
            </ul>
            <button type="button" (click)="goProFromInterstitial()"
              class="w-full py-3 rounded-2xl bg-sabios-gold text-sabios-primary
                     font-extrabold tracking-wide shadow-sabios-glow
                     hover:brightness-105 active:scale-[0.98] transition-all text-base">
              {{ t('leagues.interstitial.cta') }}
            </button>
            <button type="button" (click)="dismissInterstitial()"
              class="mt-3 text-xs text-white/50 hover:text-white/70 transition-colors">
              {{ t('leagues.interstitial.dismiss') }}
            </button>
          </div>
        </div>
      }
    </ion-content>
    <app-footer active="leagues"></app-footer>
    </ng-container>
  `,
  styles: [`
    .sabios-floating-toolbar { position: absolute; top: 0; left: 0; right: 0; z-index: 30; }
    .sabios-chip {
      flex: 0 0 auto;
      min-width: 42px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 10px 12px;
      border-radius: 12px;
      color: #94a3b8;
      background: transparent;
      transition: all 220ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    .sabios-chip:active { transform: scale(0.95); }
    /* Active chip grows to fit its label inline */
    .sabios-chip-active {
      flex: 1 1 auto;
      background: linear-gradient(135deg, #f4c95d, #d6a52e);
      color: #0b1d3a;
      box-shadow: 0 6px 14px rgba(244, 201, 93, 0.35);
      font-weight: 700;
      padding: 10px 16px;
    }
  `],
})
export class LeagueDetailPage extends BasePage implements OnInit {
  private readonly authStore = inject(AuthStore);
  private readonly leagueApi = inject(LeagueApi);
  private readonly transloco = inject(TranslocoService);

  public leagueId: string | null = null;
  public league: League | null = null;
  public segment: SegmentKey = 'leaderboard';
  public showInterstitial = false;
  public showReopenUpsell = false;
  public showPriceDrop = false;

  public readonly tabs: SegmentTab[] = [
    { key: 'leaderboard', label: 'Tabla',        icon: 'trophy' },
    { key: 'predictions', label: 'Predicciones', icon: 'sparkles' },
    { key: 'matches',     label: 'Partidos',     icon: 'football' },
    { key: 'members',     label: 'Miembros',     icon: 'people' },
    { key: 'scoring',     label: 'Reglas',       icon: 'calculator' },
  ];

  public ngOnInit(): void {
    this.leagueId = this.paramOrNull('id');
    if (this.leagueId) {
      this.subscribe(this.leagueApi.byId$(this.leagueId), (l) => {
        this.league = l;
        this.maybeShowPriceDrop();
        this.maybeShowReopenUpsell();
      });
      defer(async () => {
        try {
          await this.leagueApi.fetchById(this.leagueId!);
        } catch (err: unknown) {
          const status = (err as { status?: number })?.status;
          if (status === 403 || status === 404) {
            await this.router.navigate(['/home/leagues']);
          }
        }
      });
    }
    this.checkInterstitial();
  }

  protected setSegment(value: SegmentKey | null): void {
    this.segment = value ?? 'leaderboard';
  }

  protected currentUserId(): string | null {
    return this.authStore.syncMe()?.id ?? null;
  }

  protected isOwner(): boolean {
    return !!this.league?.ownerUserId && this.league.ownerUserId === this.currentUserId();
  }

  protected showUpgradeCta(): boolean {
    return (this.league?.tier === 'free' || this.league?.tier === 'pro') && this.isOwner();
  }

  protected upgradeCtaLabel(): string {
    if (this.league?.tier === 'pro') return this.transloco.translate('leagues.detail.upgradeToPlat');
    return this.transloco.translate('leagues.detail.activatePro');
  }

  protected async goUpgrade(): Promise<void> {
    if (!this.leagueId) return;
    await this.router.navigate(['/leagues', this.leagueId, 'upgrade']);
  }

  /**
   * Confirms via `<ion-alert>` and calls `LeagueApi.deleteLeague(id)`. We
   * build the alert ourselves (rather than using `alert.confirm()`) so we can
   * use the localized button labels and the `destructive` role per the spec.
   */
  protected async confirmDelete(): Promise<void> {
    if (!this.league || !this.leagueId) return;
    const id = this.leagueId;
    const name = this.league.name || 'esta liga';
    const doDelete = async (): Promise<void> => {
      try {
        await this.loading.wrap(this.leagueApi.deleteLeague(id), 'Borrando...');
        await this.toast.show(this.transloco.translate('leagues.detail.deleteToast'), 'success');
        await this.router.navigate(['/home/leagues']);
      } catch {
        await this.alert.show({
          header: this.transloco.translate('leagues.detail.deleteError'),
          message: this.transloco.translate('common.retryLater'),
          buttons: [this.transloco.translate('common.ok')],
        });
      }
    };
    await this.alert.show({
      header: this.transloco.translate('leagues.detail.deleteConfirmTitle'),
      message: `Esta acción no se puede deshacer. Se borrarán todas las predicciones y miembros de "${name}".`,
      buttons: [
        { text: this.transloco.translate('common.cancel'), role: 'cancel' },
        { text: 'Sí, borrar', role: 'destructive', handler: () => { void doDelete(); } },
      ],
    });
  }

  /**
   * Owner-only league rename. Available on every tier (incl. FREE) — unlike
   * `customize`, the backend gates rename only by ownership. Uses an inline
   * `<ion-alert>` prompt; the handler keeps the alert open on invalid input by
   * returning `false`.
   */
  protected async promptRename(): Promise<void> {
    if (!this.league || !this.leagueId) return;
    const id = this.leagueId;
    const current = this.league.name ?? '';
    await this.alert.show({
      header: 'Renombrar liga',
      inputs: [{
        name: 'name',
        type: 'text',
        value: current,
        placeholder: 'Nombre de la liga',
        attributes: { maxlength: 30 },
      }],
      buttons: [
        { text: this.transloco.translate('common.cancel'), role: 'cancel' },
        {
          text: this.transloco.translate('common.save'),
          handler: (data: { name?: string }) => {
            const next = (data?.name ?? '').trim();
            if (next.length < 3 || next.length > 30) {
              void this.toast.show('El nombre debe tener entre 3 y 30 caracteres', 'warning');
              return false;
            }
            if (next !== current) void this.doRename(id, next);
            return true;
          },
        },
      ],
    });
  }

  private async doRename(id: string, name: string): Promise<void> {
    try {
      await this.loading.wrap(this.leagueApi.rename({ id, name }), 'Guardando...');
      await this.toast.show('Nombre actualizado', 'success');
    } catch {
      await this.toast.show('No se pudo cambiar el nombre', 'error');
    }
  }

  private interstitialChecked = false;

  private checkInterstitial(): void {
    const raw = parseInt(localStorage.getItem(INTERSTITIAL_KEY) ?? '0', 10);
    const count = (isNaN(raw) ? 0 : raw) + 1;
    localStorage.setItem(INTERSTITIAL_KEY, String(count));
    if (count % 5 !== 0) return;
    this.subscribe(this.leagueApi.all$(), (leagues) => {
      if (this.interstitialChecked) return;
      if (leagues.length === 0) return;
      this.interstitialChecked = true;
      if (this.showReopenUpsell || this.showPriceDrop) return; // those take priority this visit
      if (leagues.some((l) => leagueIsPro(l))) return;
      this.showInterstitial = true;
      this.cdr.markForCheck();
    });
  }

  protected dismissInterstitial(): void {
    this.showInterstitial = false;
    this.cdr.markForCheck();
  }

  protected async goProFromInterstitial(): Promise<void> {
    this.showInterstitial = false;
    this.cdr.markForCheck();
    if (this.leagueId) {
      await this.router.navigate(['/leagues', this.leagueId, 'upgrade']);
    }
  }

  private reopenUpsellChecked = false;

  /**
   * One-time-per-league PLATINUM upsell: when any member opens a FREE/PRO
   * league, advertise that PLATINUM can reopen locked global/group predictions.
   * Gated by a `${user}_${league}` localStorage flag so it shows once per league.
   * Takes priority over the generic "Hazte PRO" interstitial.
   */
  private maybeShowReopenUpsell(): void {
    if (this.reopenUpsellChecked) return;
    if (this.showPriceDrop) return; // price-drop announcement takes priority this visit
    const league = this.league;
    const userId = this.currentUserId();
    if (!league || !userId) return;
    if (league.tier !== 'free' && league.tier !== 'pro') return;
    this.reopenUpsellChecked = true;
    const key = `${REOPEN_UPSELL_KEY}_${userId}_${league.id}`;
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, '1');
    this.showReopenUpsell = true;
    this.showInterstitial = false; // never stack the two modals
    this.cdr.markForCheck();
  }

  protected dismissReopenUpsell(): void {
    this.showReopenUpsell = false;
    this.cdr.markForCheck();
  }

  protected async goPlatinumFromUpsell(): Promise<void> {
    this.showReopenUpsell = false;
    this.cdr.markForCheck();
    if (this.leagueId) {
      await this.router.navigate(['/leagues', this.leagueId, 'upgrade']);
    }
  }

  private priceDropChecked = false;

  /**
   * One-time (per user, globally) price-drop announcement: the first time a user
   * opens a FREE or PRO league, tell them PRO/PLATINUM are now cheaper for the
   * knockout launch. Gated by a per-user localStorage flag so it shows once ever,
   * and takes priority over the reopen upsell and the generic interstitial.
   */
  private maybeShowPriceDrop(): void {
    if (this.priceDropChecked) return;
    const league = this.league;
    const userId = this.currentUserId();
    if (!league || !userId) return;
    if (league.tier !== 'free' && league.tier !== 'pro') return;
    this.priceDropChecked = true;
    const key = `${PRICE_DROP_KEY}_${userId}`;
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, '1');
    this.showPriceDrop = true;
    this.showReopenUpsell = false;
    this.showInterstitial = false; // never stack modals
    this.cdr.markForCheck();
  }

  protected dismissPriceDrop(): void {
    this.showPriceDrop = false;
    this.cdr.markForCheck();
  }

  protected async goUpgradeFromPriceDrop(): Promise<void> {
    this.showPriceDrop = false;
    this.cdr.markForCheck();
    if (this.leagueId) {
      await this.router.navigate(['/leagues', this.leagueId, 'upgrade']);
    }
  }

  protected async onCrestFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input?.files?.[0];
    if (!file || !this.leagueId) return;
    input.value = '';
    try {
      const url = await this.loading.wrap(
        this.leagueApi.uploadCrestImage(this.leagueId, file),
        'Subiendo icono...',
      );
      if (this.league) {
        this.league = { ...this.league, crestImageUrl: url };
        this.cdr.markForCheck();
      }
      await this.toast.show('Icono actualizado', 'success');
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status === 402) {
        await this.toast.show('La imagen personalizada requiere Liga PLATINUM', 'warning');
      } else {
        await this.toast.show('No se pudo subir la imagen', 'error');
      }
    }
  }

  protected codeCopied = false;

  protected async copyInviteCode(): Promise<void> {
    if (!this.league?.inviteCode) return;
    try {
      await navigator.clipboard.writeText(this.league.inviteCode);
      this.codeCopied = true;
      this.cdr.markForCheck();
      setTimeout(() => { this.codeCopied = false; this.cdr.markForCheck(); }, 2000);
    } catch {
      await this.shareInvite();
    }
  }

  protected async shareInvite(): Promise<void> {
    const code = this.league?.inviteCode;
    const name = this.league?.name;
    if (!code) {
      await this.toast.show('Código de invitación no disponible', 'info');
      return;
    }
    const url = `${window.location.origin}/leagues/join?code=${code}`;
    const text = `Únete a "${name}" en Sabios 🧠⚽ con el código ${code}: ${url}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `Sabios — ${name}`, text, url });
        return;
      } catch {
        /* user cancelled / not supported — fall through to WhatsApp */
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  }

  protected bannerStyle(): string {
    const color = this.league?.bannerColor;
    if (color && color.startsWith('#')) {
      return `linear-gradient(160deg, ${color} 0%, ${this.darken(color, 0.4)} 100%)`;
    }
    const preset: Record<string, string> = {
      primary: '#0b1d3a', accent: '#f4c95d', success: '#1f9d55', danger: '#dc2626',
    };
    const c = preset[color ?? 'primary'] ?? '#0b1d3a';
    return `linear-gradient(160deg, ${c} 0%, ${this.darken(c, 0.4)} 100%)`;
  }

  private darken(hex: string, factor: number): string {
    const clean = hex.replace('#', '');
    const num = parseInt(clean.length === 3
      ? clean.split('').map((c) => c + c).join('')
      : clean, 16);
    const r = Math.max(0, Math.round(((num >> 16) & 0xff) * (1 - factor)));
    const g = Math.max(0, Math.round(((num >> 8) & 0xff) * (1 - factor)));
    const b = Math.max(0, Math.round((num & 0xff) * (1 - factor)));
    return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  }
}
