import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { BaseChartDirective } from 'ng2-charts';
import { Chart, registerables, ChartConfiguration } from 'chart.js';

import { BasePage } from '@app/ui/shared/base/base.page';
import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { EmptyStateComponent } from '@app/ui/shared/components/empty-state.component';
import { LeaderboardApi } from '@domain/service/api/leaderboard.api';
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
                        [style.background-color]="getColor(i)"></span>
                  <span class="text-xs font-medium text-sabios-primary truncate">{{ member.displayName }}</span>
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

  public isLoading = true;
  public history: LeaderboardHistory | null = null;
  public backHref = '/home/leagues';

  public chartLabels: string[] = [];
  public chartDatasets: ChartConfiguration<'line'>['data']['datasets'] = [];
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
        },
        ticks: {
          stepSize: 1,
          precision: 0,
          callback: (value: string | number) => Number.isInteger(Number(value)) ? value : null,
        },
        min: 0.5,
      },
      x: {
        title: {
          display: true,
          text: 'Jornada',
          font: { size: 12, weight: 'bold' },
        },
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
    this.chartDatasets = data.members.map((member, i) => ({
      label: member.displayName,
      data: member.positions,
      borderColor: this.getColor(i),
      backgroundColor: this.getColor(i) + '33',
      tension: 0.3,
      pointRadius: 4,
      pointHoverRadius: 6,
      borderWidth: 2,
      fill: false,
    }));
  }

  public getColor(index: number): string {
    return LINE_COLORS[index % LINE_COLORS.length];
  }
}
