import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';
import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { TranslocoModule } from '@ngneat/transloco';
import { AnimateInDirective } from '@app/ui/shared/directives/animate-in.directive';
import { AchievementApi } from '@domain/service/api/achievement.api';
import { countUp } from '@domain/function/animation.helper';
import { Achievement, AchievementTier } from '@domain/model/achievement.model';
import { UserStats, UserLeagueStats } from '@domain/model/stats.model';

@Component({
  selector: 'app-achievements-page',
  standalone: true,
  imports: [CommonModule, IonicModule, SabiosHeaderComponent, TranslocoModule, AnimateInDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
    <app-sabios-header
      [title]="t('me.achievements.title')"
      backHref="/home/me"
      [transparent]="true">
    </app-sabios-header>

    <ion-content [fullscreen]="true" class="ion-padding" style="--padding-top: 0;">
      <div style="height: calc(60px + env(safe-area-inset-top, 0px));"></div>
      <!-- Loading skeleton -->
      @if (isLoading) {
        <div aria-hidden="true">
          <div class="rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 p-5 mb-5">
            <div class="sb-skeleton h-3 w-32 mb-4"></div>
            <div class="grid grid-cols-2 gap-4">
              @for (s of [0, 1, 2, 3]; track s) {
                <div class="flex flex-col items-center gap-2">
                  <div class="sb-skeleton h-7 w-14"></div>
                  <div class="sb-skeleton h-3 w-20"></div>
                </div>
              }
            </div>
          </div>
          <div class="grid grid-cols-3 gap-3">
            @for (s of [0, 1, 2, 3, 4, 5]; track s) {
              <div class="sb-skeleton h-28 rounded-2xl"></div>
            }
          </div>
        </div>
      }

      @if (!isLoading) {
        <!-- Estadísticas globales -->
        @if (globalStats) {
          <div class="rounded-2xl bg-white dark:bg-white/10 shadow-sabios-card ring-1 ring-black/5 dark:ring-white/10 p-5 mb-5">
            <h2 class="text-[11px] uppercase tracking-[0.15em] font-bold text-sabios-muted mb-4">
              {{ t('me.achievements.globalStats') }}
            </h2>
            <div class="grid grid-cols-2 gap-4">
              <div class="text-center">
                <div class="sb-display text-2xl font-extrabold text-sabios-primary dark:text-white">{{ shown.totalPredictions }}</div>
                <div class="text-xs text-sabios-muted">{{ t('me.achievements.predictions') }}</div>
              </div>
              <div class="text-center">
                <div class="sb-display text-2xl font-extrabold text-sabios-primary dark:text-white">{{ shown.hitRate }}%</div>
                <div class="text-xs text-sabios-muted">{{ t('me.achievements.correct') }}</div>
              </div>
              <div class="text-center">
                <div class="sb-display text-2xl font-extrabold text-sabios-primary dark:text-white">{{ shown.totalPoints }}</div>
                <div class="text-xs text-sabios-muted">{{ t('me.achievements.totalPoints') }}</div>
              </div>
              <div class="text-center">
                <div class="sb-display text-2xl font-extrabold text-sabios-primary dark:text-white">
                  {{ globalStats.bestPosition ? '#' + globalStats.bestPosition : '-' }}
                </div>
                <div class="text-xs text-sabios-muted">{{ t('me.achievements.bestPosition') }}</div>
              </div>
              <div class="text-center">
                <div class="sb-display text-2xl font-extrabold text-sabios-accent">{{ globalStats.currentStreak }}</div>
                <div class="text-xs text-sabios-muted">{{ t('me.achievements.currentStreak') }}</div>
              </div>
              <div class="text-center">
                <div class="sb-display text-2xl font-extrabold text-sabios-accent">{{ globalStats.longestStreak }}</div>
                <div class="text-xs text-sabios-muted">{{ t('me.achievements.bestStreak') }}</div>
              </div>
            </div>
          </div>
        }

        <!-- Mis logros -->
        <div class="mb-5">
          <div class="flex items-center justify-between mb-2 px-1">
            <h2 class="sb-overline">
              {{ t('me.achievements.myAchievements') }}
            </h2>
            <span class="sb-display text-xs font-extrabold text-sabios-primary dark:text-white">
              {{ unlockedCount }}/{{ achievements.length }}
            </span>
          </div>
          <!-- Barra de progreso hacia la vitrina completa -->
          <div class="h-1.5 rounded-full bg-slate-200/70 dark:bg-white/10 overflow-hidden mb-4 mx-1">
            <div class="h-full rounded-full transition-[width] duration-500"
                 style="background: var(--sb-grad-gold);"
                 [style.width.%]="achievements.length ? (unlockedCount / achievements.length) * 100 : 0"></div>
          </div>
          <div class="grid grid-cols-3 gap-3">
            @for (ach of achievements; track ach.key; let i = $index) {
              <div
                appAnimateIn variant="pop" [animateInIndex]="i"
                class="rounded-2xl p-3 flex flex-col items-center text-center gap-1.5 transition-all"
                [class]="ach.unlockedAt ? tierCardClass(ach.tier) : 'bg-slate-100 dark:bg-white/5 opacity-50 ring-1 ring-slate-200 dark:ring-white/10'">
                <div
                  class="w-10 h-10 rounded-full flex items-center justify-center"
                  [class]="ach.unlockedAt ? tierIconBg(ach.tier) : 'bg-slate-200 dark:bg-white/10'">
                  @if (ach.unlockedAt) {
                    <ion-icon [name]="ach.icon" class="text-lg" [class]="tierIconColor(ach.tier)"></ion-icon>
                  } @else {
                    <ion-icon name="lock-closed" class="text-lg text-slate-400"></ion-icon>
                  }
                </div>
                <div class="font-bold text-xs leading-tight"
                     [class]="ach.unlockedAt ? 'text-sabios-primary dark:text-white' : 'text-slate-400'">
                  {{ ach.name }}
                </div>
                <div class="text-[10px] leading-tight"
                     [class]="ach.unlockedAt ? 'text-sabios-muted' : 'text-slate-300 dark:text-slate-500'">
                  {{ ach.description }}
                </div>
              </div>
            }
          </div>
        </div>

        <!-- Por liga -->
        @if (leagueStats.length > 0) {
          <div class="rounded-2xl bg-white dark:bg-white/10 shadow-sabios-card ring-1 ring-black/5 dark:ring-white/10 overflow-hidden">
            <div class="px-4 py-3 border-b border-slate-100 dark:border-white/10">
              <h2 class="text-[11px] uppercase tracking-[0.15em] font-bold text-sabios-muted">
                {{ t('me.achievements.byLeague') }}
              </h2>
            </div>
            @for (ls of leagueStats; track ls.leagueId) {
              <div class="px-4 py-3 border-b border-slate-50 dark:border-white/5 last:border-b-0">
                <div class="font-bold text-sabios-primary dark:text-white text-sm mb-2">{{ ls.leagueName }}</div>
                <div class="grid grid-cols-4 gap-2 text-center">
                  <div>
                    <div class="text-lg font-extrabold text-sabios-primary dark:text-white">{{ ls.points }}</div>
                    <div class="text-[10px] text-sabios-muted">{{ t('me.achievements.points') }}</div>
                  </div>
                  <div>
                    <div class="text-lg font-extrabold text-sabios-primary dark:text-white">
                      {{ ls.position > 0 ? '#' + ls.position : '-' }}
                    </div>
                    <div class="text-[10px] text-sabios-muted">{{ t('me.achievements.position') }}</div>
                  </div>
                  <div>
                    <div class="text-lg font-extrabold text-sabios-primary dark:text-white">{{ ls.predictions }}</div>
                    <div class="text-[10px] text-sabios-muted">{{ t('me.achievements.predictions') }}</div>
                  </div>
                  <div>
                    <div class="text-lg font-extrabold text-sabios-primary dark:text-white">{{ ls.hitRate }}%</div>
                    <div class="text-[10px] text-sabios-muted">{{ t('me.achievements.correct') }}</div>
                  </div>
                </div>
              </div>
            }
          </div>
        }
      }
    </ion-content>
    </ng-container>
  `,
  styles: [`
    ion-content { --background: var(--sabios-bg); }
  `],
})
export class AchievementsPage extends BasePage implements OnInit {
  private readonly achievementApi = inject(AchievementApi);

  public achievements: Achievement[] = [];
  public globalStats: UserStats | null = null;
  public leagueStats: UserLeagueStats[] = [];
  public isLoading = true;
  public unlockedCount = 0;
  /** Valores animados (count-up one-shot al cargar; reduced-motion salta al final). */
  public shown = { totalPredictions: 0, hitRate: 0, totalPoints: 0 };
  private countedUp = false;

  public ngOnInit(): void {
    this.subscribe(this.achievementApi.achievements$(), (a) => {
      this.achievements = a;
      this.unlockedCount = a.filter((x) => x.unlockedAt !== null).length;
    });
    this.subscribe(this.achievementApi.globalStats$(), (s) => {
      this.globalStats = s;
      this.runCountUp(s);
    });
    this.subscribe(this.achievementApi.leagueStats$(), (ls) => {
      this.leagueStats = ls;
    });
    this.subscribe(this.achievementApi.loading$(), (l) => {
      this.isLoading = l;
    });

    void this.loadData();
  }

  /** Count-up one-shot de las cifras grandes (celebración contenida). */
  private runCountUp(s: UserStats | null): void {
    if (!s || this.countedUp) return;
    this.countedUp = true;
    countUp(0, s.totalPredictions, 700, (v) => {
      this.shown.totalPredictions = Math.round(v);
      this.cdr.markForCheck();
    });
    countUp(0, s.hitRate, 700, (v) => {
      this.shown.hitRate = Math.round(v);
      this.cdr.markForCheck();
    });
    countUp(0, s.totalPoints, 900, (v) => {
      this.shown.totalPoints = Math.round(v);
      this.cdr.markForCheck();
    });
  }

  private async loadData(): Promise<void> {
    await Promise.all([
      this.achievementApi.fetchAchievements(),
      this.achievementApi.fetchStats(),
    ]);
  }

  public tierCardClass(tier: AchievementTier): string {
    switch (tier) {
      case 'bronze': return 'bg-white dark:bg-white/10 ring-2 ring-sabios-bronze/40 shadow-sm';
      case 'silver': return 'bg-white dark:bg-white/10 ring-2 ring-sabios-silver/60 shadow-sm';
      case 'gold':   return 'bg-white dark:bg-white/10 ring-2 ring-sabios-accent/60 shadow-md';
    }
  }

  public tierIconBg(tier: AchievementTier): string {
    switch (tier) {
      case 'bronze': return 'bg-sabios-bronze/15';
      case 'silver': return 'bg-sabios-silver/25 dark:bg-sabios-silver/15';
      case 'gold':   return 'bg-sabios-accent/20';
    }
  }

  public tierIconColor(tier: AchievementTier): string {
    switch (tier) {
      case 'bronze': return 'text-sabios-bronze';
      case 'silver': return 'text-slate-500 dark:text-slate-300';
      case 'gold':   return 'text-sabios-gold-dk dark:text-sabios-accent';
    }
  }
}
