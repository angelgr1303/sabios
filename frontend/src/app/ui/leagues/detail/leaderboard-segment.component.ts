import { ChangeDetectionStrategy, Component, Input, OnChanges, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { ScrollingModule } from '@angular/cdk/scrolling';
import { TranslocoModule } from '@ngneat/transloco';

import { EmptyStateComponent } from '@app/ui/shared/components/empty-state.component';
import { AvatarComponent } from '@app/ui/shared/components/avatar.component';
import { BaseComponent } from '@app/ui/shared/base/base.component';
import { LeaderboardApi } from '@domain/service/api/leaderboard.api';
import { LeaderboardEntry } from '@domain/model/leaderboard.model';
import { Router } from '@domain/ionic/router';
import { defer } from '@domain/function/promise.helper';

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
    @if (entries.length === 0) {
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
                <div class="mt-2 w-full h-16 rounded-t-2xl
                            bg-gradient-to-b from-slate-300 to-slate-200
                            ring-1 ring-slate-300 shadow-sabios-card flex items-center justify-center">
                  <ion-icon name="medal" class="text-3xl text-slate-500"></ion-icon>
                </div>
              </div>
            }

            <!-- 1st: gold -->
            @if (podium()[0]; as first) {
              <div class="flex flex-col items-center w-1/3 -mb-2">
                <div class="text-2xl animate-float mb-1">👑</div>
                <div class="relative">
                  <div class="absolute inset-0 rounded-full bg-sabios-accent/40 blur-xl animate-glow"></div>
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
                <div class="mt-2 w-full h-24 rounded-t-2xl
                            bg-sabios-gold ring-1 ring-sabios-gold-dk
                            shadow-sabios-glow flex items-center justify-center">
                  <ion-icon name="trophy" class="text-4xl text-sabios-primary"></ion-icon>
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
                <div class="mt-2 w-full h-12 rounded-t-2xl
                            bg-gradient-to-b from-[#cd7f32] to-[#9a5a25]
                            ring-1 ring-[#cd7f32] shadow-sabios-card flex items-center justify-center">
                  <ion-icon name="medal" class="text-2xl text-white"></ion-icon>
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
                   [style.height.px]="ROW_HEIGHT_PX">
                <span class="w-7 text-center text-sm font-extrabold text-sabios-muted">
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
              <div class="flex items-center gap-3 px-4 py-3 border-t border-slate-100">
                <span class="w-7 text-center text-sm font-extrabold text-sabios-muted">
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

      <!-- Evolution chart button -->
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
  `,
})
export class LeaderboardSegmentComponent extends BaseComponent implements OnInit, OnChanges {
  @Input() public leagueId: string | null = null;
  public entries: LeaderboardEntry[] = [];

  private readonly leaderboardApi = inject(LeaderboardApi);
  private readonly router = inject(Router);

  /** Pixel height of one virtualized row — keep in sync with the row template. */
  protected readonly ROW_HEIGHT_PX = 64;

  /** Once the rest-of-league list exceeds this size, switch to virtual scroll. */
  protected readonly VIRTUAL_THRESHOLD = 50;

  public ngOnInit(): void {
    if (this.leagueId) {
      this.wireLeague(this.leagueId);
    }
  }

  public ngOnChanges(): void {
    if (this.leagueId) {
      this.wireLeague(this.leagueId);
    }
  }

  private wireLeague(leagueId: string): void {
    this.subscribe(this.leaderboardApi.byLeague$(leagueId), (rows) => {
      this.entries = rows;
    });
    defer(async () => {
      try {
        await this.leaderboardApi.fetchForLeague(leagueId);
      } catch {
        // store-sub hydrates when data lands
      }
    });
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
