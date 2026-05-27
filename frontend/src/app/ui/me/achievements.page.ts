import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';
import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { TranslocoModule } from '@ngneat/transloco';
import { AchievementApi } from '@domain/service/api/achievement.api';
import { Achievement, AchievementTier } from '@domain/model/achievement.model';
import { UserStats, UserLeagueStats } from '@domain/model/stats.model';

@Component({
  selector: 'app-achievements-page',
  standalone: true,
  imports: [CommonModule, IonicModule, SabiosHeaderComponent, TranslocoModule],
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
      <!-- Loading -->
      @if (isLoading) {
        <div class="flex items-center justify-center py-12">
          <ion-spinner name="crescent" color="warning"></ion-spinner>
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
                <div class="text-2xl font-extrabold text-sabios-primary dark:text-white">{{ globalStats.totalPredictions }}</div>
                <div class="text-xs text-sabios-muted">{{ t('me.achievements.predictions') }}</div>
              </div>
              <div class="text-center">
                <div class="text-2xl font-extrabold text-sabios-primary dark:text-white">{{ globalStats.hitRate }}%</div>
                <div class="text-xs text-sabios-muted">{{ t('me.achievements.correct') }}</div>
              </div>
              <div class="text-center">
                <div class="text-2xl font-extrabold text-sabios-primary dark:text-white">{{ globalStats.totalPoints }}</div>
                <div class="text-xs text-sabios-muted">{{ t('me.achievements.totalPoints') }}</div>
              </div>
              <div class="text-center">
                <div class="text-2xl font-extrabold text-sabios-primary dark:text-white">
                  {{ globalStats.bestPosition ? '#' + globalStats.bestPosition : '-' }}
                </div>
                <div class="text-xs text-sabios-muted">{{ t('me.achievements.bestPosition') }}</div>
              </div>
              <div class="text-center">
                <div class="text-2xl font-extrabold text-sabios-accent">{{ globalStats.currentStreak }}</div>
                <div class="text-xs text-sabios-muted">{{ t('me.achievements.currentStreak') }}</div>
              </div>
              <div class="text-center">
                <div class="text-2xl font-extrabold text-sabios-accent">{{ globalStats.longestStreak }}</div>
                <div class="text-xs text-sabios-muted">{{ t('me.achievements.bestStreak') }}</div>
              </div>
            </div>
          </div>
        }

        <!-- Mis logros -->
        <div class="mb-5">
          <h2 class="text-[11px] uppercase tracking-[0.15em] font-bold text-sabios-muted mb-3 px-1">
            {{ t('me.achievements.myAchievements') }} ({{ unlockedCount }}/{{ achievements.length }})
          </h2>
          <div class="grid grid-cols-3 gap-3">
            @for (ach of achievements; track ach.key) {
              <div
                class="rounded-2xl p-3 flex flex-col items-center text-center gap-1.5 transition-all"
                [class]="ach.unlockedAt ? tierCardClass(ach.tier) : 'bg-slate-100 dark:bg-white/5 opacity-50 ring-1 ring-slate-200 dark:ring-white/10'">
                <div
                  class="w-10 h-10 rounded-full flex items-center justify-center"
                  [class]="ach.unlockedAt ? tierIconBg(ach.tier) : 'bg-slate-200'">
                  @if (ach.unlockedAt) {
                    <ion-icon [name]="ach.icon" class="text-lg" [class]="tierIconColor(ach.tier)"></ion-icon>
                  } @else {
                    <ion-icon name="lock-closed" class="text-lg text-slate-400"></ion-icon>
                  }
                </div>
                <div class="font-bold text-xs leading-tight text-gray-800"
                     [class.text-gray-800]="ach.unlockedAt"
                     [class.text-slate-400]="!ach.unlockedAt">
                  {{ ach.name }}
                </div>
                <div class="text-[10px] leading-tight"
                     [class.text-gray-600]="ach.unlockedAt"
                     [class.text-slate-300]="!ach.unlockedAt">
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

  public ngOnInit(): void {
    this.subscribe(this.achievementApi.achievements$(), (a) => {
      this.achievements = a;
      this.unlockedCount = a.filter((x) => x.unlockedAt !== null).length;
    });
    this.subscribe(this.achievementApi.globalStats$(), (s) => {
      this.globalStats = s;
    });
    this.subscribe(this.achievementApi.leagueStats$(), (ls) => {
      this.leagueStats = ls;
    });
    this.subscribe(this.achievementApi.loading$(), (l) => {
      this.isLoading = l;
    });

    void this.loadData();
  }

  private async loadData(): Promise<void> {
    await Promise.all([
      this.achievementApi.fetchAchievements(),
      this.achievementApi.fetchStats(),
    ]);
  }

  public tierCardClass(tier: AchievementTier): string {
    switch (tier) {
      case 'bronze': return 'bg-amber-50 ring-2 ring-amber-600/30 shadow-sm';
      case 'silver': return 'bg-slate-50 ring-2 ring-slate-400/40 shadow-sm';
      case 'gold':   return 'bg-yellow-50 ring-2 ring-yellow-500/50 shadow-md';
    }
  }

  public tierIconBg(tier: AchievementTier): string {
    switch (tier) {
      case 'bronze': return 'bg-amber-100';
      case 'silver': return 'bg-slate-200';
      case 'gold':   return 'bg-yellow-100';
    }
  }

  public tierIconColor(tier: AchievementTier): string {
    switch (tier) {
      case 'bronze': return 'text-amber-700';
      case 'silver': return 'text-slate-600';
      case 'gold':   return 'text-yellow-600';
    }
  }
}
