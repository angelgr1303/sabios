import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { BaseChartDirective } from 'ng2-charts';
import { Chart, registerables, ChartConfiguration } from 'chart.js';

import { BasePage } from '@app/ui/shared/base/base.page';
import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { EmptyStateComponent } from '@app/ui/shared/components/empty-state.component';
import { LeaderboardApi } from '@domain/service/api/leaderboard.api';
import { AuthStore } from '@domain/store/auth/auth.store';
import { LeaderboardHistory } from '@domain/model/leaderboard-history.model';
import { defer } from '@domain/function/promise.helper';

// Register Chart.js components globally.
Chart.register(...registerables);

/** Distinct color palette for chart lines. */
const LINE_COLORS: string[] = [
  '#3b82f6', // blue
  '#ef4444', // red
  '#10b981', // emerald
  '#f59e0b', // amber
  '#8b5cf6', // violet
  '#ec4899', // pink
  '#06b6d4', // cyan
  '#f97316', // orange
  '#14b8a6', // teal
  '#6366f1', // indigo
  '#84cc16', // lime
  '#e11d48', // rose
  '#0ea5e9', // sky
  '#d946ef', // fuchsia
  '#a855f7', // purple
  '#22d3ee', // light cyan
];

@Component({
  selector: 'app-leaderboard-history-page',
  standalone: true,
  imports: [CommonModule, IonicModule, SabiosHeaderComponent, EmptyStateComponent, BaseChartDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-sabios-header
      title="Evolución"
      [backHref]="backHref"
      [transparent]="true">
    </app-sabios-header>

    <ion-content [fullscreen]="true" class="ion-padding" style="--padding-top: 0;">
      <div style="height: calc(60px + env(safe-area-inset-top, 0px));"></div>
      @if (isLoading) {
        <div class="flex items-center justify-center h-64">
          <ion-spinner name="crescent" color="primary"></ion-spinner>
        </div>
      } @else if (!history || history.matchdays.length === 0) {
        <app-empty-state
          icon="analytics-outline"
          title="Sin datos todavía"
          subtitle="El gráfico aparecerá cuando se completen las primeras jornadas.">
        </app-empty-state>
      } @else {
        <div class="mt-2 mx-1">
          <div class="bg-white rounded-2xl shadow-sabios-card ring-1 ring-black/5 p-4">
            <h3 class="text-sm font-bold text-sabios-primary mb-4">Posiciones por jornada</h3>
            <div class="w-full" style="position: relative; height: 320px;">
              <canvas baseChart
                [datasets]="chartDatasets"
                [labels]="chartLabels"
                [options]="chartOptions"
                type="line">
              </canvas>
            </div>
          </div>

          <!-- Legend -->
          <div class="mt-4 bg-white rounded-2xl shadow-sabios-card ring-1 ring-black/5 p-4">
            <h3 class="text-sm font-bold text-sabios-primary mb-3">Jugadores</h3>
            <div class="grid grid-cols-2 gap-2">
              @for (member of history.members; track member.userId; let i = $index) {
                <div class="flex items-center gap-2 py-1">
                  <span class="w-3 h-3 rounded-full flex-shrink-0"
                        [style.background-color]="isMe(member.userId) ? '#d6a52e' : getColor(i)"></span>
                  <span class="text-xs font-medium text-sabios-primary truncate">{{ member.displayName }}</span>
                  @if (isMe(member.userId)) {
                    <span class="sabios-pro-pill !text-[9px] !px-1.5">Tú</span>
                  }
                </div>
              }
            </div>
          </div>
        </div>
      }
    </ion-content>
  `,
})
export class LeaderboardHistoryPage extends BasePage implements OnInit {
  private readonly leaderboardApi = inject(LeaderboardApi);
  private readonly authStore = inject(AuthStore);

  public isLoading = true;
  public history: LeaderboardHistory | null = null;
  public backHref = '/home/leagues';

  public chartLabels: string[] = [];
  public chartDatasets: ChartConfiguration<'line'>['data']['datasets'] = [];
  /** Chart.js no hereda el tema de la página: fijamos ejes/grid según .dark
   *  (sin esto los ticks grises desaparecían sobre la card navy). */
  private readonly isDark = typeof document !== 'undefined'
    && document.documentElement.classList.contains('dark');
  private readonly axisColor = this.isDark ? 'rgba(245, 247, 251, 0.75)' : 'rgba(11, 29, 58, 0.75)';
  private readonly gridColor = this.isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(11, 29, 58, 0.08)';

  public chartOptions: ChartConfiguration<'line'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      y: {
        reverse: true,
        title: {
          display: true,
          text: 'Posición',
          font: { size: 12, weight: 'bold' },
          color: this.axisColor,
        },
        ticks: {
          stepSize: 1,
          precision: 0,
          callback: (value: string | number) => Number.isInteger(Number(value)) ? value : null,
          color: this.axisColor,
        },
        grid: { color: this.gridColor },
        min: 0.5,
      },
      x: {
        title: {
          display: true,
          text: 'Jornada',
          font: { size: 12, weight: 'bold' },
          color: this.axisColor,
        },
        ticks: { color: this.axisColor },
        grid: { color: this.gridColor },
      },
    },
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const memberName = ctx.dataset.label ?? '';
            return `${memberName}: #${ctx.parsed.y}`;
          },
        },
      },
    },
    interaction: {
      mode: 'index',
      intersect: false,
    },
  };

  public ngOnInit(): void {
    const leagueId = this.paramOrNull('id');
    if (leagueId) {
      this.backHref = `/leagues/${leagueId}`;
      this.loadHistory(leagueId);
    }
  }

  private loadHistory(leagueId: string): void {
    defer(async () => {
      try {
        const data = await this.leaderboardApi.fetchHistory(leagueId);
        this.history = data;
        this.buildChart(data);
      } catch {
        this.history = null;
      } finally {
        this.isLoading = false;
        this.cdr.markForCheck();
      }
    });
  }

  private buildChart(data: LeaderboardHistory): void {
    this.chartLabels = data.matchdays;
    const myId = this.authStore.syncMe()?.id ?? null;
    this.chartDatasets = data.members.map((member, i) => {
      const mine = member.userId === myId;
      return {
        label: mine ? `${member.displayName} (tú)` : member.displayName,
        data: member.positions,
        // Tu serie en oro de marca, más gruesa y dibujada por encima; el resto
        // conserva su color pero atenuado para que la tuya se lea al instante.
        borderColor: mine ? '#d6a52e' : this.getColor(i) + 'B3',
        backgroundColor: (mine ? '#f4c95d' : this.getColor(i)) + '33',
        tension: 0.3,
        pointRadius: mine ? 5 : 3,
        pointHoverRadius: mine ? 7 : 6,
        borderWidth: mine ? 3.5 : 2,
        fill: false,
        order: mine ? 0 : 1,
      };
    });
  }

  /** Serie del propio usuario (para la leyenda). */
  protected isMe(userId: string): boolean {
    return !!userId && this.authStore.syncMe()?.id === userId;
  }

  public getColor(index: number): string {
    return LINE_COLORS[index % LINE_COLORS.length];
  }
}
