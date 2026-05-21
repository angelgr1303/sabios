import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';
import { MatchCardComponent } from '@app/ui/shared/components/match-card.component';
import { EmptyStateComponent } from '@app/ui/shared/components/empty-state.component';
import { LiveDotComponent } from '@app/ui/shared/components/live-dot.component';
import { defer } from '@domain/function/promise.helper';

// TODO(merge): real types from sibling agent.
// import { MatchApi } from '@domain/service/api/match.api';
// import { Match } from '@domain/model/tournament/match.model';

type MatchStatus = 'scheduled' | 'live' | 'finished' | 'postponed' | 'cancelled';

interface MatchLike {
  id: string;
  matchday?: string | number;
  stage?: string;
  homeTeam?: { id?: string; code?: string; name?: string; crestUrl?: string };
  awayTeam?: { id?: string; code?: string; name?: string; crestUrl?: string };
  homeGoals?: number | null;
  awayGoals?: number | null;
  kickoffAt?: string;
  status?: MatchStatus;
}

type Filter = 'all' | 'upcoming' | 'live' | 'finished';

/**
 * Global matches feed grouped by matchday. A segment lets the user filter to
 * upcoming / live / finished. Clicking a card opens its detail page.
 */
@Component({
  selector: 'app-home-matches-page',
  standalone: true,
  imports: [CommonModule, IonicModule, MatchCardComponent, EmptyStateComponent, LiveDotComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar class="sabios-hero-toolbar">
        <ion-title class="sabios-hero-title">Partidos</ion-title>
      </ion-toolbar>
      <ion-toolbar class="sabios-hero-toolbar sabios-hero-toolbar--segment">
        <div class="px-3 pb-2">
          <ion-segment
            [value]="filter"
            (ionChange)="setFilter($any($event.detail.value))"
            class="sabios-segment-glass">
            <ion-segment-button value="all">
              <ion-label>Todos</ion-label>
            </ion-segment-button>
            <ion-segment-button value="upcoming">
              <ion-label>Próximos</ion-label>
            </ion-segment-button>
            <ion-segment-button value="live">
              <ion-label class="inline-flex items-center gap-1">
                @if (liveCount() > 0) { <app-live-dot [size]="6"></app-live-dot> }
                En vivo
              </ion-label>
            </ion-segment-button>
            <ion-segment-button value="finished">
              <ion-label>Final</ion-label>
            </ion-segment-button>
          </ion-segment>
        </div>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      @if (groupedKeys().length === 0) {
        <app-empty-state
          icon="football-outline"
          title="Sin partidos"
          subtitle="Aún no hay partidos cargados para este filtro.">
        </app-empty-state>
      } @else {
        @for (md of groupedKeys(); track md) {
          <div class="flex items-center gap-3 mt-6 mb-3">
            <h2 class="font-display text-lg font-extrabold text-sabios-primary tracking-tight">
              Jornada {{ md }}
            </h2>
            <div class="flex-1 h-[3px] bg-sabios-gold rounded-full opacity-80"></div>
            <span class="text-[11px] uppercase tracking-wider text-sabios-muted font-semibold">
              {{ grouped()[md].length }}
            </span>
          </div>
          <div class="flex flex-col gap-3">
            @for (match of grouped()[md]; track match.id) {
              <app-match-card [match]="match" (click)="open(match.id)"></app-match-card>
            }
          </div>
        }
      }
    </ion-content>
  `,
  styles: [`
    .sabios-hero-toolbar {
      --background: var(--sabios-primary);
      --color: #ffffff;
      --border-width: 0;
    }
    .sabios-hero-title {
      font-family: Inter, sans-serif;
      font-weight: 800;
      letter-spacing: -0.01em;
    }
    .sabios-segment-glass {
      --background: rgba(255, 255, 255, 0.1);
      border-radius: 14px;
      padding: 4px;
      backdrop-filter: blur(12px);
    }
    .sabios-segment-glass ion-segment-button {
      --color: rgba(255, 255, 255, 0.7);
      --color-checked: var(--sabios-primary);
      --background-checked: #f4c95d;
      --indicator-color: transparent;
      --border-radius: 10px;
      min-height: 34px;
      font-weight: 600;
      font-size: 12px;
      text-transform: none;
      letter-spacing: 0;
    }
  `],
})
export class HomeMatchesPage extends BasePage implements OnInit {
  public matches: MatchLike[] = [];
  public filter: Filter = 'all';

  public ngOnInit(): void {
    // TODO(merge):
    // this.subscribe(this.matchApi.all$(), (m) => (this.matches = m));
    defer(async () => {
      // TODO(merge): await this.matchApi.fetchAll();
    });
  }

  protected setFilter(value: Filter | null): void {
    this.filter = value ?? 'all';
  }

  protected liveCount(): number {
    return this.matches.filter((m) => m.status === 'live').length;
  }

  protected grouped(): Record<string, MatchLike[]> {
    const filtered = this.matches.filter((m) => this.matches && this.passes(m));
    const out: Record<string, MatchLike[]> = {};
    for (const match of filtered) {
      const key = String(match.matchday ?? '?');
      (out[key] ??= []).push(match);
    }
    return out;
  }

  protected groupedKeys(): string[] {
    return Object.keys(this.grouped()).sort();
  }

  private passes(match: MatchLike): boolean {
    switch (this.filter) {
      case 'upcoming': return match.status === 'scheduled';
      case 'live':     return match.status === 'live';
      case 'finished': return match.status === 'finished';
      default:         return true;
    }
  }

  protected async open(id: string): Promise<void> {
    await this.router.navigate(['/matches', id]);
  }
}
