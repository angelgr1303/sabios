import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';
import { MatchCardComponent } from '@app/ui/shared/components/match-card.component';
import { EmptyStateComponent } from '@app/ui/shared/components/empty-state.component';
import { LiveDotComponent } from '@app/ui/shared/components/live-dot.component';
import { defer } from '@domain/function/promise.helper';
import { TournamentApi } from '@domain/service/api/tournament.api';
import { LeagueApi } from '@domain/service/api/league.api';
import { Match } from '@domain/model/match.model';
import { Team } from '@domain/model/team.model';
import { League, isPro as leagueIsPro } from '@domain/model/league.model';

type Filter = 'upcoming' | 'live' | 'finished';

interface MatchVm {
  id: string;
  matchday: string;
  homeTeam: { id: string; code: string; name: string };
  awayTeam: { id: string; code: string; name: string };
  homeGoals?: number;
  awayGoals?: number;
  kickoffAt: string;
  status: Match['status'];
}

function matchdayOrder(md: string): number {
  if (!md) return 9999;
  const up = md.toUpperCase();
  const m = up.match(/^MD(\d+)$/);
  if (m) return parseInt(m[1], 10);
  if (up.startsWith('R16')) return 100;
  if (up.startsWith('QF')) return 200;
  if (up.startsWith('SF')) return 300;
  if (up === 'FINAL') return 400;
  return 500;
}

function matchdayTitle(md: string): string {
  if (!md) return 'Sin jornada';
  const up = md.toUpperCase();
  const m = up.match(/^MD(\d+)$/);
  if (m) return `Jornada ${m[1]}`;
  if (up.startsWith('R16')) return 'Octavos';
  if (up.startsWith('QF')) return 'Cuartos';
  if (up.startsWith('SF')) return 'Semifinales';
  if (up === 'FINAL') return 'Final';
  return md;
}

