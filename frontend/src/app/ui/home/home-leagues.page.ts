import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, ActionSheetController } from '@ionic/angular';
import { TranslocoModule, TranslocoService } from '@ngneat/transloco';

import { BasePage } from '@app/ui/shared/base/base.page';
import { LeagueCardComponent } from '@app/ui/shared/components/league-card.component';
import { AnimateInDirective } from '@app/ui/shared/directives/animate-in.directive';
import { EmptyStateComponent } from '@app/ui/shared/components/empty-state.component';
import { CountdownChipComponent } from '@app/ui/shared/components/countdown-chip.component';
import { CoinBalanceChipComponent } from '@app/ui/shared/components/coin-balance-chip.component';
import { AvatarComponent } from '@app/ui/shared/components/avatar.component';
import { AuthApi } from '@domain/service/api/auth.api';
import { SessionUser } from '@domain/model/auth/session-user.model';
import { defer } from '@domain/function/promise.helper';
import { LeagueApi } from '@domain/service/api/league.api';
import { MatchApi } from '@domain/service/api/match.api';
import { Match } from '@domain/model/match.model';
import { League } from '@domain/model/league.model';
import { PushNotificationsService } from '@domain/service/push/push-notifications.service';
import { HapticsService } from '@domain/service/haptics/haptics.service';
import { PlatformService } from '@domain/service/platform/platform.service';
import { AlertController } from '@ionic/angular';

interface SummaryLike { points?: number; position?: number; totalMembers?: number }

/**
 * "Mis ligas" tab content. Lists every league the user belongs to as a
 * `LeagueCard`. The FAB opens an action sheet to either create or join.
 */
