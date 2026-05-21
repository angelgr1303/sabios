import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';
import { MatchCardComponent } from '@app/ui/shared/components/match-card.component';
import { EmptyStateComponent } from '@app/ui/shared/components/empty-state.component';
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
  imports: [CommonModule, IonicModule, MatchCardComponent, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar color="primary">
        <ion-title>Partidos</ion-title>
      </ion-toolbar>
      <ion-toolbar color="primary">
        <ion-segment [value]="filter" (ionChange)="setFilter($any($event.detail.value))" color="secondary">
          <ion-segment-button value="all"><ion-label>Todos</ion-label></ion-segment-button>
          <ion-segment-button value="upcoming"><ion-label>Próximos</ion-label></ion-segment-button>
          <ion-segment-button value="live"><ion-label>En vivo</ion-label></ion-segment-button>
          <ion-segment-button value="finished"><ion-label>Final</ion-label></ion-segment-button>
        </ion-segment>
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
          <h2 class="text-sm font-semibold text-sabios-muted uppercase tracking-wider mt-4 mb-2">
            Jornada {{ md }}
          </h2>
          <div class="flex flex-col gap-2">
            @for (match of grouped()[md]; track match.id) {
              <app-match-card [match]="match" (click)="open(match.id)"></app-match-card>
            }
          </div>
        }
      }
    </ion-content>
  `,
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