/**
 * Global matches feed grouped by matchday with a top filter (próximos / en
 * vivo / finalizados). Each card shows team flags, the score (or "vs" with
 * kickoff time), and a "Predecir resultado" CTA if the user can still pick.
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
          <div class="sticky top-0 z-10 -mx-4 px-4 py-2 bg-sabios-bg/95 backdrop-blur-md
                      flex items-center gap-3 mt-4">
            <h2 class="font-display text-base font-extrabold text-sabios-primary tracking-tight">
              {{ matchdayTitle(md) }}
            </h2>
            <span class="text-[11px] text-sabios-muted font-semibold">
              {{ firstMatchDate(md) }}
            </span>
            <div class="flex-1 h-[2px] bg-sabios-gold rounded-full opacity-80"></div>
            <span class="text-[11px] uppercase tracking-wider text-sabios-muted font-semibold">
              {{ grouped()[md].length }}
            </span>
          </div>
          <div class="flex flex-col gap-3">
            @for (match of grouped()[md]; track match.id) {
              <div>
                <app-match-card
                  [match]="cardData(match)"
                  (click)="open(match.id)">
                </app-match-card>
                @if (canPredict(match)) {
                  <button
                    type="button"
                    (click)="predict(match)"
                    class="mt-1.5 w-full py-2 text-xs font-bold tracking-wide
                           rounded-xl border-2 border-sabios-accent text-sabios-primary
                           hover:bg-sabios-accent/10 active:scale-[0.98] transition-all
                           inline-flex items-center justify-center gap-1.5">
                    <ion-icon name="sparkles" class="text-sm"></ion-icon>
                    Predecir resultado
                  </button>
                }
              </div>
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
  private readonly tournamentApi = inject(TournamentApi);
  private readonly leagueApi = inject(LeagueApi);

  public matches: Match[] = [];
  public teams: Team[] = [];
  public leagues: League[] = [];
  public filter: Filter = 'upcoming';

  public ngOnInit(): void {
    this.subscribe(this.tournamentApi.matches$(), (m) => (this.matches = m));
    this.subscribe(this.tournamentApi.teams$(), (t) => (this.teams = t));
    this.subscribe(this.leagueApi.all$(), (l) => (this.leagues = l));
    defer(async () => {
      try {
        await Promise.all([
          this.tournamentApi.fetchMatches(),
          this.tournamentApi.fetchTeams(),
          this.leagueApi.fetchAll(),
        ]);
      } catch {
        // observable subs will hydrate when data lands
      }
    });
  }

  public ionViewWillEnter(): void {
    defer(async () => {
      try { await this.tournamentApi.fetchMatches(); } catch { /* ignore */ }
    });
  }

  protected setFilter(value: Filter | null): void {
    this.filter = value ?? 'upcoming';
  }

  protected liveCount(): number {
    return this.matches.filter((m) => m.status === 'live').length;
  }

  protected matchdayTitle(md: string): string {
    return matchdayTitle(md);
  }

  protected grouped(): Record<string, MatchVm[]> {
    const teams = new Map(this.teams.map((t) => [t.id, t]));
    const filtered = this.matches.filter((m) => this.passes(m));
    const out: Record<string, MatchVm[]> = {};
    for (const match of filtered) {
      const key = match.matchday || 'OTHER';
      const homeTeam = teams.get(match.homeTeamId);
      const awayTeam = teams.get(match.awayTeamId);
      const vm: MatchVm = {
        id: match.id,
        matchday: match.matchday,
        kickoffAt: match.kickoffAt,
        status: match.status,
        homeGoals: match.homeGoals,
        awayGoals: match.awayGoals,
        homeTeam: { id: match.homeTeamId, code: homeTeam?.code ?? '', name: homeTeam?.name ?? '' },
        awayTeam: { id: match.awayTeamId, code: awayTeam?.code ?? '', name: awayTeam?.name ?? '' },
      };
      (out[key] ??= []).push(vm);
    }
    for (const k of Object.keys(out)) {
      out[k].sort((a, b) => new Date(a.kickoffAt).getTime() - new Date(b.kickoffAt).getTime());
    }
    return out;
  }

  protected groupedKeys(): string[] {
    return Object.keys(this.grouped()).sort((a, b) => matchdayOrder(a) - matchdayOrder(b));
  }

  /** Card-component data shape uses `homeTeam`/`awayTeam` objects, not ids. */
  protected cardData(vm: MatchVm): MatchVm {
    return vm;
  }

  protected firstMatchDate(md: string): string {
    const ms = this.grouped()[md];
    if (!ms || ms.length === 0) return '';
    const first = ms[0];
    if (!first.kickoffAt) return '';
    return new Date(first.kickoffAt).toLocaleDateString('es-ES', {
      day: '2-digit', month: 'short',
    });
  }

  protected canPredict(m: MatchVm): boolean {
    if (m.status !== 'scheduled') return false;
    if (this.leagues.length === 0) return false;
    return new Date(m.kickoffAt).getTime() > Date.now();
  }

  private passes(match: Match): boolean {
    switch (this.filter) {
      case 'live':     return match.status === 'live';
      case 'finished': return match.status === 'finished';
      case 'upcoming':
      default:         return match.status === 'scheduled' || match.status === 'postponed';
    }
  }

  protected async open(id: string): Promise<void> {
    await this.router.navigate(['/matches', id]);
  }

  protected async predict(m: MatchVm): Promise<void> {
    // Pick the user's first PRO league (so PRO-only types remain available)
    // otherwise fall back to any league they own.
    const proLeague = this.leagues.find((l) => leagueIsPro(l));
    const targetLeague = proLeague ?? this.leagues[0];
    if (!targetLeague) {
      await this.toast.show('Crea o únete a una liga primero', 'info');
      return;
    }
    await this.router.navigate(
      ['/leagues', targetLeague.id, 'predict', 'match_exact'],
      { queryParams: { matchId: m.id } },
    );
  }
}