@Component({
  selector: 'app-home-leagues-page',
  standalone: true,
  imports: [
    CommonModule, IonicModule, TranslocoModule,
    LeagueCardComponent, EmptyStateComponent,
    CountdownChipComponent, AvatarComponent,
    CoinBalanceChipComponent,
    AnimateInDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
    <ion-header class="ion-no-border">
      <ion-toolbar style="--background: transparent; --border-width: 0;">
        <ion-title style="--color: transparent;">{{ t('home.tabs.leagues') }}</ion-title>
        <!-- SabiCoins balance (tap → Tienda). Lives in the toolbar so the tap is
             not swallowed by the transparent header over the fullscreen content. -->
        <button
          slot="end"
          type="button"
          (click)="goToTienda()"
          [attr.aria-label]="t('home.tabs.tienda')"
          class="mr-3 active:scale-95 transition-transform">
          <app-coin-balance-chip></app-coin-balance-chip>
        </button>
      </ion-toolbar>
    </ion-header>

    <ion-content [fullscreen]="true" class="ion-no-padding">
      <ion-refresher slot="fixed" (ionRefresh)="onRefresh($event)">
        <ion-refresher-content></ion-refresher-content>
      </ion-refresher>

      <!-- Hero band: gradient + greeting + countdown -->
      <div class="relative overflow-hidden bg-sabios-hero text-white px-5 pb-10"
           style="padding-top: calc(1.5rem + env(safe-area-inset-top));">
        <!-- decorative glows -->
        <div class="absolute -top-20 -right-20 w-64 h-64 rounded-full bg-sabios-accent/20 blur-[50px] pointer-events-none"></div>
        <div class="absolute -bottom-16 -left-10 w-56 h-56 rounded-full bg-blue-500/20 blur-[50px] pointer-events-none"></div>

        <div class="relative flex items-center gap-3">
          <app-avatar
            [displayName]="me?.displayName || me?.email"
            [userId]="me?.id"
            [avatarUrl]="me?.avatarUrl"
            [size]="48">
          </app-avatar>
          <div class="flex-1 min-w-0">
            <p class="text-[11px] uppercase tracking-[0.18em] text-sabios-accent font-semibold">
              {{ t('home.welcome') }}
            </p>
            <h1 class="text-2xl font-display font-extrabold tracking-tight truncate">
              {{ t('home.greeting', { name: greetingName() }) }} <span class="inline-block">👋</span>
            </h1>
          </div>
        </div>

        <div class="relative mt-4 flex flex-nowrap items-center gap-2">
          <app-countdown-chip
            [targetDate]="laligaStart()"
            [label]="t('home.countdown')">
          </app-countdown-chip>
          <span class="inline-flex items-center gap-2 rounded-full px-3 py-1.5
                       bg-sabios-glass backdrop-blur-md ring-1 ring-white/15
                       text-white text-xs font-semibold tracking-wide shadow-sabios-card
                       leading-[1.25rem]">
            <span class="w-1.5 h-1.5 rounded-full bg-sabios-accent animate-live-pulse"></span>
            @if (loaded) {
              {{ leagues.length }} {{ leagues.length === 1 ? t('home.leagueCount_one') : t('home.leagueCount_other') }}
            } @else {
              &hellip;
            }
          </span>
        </div>
      </div>

      <!-- Leagues list (lifted up onto the hero) -->
      <div class="-mt-4 px-4 pb-40 relative z-10">
        @if (!loaded && fetchFailed) {
          <!-- First fetch failed (API down / no network): visible retry instead
               of skeletons forever. -->
          <div class="rounded-3xl bg-white shadow-sabios-card p-6 text-center">
            <ion-icon name="cloud-offline-outline" class="text-4xl text-sabios-muted"></ion-icon>
            <p class="mt-2 font-bold text-sabios-primary">{{ t('common.loadError.title') }}</p>
            <p class="mt-1 text-sm text-sabios-muted">{{ t('common.loadError.subtitle') }}</p>
            <button type="button" class="sb-btn sb-btn-gold sb-btn-sm mt-4 px-6" (click)="retry()">
              {{ t('common.loadError.retry') }}
            </button>
          </div>
        } @else if (!loaded) {
          <!-- Skeleton league cards while the first fetch is in flight (the
               empty-state must never flash before the user's leagues land). -->
          <div class="flex flex-col gap-4" aria-hidden="true">
            @for (s of [0, 1]; track s) {
              <div class="rounded-3xl overflow-hidden shadow-sabios-card">
                <div class="sb-skeleton h-28 rounded-none"></div>
                <div class="bg-white p-4 flex items-center justify-between">
                  <div class="sb-skeleton h-4 w-28"></div>
                  <div class="sb-skeleton h-4 w-20"></div>
                </div>
              </div>
            }
          </div>
        } @else if (leagues.length === 0) {
          <div class="rounded-3xl bg-white shadow-sabios-card">
            <app-empty-state
              icon="people-outline"
              [title]="t('home.empty.title')"
              [subtitle]="t('home.empty.subtitle')"
              [ctaLabel]="t('home.createOrJoin')"
              (cta)="openActions()">
            </app-empty-state>
          </div>
        } @else {
          <div class="flex flex-col gap-4">
            @for (league of leagues; track league.id; let i = $index) {
              <app-league-card
                appAnimateIn [animateInIndex]="i"
                [league]="league"
                [mySummary]="summaryFor(league.id)"
                (click)="openLeague(league.id)">
              </app-league-card>
            }
          </div>
        }
      </div>

      <!-- AdBanner is mounted globally in AppComponent — no per-page duplicate. -->

      <!-- Premium gold FAB -->
      <ion-fab slot="fixed" vertical="bottom" horizontal="end" class="mb-20 mr-2">
        <ion-fab-button
          (click)="openActions()"
          class="sabios-fab sb-press"
          style="--background: transparent; --box-shadow: none;">
          <span class="absolute inset-0 rounded-full bg-sabios-gold"
                style="box-shadow: var(--sb-glow-gold-strong), var(--sb-inset-hi);"></span>
          <ion-icon name="add" class="relative text-3xl text-sabios-primary"></ion-icon>
        </ion-fab-button>
      </ion-fab>
    </ion-content>
    </ng-container>
  `,
  styles: [`
    ion-content { --background: var(--sabios-bg); }
    .sabios-fab { width: 60px; height: 60px; }
  `],
})
export class HomeLeaguesPage extends BasePage implements OnInit {
  private readonly actionSheet = inject(ActionSheetController);
  private readonly leagueApi = inject(LeagueApi);
  private readonly matchApi = inject(MatchApi);
  private readonly authApi = inject(AuthApi);
  private readonly transloco = inject(TranslocoService);

  public leagues: League[] = [];
  public loaded = false;
  public fetchFailed = false;
  public summaries: Record<string, SummaryLike | undefined> = {};
  public me: SessionUser | null = null;
  private matches: Match[] = [];

  private readonly push = inject(PushNotificationsService);
  private readonly alertCtrl = inject(AlertController);
  private readonly haptics = inject(HapticsService);
  private readonly platform = inject(PlatformService);

  public ngOnInit(): void {
    this.subscribe(this.leagueApi.all$(), (l) => (this.leagues = l));
    this.subscribe(this.matchApi.all$(), (ms) => (this.matches = ms));
    this.subscribe(this.leagueApi.loaded$(), (v) => (this.loaded = v));
    this.subscribe(this.authApi.me$(), (m) => {
      this.me = m;
      if (m) this.maybeShowPushPrompt(m.id);
    });
    defer(async () => {
      await this.fetchLeagues();
    });
    // El chip de cuenta atrás apunta al primer partido PD pendiente; si el
    // store llega frío (arranque en esta pestaña) se piden las fixtures una vez.
    if (this.matches.length === 0) {
      defer(async () => this.matchApi.fetchAll().catch(() => {}));
    }
  }

  /**
   * Inicio de LaLiga: kickoff del primer partido PD aún por jugar. Mientras
   * football-data no publique el calendario 26/27 (o el store esté frío) se usa
   * la fecha anunciada de arranque como fallback.
   */
  protected laligaStart(): string {
    let earliest: string | null = null;
    for (const m of this.matches) {
      if ((m.competitionCode ?? 'WC') !== 'PD') continue;
      if (m.status !== 'scheduled' || !m.kickoffAt) continue;
      if (new Date(m.kickoffAt).getTime() <= Date.now()) continue;
      if (!earliest || m.kickoffAt < earliest) earliest = m.kickoffAt;
    }
    return earliest ?? '2026-08-15';
  }

  /** First fetch with a visible failure state (skeletons must never be forever). */
  private async fetchLeagues(): Promise<void> {
    try {
      this.fetchFailed = false;
      await this.leagueApi.fetchAll();
    } catch {
      this.fetchFailed = true;
      this.cdr.markForCheck();
    }
  }

  protected async retry(): Promise<void> {
    this.haptics.tap();
    await this.fetchLeagues();
  }

  private async maybeShowPushPrompt(userId: string): Promise<void> {
    const key = `sabios_push_onboarded_${userId}`;
    if (localStorage.getItem(key)) return;
    if (!this.push.isSupported()) return;
    localStorage.setItem(key, '1');

    // Native WebViews (iOS/Android) don't expose the web Notification API —
    // touching Notification.permission there throws a ReferenceError. On
    // native we go straight to the friendly pre-prompt; push.activate()
    // triggers the OS-level permission dialog itself.
    if (!this.platform.isNative) {
      if (Notification.permission === 'granted') {
        defer(async () => {
          try { await this.push.activate(); } catch { /* swallow */ }
        });
        return;
      }
      if (Notification.permission === 'denied') return;
    }

    const alert = await this.alertCtrl.create({
      header: this.transloco.translate('home.pushPrompt.title'),
      message: this.transloco.translate('home.pushPrompt.body'),
      cssClass: 'sabios-alert-preline',
      buttons: [
        { text: this.transloco.translate('home.pushPrompt.later'), role: 'cancel' },
        {
          text: this.transloco.translate('home.pushPrompt.enable'),
          handler: () => {
            defer(async () => {
              try { await this.push.activate(); } catch { /* denied or failed */ }
            });
          },
        },
      ],
    });
    await alert.present();
  }

  public ionViewWillEnter(): void {
    defer(async () => {
      await this.leagueApi.fetchAll();
    });
  }

  /** Native pull-to-refresh: reloads the user's leagues. */
  public async onRefresh(ev: CustomEvent): Promise<void> {
    this.haptics.impact();
    try {
      await this.leagueApi.fetchAll();
    } finally {
      await (ev.target as HTMLIonRefresherElement).complete();
    }
  }

  /** First name (or email local-part as fallback) for the greeting. */
  protected greetingName(): string {
    const raw = this.me?.displayName?.trim() || this.me?.email?.split('@')[0] || 'sabio';
    return raw.split(' ')[0];
  }

  protected summaryFor(leagueId: string): SummaryLike | null {
    return this.summaries[leagueId] ?? null;
  }

  /** Tap on the SabiCoins balance chip → open the Tienda (coin shop) tab. */
  protected async goToTienda(): Promise<void> {
    await this.router.navigate(['/home/tienda']);
  }

  protected async openLeague(id: string): Promise<void> {
    await this.router.navigate(['/leagues', id]);
  }

  protected async openActions(): Promise<void> {
    const sheet = await this.actionSheet.create({
      header: 'Liga',
      buttons: [
        {
          text: this.transloco.translate('home.createNew'),
          icon: 'add-circle-outline',
          handler: () => { this.router.navigate(['/leagues/create']); },
        },
        {
          text: this.transloco.translate('home.joinWithCode'),
          icon: 'key-outline',
          handler: () => { this.router.navigate(['/leagues/join']); },
        },
        { text: this.transloco.translate('common.cancel'), role: 'cancel', icon: 'close' },
      ],
    });
    await sheet.present();
  }
}
