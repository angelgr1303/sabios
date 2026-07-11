import { ChangeDetectionStrategy, Component, Input, OnChanges, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { ScrollingModule } from '@angular/cdk/scrolling';
import { TranslocoModule, TranslocoService } from '@ngneat/transloco';

import { EmptyStateComponent } from '@app/ui/shared/components/empty-state.component';
import { AvatarComponent } from '@app/ui/shared/components/avatar.component';
import { BaseComponent } from '@app/ui/shared/base/base.component';
import { LeaderboardApi } from '@domain/service/api/leaderboard.api';
import { LeaderboardEntry } from '@domain/model/leaderboard.model';
import { LeagueApi } from '@domain/service/api/league.api';
import { AuthStore } from '@domain/store/auth/auth.store';
import { League, hasTramos, splitsOf } from '@domain/model/league.model';
import { Router } from '@domain/ionic/router';
import { Toast } from '@domain/ionic/toast.ionic';
import { defer } from '@domain/function/promise.helper';
import {
  PredictionShareService,
  ShareFallbackError,
} from '@domain/service/share/prediction-share.service';

/**
 * Leaderboard view with a 3-podium hero at the top (gold/silver/bronze) and
 * a clean list for positions 4+. Falls back to an empty-state when no entries.
 */
@Component({
  selector: 'app-leaderboard-segment',
  standalone: true,
  imports: [CommonModule, IonicModule, ScrollingModule, TranslocoModule, EmptyStateComponent, AvatarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- Tramo selector (club leagues with >1 tramo). "Total" = full season. -->
    @if (showTramoSelector()) {
      <ng-container *transloco="let t">
        <div class="px-3 pt-3 flex gap-2 overflow-x-auto no-scrollbar">
          <button
            type="button"
            (click)="selectTramo(0)"
            [class.bg-sabios-gold]="selectedTramo === 0"
            [class.text-sabios-primary]="selectedTramo === 0"
            [class.bg-white]="selectedTramo !== 0"
            [class.text-sabios-muted]="selectedTramo !== 0"
            class="shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold ring-1 ring-slate-200
                   active:scale-[0.97] transition-all">
            {{ t('leaderboard.tramoTotal') }}
          </button>
          @for (n of tramoIndexes(); track n) {
            <button
              type="button"
              (click)="selectTramo(n)"
              [class.bg-sabios-gold]="selectedTramo === n"
              [class.text-sabios-primary]="selectedTramo === n"
              [class.bg-white]="selectedTramo !== n"
              [class.text-sabios-muted]="selectedTramo !== n"
              class="shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold ring-1 ring-slate-200
                     active:scale-[0.97] transition-all">
              {{ t('leaderboard.tramoN', { n: n }) }}
            </button>
          }
        </div>
      </ng-container>
    }

    <!-- Scope selector (General + one jornada per option) and the share button.
         The jornada dropdown only renders when the competition has matchdays, so
         the World Cup / a league without fixtures shows just the share button.
         A native ion-select (popover interface) gives the vertical list; the
         visible trigger is our own premium pill so it matches the app chrome. -->
    <ng-container *transloco="let t">
      <div class="px-3 pt-3 flex items-center gap-2">
        @if (matchdays.length > 0) {
          <!-- Premium pill is the visible trigger; the real ion-select overlays
               it invisibly so its tap opens a native, vertically-listed popover
               anchored right at the pill. Selecting routes through selectMatchday. -->
          <div class="relative flex-1 min-w-0 jornada-select">
            <div
              class="sb-press inline-flex w-full items-center justify-between gap-2
                     pl-3.5 pr-3 py-2 rounded-xl bg-white ring-1 ring-slate-200
                     text-sm font-bold text-sabios-primary"
              style="box-shadow: var(--sb-elev-2);">
              <span class="truncate">{{ scopeLabel() }}</span>
              <ion-icon name="chevron-down" class="text-sabios-muted shrink-0 text-base"></ion-icon>
            </div>
            <ion-select
              class="absolute inset-0 w-full h-full opacity-0"
              [attr.aria-label]="t('leaderboard.jornadaSelector')"
              interface="popover"
              [interfaceOptions]="{ cssClass: 'sb-jornada-popover' }"
              [value]="selectedMatchday"
              (ionChange)="onJornadaChange($event)">
              <ion-select-option [value]="null">{{ t('leaderboard.general') }}</ion-select-option>
              @for (md of visibleMatchdays(); track md) {
                <ion-select-option [value]="md">{{ t('leaderboard.jornadaN', { n: md }) }}</ion-select-option>
              }
            </ion-select>
          </div>
        } @else {
          <div class="flex-1"></div>
        }
        <button
          type="button"
          (click)="shareLeaderboard()"
          [disabled]="entries.length === 0 || isSharing"
          [attr.aria-label]="t('leaderboard.share')"
          class="sb-press shrink-0 inline-flex items-center gap-1.5 pl-2.5 pr-3 py-2 rounded-xl
                 text-sabios-primary text-xs font-extrabold tracking-wide
                 hover:brightness-105 transition-[filter] duration-[var(--sb-dur-fast)]
                 disabled:opacity-50 disabled:pointer-events-none"
          style="background: var(--sb-grad-gold); box-shadow: var(--sb-elev-2);">
          <ion-icon [name]="isSharing ? 'hourglass-outline' : 'share-social-outline'" class="text-sm"></ion-icon>
          {{ t('leaderboard.share') }}
        </button>
      </div>
    </ng-container>

    @if (loading && entries.length === 0) {
      <!-- Skeleton del podio mientras llega el primer fetch (antes el empty
           state parpadeaba durante la carga). -->
      <div class="px-3 pt-6" aria-hidden="true">
        <div class="flex items-end justify-center gap-3">
          <div class="flex flex-col items-center w-1/3 gap-2">
            <div class="sb-skeleton w-16 h-16 rounded-full"></div>
            <div class="sb-skeleton h-3 w-16"></div>
            <div class="sb-skeleton w-full h-16 rounded-t-2xl"></div>
          </div>
          <div class="flex flex-col items-center w-1/3 gap-2 -mb-2">
            <div class="sb-skeleton w-20 h-20 rounded-full"></div>
            <div class="sb-skeleton h-3 w-20"></div>
            <div class="sb-skeleton w-full h-24 rounded-t-2xl"></div>
          </div>
          <div class="flex flex-col items-center w-1/3 gap-2">
            <div class="sb-skeleton w-14 h-14 rounded-full"></div>
            <div class="sb-skeleton h-3 w-14"></div>
            <div class="sb-skeleton w-full h-12 rounded-t-2xl"></div>
          </div>
        </div>
      </div>
    } @else if (entries.length === 0) {
      <app-empty-state
        icon="trophy-outline"
        title="Sin clasificación todavía"
        subtitle="La tabla aparecerá cuando se calculen los primeros puntos.">
      </app-empty-state>
    } @else {
      <!-- Podium top 3 -->
      @if (podium().length > 0) {
        <div class="px-3 pt-4">
          <div class="flex items-end justify-center gap-3">
            <!-- 2nd: silver -->
            @if (podium()[1]; as second) {
              <div class="flex flex-col items-center w-1/3">
                <div class="relative">
                  <app-avatar
                    [displayName]="second.displayName"
                    [userId]="second.userId"
                    [avatarUrl]="second.avatarUrl"
                    [size]="64">
                  </app-avatar>
                  <span class="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-sabios-silver
                               text-sabios-primary text-xs font-extrabold flex items-center justify-center
                               ring-2 ring-white shadow-sabios-card">2</span>
                </div>
                <div class="mt-2 text-center">
                  <div class="text-sm font-semibold text-sabios-primary truncate max-w-[8rem]">
                    {{ second.displayName }}
                  </div>
                  <div class="text-xs font-bold text-sabios-muted">{{ second.points }} pts</div>
                </div>
                <div class="mt-2 w-full h-16 rounded-t-2xl sb-pedestal flex items-center justify-center">
                  <span class="font-display text-2xl font-black text-white/40">2</span>
                </div>
              </div>
            }

            <!-- 1st: gold -->
            @if (podium()[0]; as first) {
              <div class="flex flex-col items-center w-1/3 -mb-2">
                <div class="text-2xl mb-1">👑</div>
                <div class="relative">
                  <div class="absolute inset-0 rounded-full bg-sabios-accent/40 blur-xl"></div>
                  <app-avatar
                    [displayName]="first.displayName"
                    [userId]="first.userId"
                    [avatarUrl]="first.avatarUrl"
                    [size]="84">
                  </app-avatar>
                  <span class="absolute -top-1 -right-1 w-7 h-7 rounded-full bg-sabios-gold
                               text-sabios-primary text-sm font-extrabold flex items-center justify-center
                               ring-2 ring-white shadow-sabios-glow">1</span>
                </div>
                <div class="mt-2 text-center">
                  <div class="text-base font-extrabold text-sabios-primary truncate max-w-[9rem]">
                    {{ first.displayName }}
                  </div>
                  <div class="text-sm font-extrabold text-sabios-primary">
                    {{ first.points }} <span class="text-sabios-muted font-medium">pts</span>
                  </div>
                </div>
                <div class="mt-2 w-full h-24 rounded-t-2xl sb-pedestal sb-pedestal--gold flex flex-col items-center justify-center gap-1">
                  <ion-icon name="trophy" class="text-3xl text-sabios-accent"></ion-icon>
                  <span class="font-display text-xl font-black text-white/40 leading-none">1</span>
                </div>
              </div>
            }

            <!-- 3rd: bronze -->
            @if (podium()[2]; as third) {
              <div class="flex flex-col items-center w-1/3">
                <div class="relative">
                  <app-avatar
                    [displayName]="third.displayName"
                    [userId]="third.userId"
                    [avatarUrl]="third.avatarUrl"
                    [size]="56">
                  </app-avatar>
                  <span class="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-sabios-bronze
                               text-white text-xs font-extrabold flex items-center justify-center
                               ring-2 ring-white shadow-sabios-card">3</span>
                </div>
                <div class="mt-2 text-center">
                  <div class="text-sm font-semibold text-sabios-primary truncate max-w-[8rem]">
                    {{ third.displayName }}
                  </div>
                  <div class="text-xs font-bold text-sabios-muted">{{ third.points }} pts</div>
                </div>
                <div class="mt-2 w-full h-12 rounded-t-2xl sb-pedestal flex items-center justify-center">
                  <span class="font-display text-xl font-black text-white/40">3</span>
                </div>
              </div>
            }
          </div>

          <!-- Subtle hint: top-3 of each matchday earn SabiCoins. Tooltip carries
               the full explanation (streak bonus etc.) without bloating the table. -->
          <ng-container *transloco="let t">
            <div class="mt-3 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-sabios-muted"
                 [title]="t('leaderboard.matchdayCoinsTooltip')">
              <img src="assets/icons/sabicoin.svg" alt="" width="13" height="13"
                   style="width:13px;height:13px;" />
              <span>{{ t('leaderboard.matchdayCoins') }}</span>
            </div>
          </ng-container>
        </div>
      }

      <!-- Rest of the table. Lists shorter than the virtualization threshold
           render inline; larger lists use CDK virtual scrolling so the DOM
           stays bounded at ~12 rendered rows regardless of league size. -->
      @if (rest().length > 0) {
        <div class="mt-6 mx-2 rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-hidden">
          <h3 class="px-4 pt-4 pb-2 text-[11px] uppercase tracking-[0.18em]
                     font-semibold text-sabios-muted">
            Resto de la liga
          </h3>
          @if (rest().length > VIRTUAL_THRESHOLD) {
            <cdk-virtual-scroll-viewport [itemSize]="ROW_HEIGHT_PX" class="h-[480px]">
              <div *cdkVirtualFor="let e of rest(); trackBy: trackByUserId"
                   class="flex items-center gap-3 px-4 py-3 border-t border-slate-100"
                   [class.sb-row-me]="isMe(e.userId)"
                   [style.height.px]="ROW_HEIGHT_PX">
                <span class="w-7 text-center text-sm font-extrabold"
                      [class.text-sabios-muted]="!isMe(e.userId)"
                      [class.text-sabios-gold-dk]="isMe(e.userId)">
                  #{{ e.position }}
                </span>
                <app-avatar
                  [displayName]="e.displayName"
                  [userId]="e.userId"
                  [avatarUrl]="e.avatarUrl"
                  [size]="36">
                </app-avatar>
                <div class="flex-1 min-w-0">
                  <div class="text-sm font-semibold text-sabios-primary truncate">{{ e.displayName }}</div>
                  @if (e.lastDelta) {
                    <div class="text-[11px] font-semibold"
                         [class.text-sabios-success]="e.lastDelta > 0"
                         [class.text-sabios-danger]="e.lastDelta < 0">
                      {{ e.lastDelta > 0 ? '+' : '' }}{{ e.lastDelta }} última jornada
                    </div>
                  }
                </div>
                <span class="font-display font-extrabold text-sabios-primary">{{ e.points }}
                  <span class="text-sabios-muted font-medium text-xs">pts</span>
                </span>
              </div>
            </cdk-virtual-scroll-viewport>
          } @else {
            @for (e of rest(); track e.userId) {
              <div class="flex items-center gap-3 px-4 py-3 border-t border-slate-100"
                   [class.sb-row-me]="isMe(e.userId)">
                <span class="w-7 text-center text-sm font-extrabold"
                      [class.text-sabios-muted]="!isMe(e.userId)"
                      [class.text-sabios-gold-dk]="isMe(e.userId)">
                  #{{ e.position }}
                </span>
                <app-avatar
                  [displayName]="e.displayName"
                  [userId]="e.userId"
                  [avatarUrl]="e.avatarUrl"
                  [size]="36">
                </app-avatar>
                <div class="flex-1 min-w-0">
                  <div class="text-sm font-semibold text-sabios-primary truncate">{{ e.displayName }}</div>
                  @if (e.lastDelta) {
                    <div class="text-[11px] font-semibold"
                         [class.text-sabios-success]="e.lastDelta > 0"
                         [class.text-sabios-danger]="e.lastDelta < 0">
                      {{ e.lastDelta > 0 ? '+' : '' }}{{ e.lastDelta }} última jornada
                    </div>
                  }
                </div>
                <span class="font-display font-extrabold text-sabios-primary">{{ e.points }}
                  <span class="text-sabios-muted font-medium text-xs">pts</span>
                </span>
              </div>
            }
          }
        </div>
      }

      <!-- Evolution chart button (season-wide; hidden in a tramo / jornada view) -->
      @if (selectedTramo === 0 && selectedMatchday === null) {
      <div class="mt-4 px-4 pb-4">
        <button type="button" (click)="openHistory()"
          class="w-full flex items-center justify-center gap-2 py-3 rounded-xl
                 bg-sabios-primary/5 ring-1 ring-sabios-primary/10
                 text-sm font-bold text-sabios-primary
                 hover:bg-sabios-primary/10 active:scale-[0.98] transition-all">
          <ion-icon name="trending-up"></ion-icon>
          Ver evolución
        </button>
      </div>
      }
    }
  `,
  styles: [`
    /* Peana de podio premium: losa navy glass limpia (sin cantos de color —
       preferencia de diseño). Sustituye los bloques macizos de color. */
    .sb-pedestal {
      position: relative;
      background: linear-gradient(180deg, rgba(11, 29, 58, 0.10), rgba(11, 29, 58, 0.04));
      box-shadow: inset 0 0 0 1px rgba(11, 29, 58, 0.08);
      overflow: hidden;
    }
    .sb-pedestal--gold {
      background: linear-gradient(180deg, rgba(244, 201, 93, 0.18), rgba(11, 29, 58, 0.06));
      box-shadow: inset 0 0 0 1px rgba(214, 165, 46, 0.35), var(--sb-glow-gold);
    }
    /* Fila del propio usuario: siempre localizable de un vistazo. */
    .sb-row-me {
      background: rgba(244, 201, 93, 0.10);
    }
    :host-context(.dark) .sb-row-me {
      background: rgba(244, 201, 93, 0.08);
    }
    :host-context(.dark) .sb-pedestal {
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.08), rgba(255, 255, 255, 0.02));
      box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08);
    }
    :host-context(.dark) .sb-pedestal--gold {
      background: linear-gradient(180deg, rgba(244, 201, 93, 0.16), rgba(255, 255, 255, 0.02));
      box-shadow: inset 0 0 0 1px rgba(244, 201, 93, 0.30), var(--sb-glow-gold);
    }
    /* Dark-mode skin for the jornada trigger pill. Tailwind dark: variants do
       not work inside Angular components, so the dark theme is applied here. */
    :host-context(.dark) .jornada-select > div {
      background: rgba(255, 255, 255, 0.05);
      box-shadow: none;
      --tw-ring-color: rgba(255, 255, 255, 0.10);
      color: #fff;
    }
    /* Let the invisible ion-select fill the pill so its tap target + popover
       anchor match the visible trigger exactly. */
    .jornada-select ion-select {
      --padding-start: 0;
      --padding-end: 0;
    }
    /* Hide the horizontal scrollbar on the tramo chip row. The global Tailwind
       build does not ship a no-scrollbar utility, and Angular's emulated
       encapsulation means the copy in match.page.ts does not reach here, so the
       rule is declared locally. Keeps the chips scrollable on narrow screens
       (genuine overflow) without ever painting a visible bar/gutter. */
    .no-scrollbar { scrollbar-width: none; -ms-overflow-style: none; }
    .no-scrollbar::-webkit-scrollbar { display: none; }
  `],
})
export class LeaderboardSegmentComponent extends BaseComponent implements OnInit, OnChanges {
  @Input() public leagueId: string | null = null;
  public entries: LeaderboardEntry[] = [];
  /** True hasta que el primer fetch resuelve — gobierna el skeleton del podio. */
  public loading = true;

  private readonly leaderboardApi = inject(LeaderboardApi);
  private readonly authStore = inject(AuthStore);
  private readonly leagueApi = inject(LeagueApi);
  private readonly router = inject(Router);
  private readonly transloco = inject(TranslocoService);
  private readonly toast = inject(Toast);
  private readonly shareService = inject(PredictionShareService);

  /** Pixel height of one virtualized row — keep in sync with the row template. */
  protected readonly ROW_HEIGHT_PX = 64;

  /** Once the rest-of-league list exceeds this size, switch to virtual scroll. */
  protected readonly VIRTUAL_THRESHOLD = 50;

  /** The league (for tramo count). Drives whether the tramo selector shows. */
  protected league: League | null = null;

  /** 0 = Total (full season). 1..n = the selected tramo. */
  protected selectedTramo = 0;

  /** Jornadas available for the league's competition, in season order. */
  protected matchdays: string[] = [];

  /** null = General (season/tramo). Otherwise the selected jornada key. */
  protected selectedMatchday: string | null = null;

  /** Guards the share button while a card is being rendered + handed off. */
  protected isSharing = false;

  /** Cached season rows so switching back to "Total" is instant (no refetch). */
  private seasonEntries: LeaderboardEntry[] = [];

  public ngOnInit(): void {
    if (this.leagueId) {
      this.wireLeague(this.leagueId);
    }
  }

  public ngOnChanges(): void {
    if (this.leagueId) {
      this.selectedTramo = 0;
      this.selectedMatchday = null;
      this.wireLeague(this.leagueId);
    }
  }

  private wireLeague(leagueId: string): void {
    this.subscribe(this.leagueApi.byId$(leagueId), (l) => {
      this.league = l;
      // A tramo that no longer exists (e.g. splits lowered) falls back to Total.
      if (this.selectedTramo > splitsOf(l)) {
        this.selectTramo(0);
      }
    });
    this.subscribe(this.leaderboardApi.byLeague$(leagueId), (rows) => {
      this.seasonEntries = rows;
      // Only the General + Total view tracks the cached season rows; a tramo or
      // jornada view owns `entries` itself.
      if (this.selectedTramo === 0 && this.selectedMatchday === null) {
        this.entries = rows;
      }
    });
    defer(async () => {
      try {
        await this.leaderboardApi.fetchForLeague(leagueId);
      } catch {
        // store-sub hydrates when data lands
      } finally {
        this.loading = false;
        this.cdr.markForCheck();
      }
    });
    defer(async () => {
      try {
        this.matchdays = await this.leaderboardApi.fetchMatchdays(leagueId);
        this.cdr.markForCheck();
      } catch {
        this.matchdays = [];
      }
    });
  }

  /** Fila del usuario actual (resaltada en la tabla). */
  protected isMe(userId: string): boolean {
    return !!userId && this.authStore.syncMe()?.id === userId;
  }

  /** True for club leagues split into more than one tramo. */
  protected showTramoSelector(): boolean {
    return hasTramos(this.league);
  }

  /** 1..n tramo indexes for the chip row. */
  protected tramoIndexes(): number[] {
    const n = splitsOf(this.league);
    return Array.from({ length: n }, (_, i) => i + 1);
  }

  /**
   * The jornadas offered in the selector for the current scope. In "Total"
   * (selectedTramo === 0) every matchday is listed; with a tramo selected only
   * that tramo's contiguous slice is listed. Mirrors the backend
   * {@code TramoWindowing} partition exactly: matchdays are ordered by their
   * trailing numeric suffix ("MD2" before "MD10"), then split into `splits`
   * contiguous blocks with the remainder going to the FIRST tramos.
   */
  protected visibleMatchdays(): string[] {
    const ordered = this.orderedMatchdays();
    if (this.selectedTramo === 0) return ordered;
    return this.matchdaysForTramo(ordered, splitsOf(this.league), this.selectedTramo);
  }

  /** Matchdays ordered numerically by trailing digit run ("MD2" before "MD10"),
   *  with a natural string tie-break — identical to TramoWindowing.ordered(). */
  private orderedMatchdays(): string[] {
    return [...this.matchdays].sort((a, b) => {
      const na = this.numericOrder(a);
      const nb = this.numericOrder(b);
      if (na !== nb) return na - nb;
      return a < b ? -1 : a > b ? 1 : 0;
    });
  }

  /** Trailing run of digits as a number ("MD10" → 10); 0 when there are none. */
  private numericOrder(matchday: string): number {
    const m = /(\d+)$/.exec(matchday ?? '');
    return m ? Number(m[1]) : 0;
  }

  /** The contiguous slice of the (already ordered) matchdays that belongs to the
   *  1-based `tramoIndex`. Replicates TramoWindowing.matchdaysForTramo: base =
   *  floor(n/k), the first (n mod k) tramos get one extra. Empty when out of
   *  range or there are no matchdays. */
  private matchdaysForTramo(ordered: string[], splits: number, tramoIndex: number): string[] {
    const n = ordered.length;
    if (n === 0) return [];
    const count = Math.max(1, Math.min(splits, n));
    if (tramoIndex < 1 || tramoIndex > count) return [];
    const base = Math.floor(n / count);
    const remainder = n % count;
    let start = 0;
    for (let i = 0; i < count; i++) {
      const size = base + (i < remainder ? 1 : 0);
      if (i + 1 === tramoIndex) return ordered.slice(start, start + size);
      start += size;
    }
    return [];
  }

  /** Switch the displayed leaderboard between Total (0) and a tramo (1..n).
   *  Tramo and jornada are mutually exclusive scopes, so picking a tramo drops
   *  any active jornada selection back to "General". */
  protected selectTramo(tramo: number): void {
    this.selectedTramo = tramo;
    this.selectedMatchday = null;
    if (tramo === 0) {
      this.entries = this.seasonEntries;
      return;
    }
    if (!this.leagueId) return;
    const leagueId = this.leagueId;
    defer(async () => {
      try {
        const rows = await this.leaderboardApi.fetchTramo(leagueId, tramo);
        // Guard against a stale response after the user switched chips again.
        if (this.selectedTramo === tramo && this.selectedMatchday === null) {
          this.entries = rows;
          this.cdr.markForCheck();
        }
      } catch {
        if (this.selectedTramo === tramo && this.selectedMatchday === null) {
          this.entries = [];
          this.cdr.markForCheck();
        }
      }
    });
  }

  /** Bridges the native ion-select change event to {@link selectMatchday}. The
   *  option values are the matchday key, or null for "General". */
  protected onJornadaChange(event: CustomEvent): void {
    const value = (event.detail as { value: string | null }).value ?? null;
    // No-op when the selection didn't actually change (ion-select can re-emit).
    if (value === this.selectedMatchday) return;
    this.selectMatchday(value);
  }

  /** Switch between General (null) and a single jornada. General restores the
   *  season/tramo view; a jornada fetches that matchday's standings. Picking a
   *  jornada resets the tramo scope to Total so the two never combine. */
  protected selectMatchday(matchday: string | null): void {
    this.selectedMatchday = matchday;
    if (matchday === null) {
      // Back to General: re-show whatever the tramo scope dictates.
      this.selectTramo(this.selectedTramo);
      return;
    }
    this.selectedTramo = 0;
    if (!this.leagueId) return;
    const leagueId = this.leagueId;
    defer(async () => {
      try {
        const rows = await this.leaderboardApi.fetchMatchday(leagueId, matchday);
        // Guard against a stale response after the user switched chips again.
        if (this.selectedMatchday === matchday) {
          this.entries = rows;
          this.cdr.markForCheck();
        }
      } catch {
        if (this.selectedMatchday === matchday) {
          this.entries = [];
          this.cdr.markForCheck();
        }
      }
    });
  }

  /** Human label of the current scope, shown on the trigger pill + shared card. */
  protected scopeLabel(): string {
    if (this.selectedMatchday !== null) {
      return this.transloco.translate('leaderboard.jornadaN', { n: this.selectedMatchday });
    }
    if (this.selectedTramo > 0) {
      return this.transloco.translate('leaderboard.tramoN', { n: this.selectedTramo });
    }
    return this.transloco.translate('leaderboard.general');
  }

  /**
   * Renders the current standings into a branded image and opens the share
   * sheet. On-demand only (never on render). Reuses the same canvas pipeline as
   * the World Cup prediction share-card, so the visual identity + the
   * hashtag-before-URL caption are identical. The full table is shared, capped
   * inside the service so a huge league still produces a sane image.
   */
  protected async shareLeaderboard(): Promise<void> {
    if (this.entries.length === 0 || this.isSharing) return;
    this.isSharing = true;
    this.cdr.markForCheck();
    try {
      await this.shareService.shareLeaderboardSummary({
        leagueName: this.league?.name ?? 'Sabios',
        scopeLabel: this.scopeLabel(),
        rows: this.entries.map((e) => ({
          position: e.position,
          displayName: e.displayName,
          points: e.points,
        })),
      });
    } catch (err) {
      if (err instanceof ShareFallbackError) {
        await this.toast.show(this.transloco.translate('share.fallbackToast'), 'info');
      } else {
        await this.toast.show(this.transloco.translate('common.error'), 'error');
      }
    } finally {
      this.isSharing = false;
      this.cdr.markForCheck();
    }
  }

  protected podium(): LeaderboardEntry[] {
    return this.entries.slice(0, 3);
  }

  protected rest(): LeaderboardEntry[] {
    return this.entries.slice(3);
  }

  protected trackByUserId(_: number, entry: LeaderboardEntry): string {
    return entry.userId;
  }

  protected openHistory(): void {
    if (this.leagueId) {
      this.router.navigate(['/leagues', this.leagueId, 'leaderboard', 'history']);
    }
  }
}
