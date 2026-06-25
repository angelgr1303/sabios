import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { TranslocoModule, TranslocoService } from '@ngneat/transloco';

import { BasePage } from '@app/ui/shared/base/base.page';
import { MatchCardComponent } from '@app/ui/shared/components/match-card.component';
import { EmptyStateComponent } from '@app/ui/shared/components/empty-state.component';
import { LiveDotComponent } from '@app/ui/shared/components/live-dot.component';
import { defer } from '@domain/function/promise.helper';
import { serverTime, parseServerDate } from '@domain/function/date.helper';
import { TournamentApi } from '@domain/service/api/tournament.api';
import { LeagueApi } from '@domain/service/api/league.api';
import { Match } from '@domain/model/match.model';
import { Team } from '@domain/model/team.model';
import { League, isPro as leagueIsPro } from '@domain/model/league.model';

type Filter = 'upcoming' | 'live' | 'finished';

interface MatchVm {
  id: string;
  matchday: string;
  stage: Match['stage'];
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
  if (up.startsWith('R32')) return 90;
  if (up.startsWith('R16')) return 100;
  if (up.startsWith('QF')) return 200;
  if (up.startsWith('SF')) return 300;
  if (up.startsWith('3RD')) return 350;
  if (up === 'FINAL') return 400;
  return 500;
}

function matchdayTitle(md: string): string {
  if (!md) return 'Sin jornada';
  const up = md.toUpperCase();
  const m = up.match(/^MD(\d+)$/);
  if (m) return `Jornada ${m[1]}`;
  if (up.startsWith('R32')) return 'Dieciseisavos';
  if (up.startsWith('R16')) return 'Octavos';
  if (up.startsWith('QF')) return 'Cuartos';
  if (up.startsWith('SF')) return 'Semifinales';
  if (up === 'FINAL') return 'Final';
  return md;
}

/**
 * WC knockout rounds, always surfaced as filter chips even before football-data
 * assigns the teams — so users can see the bracket is coming. Selecting a round
 * with no fixtures yet shows a "Próximamente" placeholder.
 */
const KNOCKOUT_ROUNDS = ['R32', 'R16', 'QF', 'SF', '3RD', 'FINAL'];

/**
 * Global matches feed grouped by matchday with a top filter (próximos / en
 * vivo / finalizados). Each card shows team flags + score/kickoff. Predicting
 * happens inside a specific league (matches are global; predictions are not),
 * so no per-match CTA lives here — tap a card to see detail.
 */
@Component({
  selector: 'app-home-matches-page',
  standalone: true,
  imports: [CommonModule, IonicModule, TranslocoModule, MatchCardComponent, EmptyStateComponent, LiveDotComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
    <ion-header class="ion-no-border">
      <ion-toolbar class="sabios-hero-toolbar">
        <ion-title class="sabios-hero-title">{{ t('matches.title') }}</ion-title>
      </ion-toolbar>
      <ion-toolbar class="sabios-hero-toolbar sabios-hero-toolbar--segment">
        <div class="px-3 pb-2">
          <ion-segment
            [value]="filter"
            (ionChange)="setFilter($any($event.detail.value))"
            class="sabios-segment-glass">
            <ion-segment-button value="upcoming">
              <ion-label>{{ t('matches.upcoming') }}</ion-label>
            </ion-segment-button>
            <ion-segment-button value="live">
              <ion-label class="inline-flex items-center gap-1">
                @if (liveCount() > 0) { <app-live-dot [size]="6"></app-live-dot> }
                {{ t('matches.live') }}
              </ion-label>
            </ion-segment-button>
            <ion-segment-button value="finished">
              <ion-label>{{ t('matches.finished') }}</ion-label>
            </ion-segment-button>
          </ion-segment>
        </div>
      </ion-toolbar>

      <ion-toolbar class="sabios-hero-toolbar sabios-hero-toolbar--filters">
        <div class="px-3 pt-1 pb-2">
          <div class="text-[10px] uppercase tracking-[0.18em] font-bold text-white/60 mb-1.5">
            {{ t('matches.matchday') }}
          </div>
          <div class="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1 hide-scrollbar">
            <button type="button" (click)="setMatchdayFilter(null)"
              [class.sabios-filter-chip-active]="!matchdayFilter"
              class="sabios-filter-chip">{{ t('matches.allMatchdays') }}</button>
            @for (md of availableMatchdays(); track md) {
              <button type="button" (click)="setMatchdayFilter(md)"
                [class.sabios-filter-chip-active]="matchdayFilter === md"
                class="sabios-filter-chip">{{ matchdayShort(md) }}</button>
            }
          </div>

          @if (showGroupRow()) {
            <div class="text-[10px] uppercase tracking-[0.18em] font-bold text-white/60 mt-2 mb-1.5">
              {{ t('matches.group') }}
            </div>
            <div class="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1 hide-scrollbar">
              <button type="button" (click)="setGroupFilter(null)"
                [class.sabios-filter-chip-active]="!groupFilter"
                class="sabios-filter-chip">{{ t('matches.allGroups') }}</button>
              @for (g of availableGroups(); track g) {
                <button type="button" (click)="setGroupFilter(g)"
                  [class.sabios-filter-chip-active]="groupFilter === g"
                  class="sabios-filter-chip">{{ g }}</button>
              }
            </div>
          }
        </div>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      @if (groupedKeys().length === 0) {
        <div class="px-4 py-10">
          @if (comingSoonRound()) {
            <app-empty-state
              icon="trophy-outline"
              [title]="comingSoonTitle()"
              [subtitle]="t('matches.comingSoon.subtitle')">
            </app-empty-state>
          } @else {
            <app-empty-state
              icon="football-outline"
              [title]="t('matches.empty.title')"
              [subtitle]="t('matches.empty.subtitle')">
            </app-empty-state>
          }
        </div>
      } @else {
        @for (md of groupedKeys(); track md) {
          <div class="sticky top-0 z-10 px-4 py-2 bg-sabios-bg/95 backdrop-blur-md
                      flex items-center gap-3">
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
          <div class="flex flex-col gap-3 px-4 pt-3 pb-1">
            @for (match of grouped()[md]; track match.id) {
              <app-match-card
                [match]="cardData(match)"
                (click)="open(match.id)">
              </app-match-card>
            }
          </div>
        }
        <div class="h-6"></div>
      }
    </ion-content>
    </ng-container>
  `,
  styles: [`
    .sabios-hero-toolbar {
      /* Hardcode the brand navy so dark-mode token swaps don't bleach the
         header (the global --sabios-primary becomes #f5f7fb in dark, which
         would make the title invisible on its own white surface). */
      --background: #0b1d3a;
      --color: #ffffff;
      --border-width: 0;
    }
    :host-context(.dark) .sabios-hero-toolbar {
      --background: #06121e;
      --color: #f5f7fb;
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
    .sabios-filter-chip {
      flex-shrink: 0;
      padding: 6px 14px;
      border-radius: 999px;
      background: #ffffff;
      color: var(--sabios-primary);
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.01em;
      box-shadow: 0 1px 3px rgba(11, 29, 58, 0.08);
      transition: all 150ms ease-out;
    }
    .sabios-filter-chip:active { transform: scale(0.95); }
    .sabios-filter-chip-active {
      background: linear-gradient(135deg, #f4c95d, #d6a52e);
      color: #0b1d3a;
      box-shadow: 0 4px 10px rgba(244, 201, 93, 0.45);
    }
    :host-context(.dark) .sabios-filter-chip {
      background: rgba(255, 255, 255, 0.08);
      color: #f5f7fb;
      box-shadow: none;
    }
    /* Active state must beat the dark-mode unselected rule above —
       both have specificity (0,1,1) but order matters, so re-assert
       the gold gradient here. */
    :host-context(.dark) .sabios-filter-chip-active {
      background: linear-gradient(135deg, #f4c95d, #d6a52e);
      color: #0b1d3a;
      box-shadow: 0 4px 14px rgba(244, 201, 93, 0.55);
    }
    .hide-scrollbar::-webkit-scrollbar { display: none; }
    .hide-scrollbar { scrollbar-width: none; }
  `],
})
export class HomeMatchesPage extends BasePage implements OnInit {
  private livePollingId: ReturnType<typeof setInterval> | null = null;
  private visibilityHandler = () => this.onVisibilityChange();
  private readonly tournamentApi = inject(TournamentApi);
  private readonly leagueApi = inject(LeagueApi);
  private readonly transloco = inject(TranslocoService);

  public matches: Match[] = [];
  public teams: Team[] = [];
  public leagues: League[] = [];
  public filter: Filter = 'upcoming';
  /** Optional secondary filter: a specific matchday (e.g. "MD1", "R16"). null = all. */
  public matchdayFilter: string | null = null;
  /** Optional tertiary filter: a specific group (A..L). Only meaningful when
   *  matchdayFilter is a group-stage MD or null. null = all. */
  public groupFilter: string | null = null;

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

  public ionViewDidEnter(): void {
    this.startLivePolling();
    document.addEventListener('visibilitychange', this.visibilityHandler);
  }

  public ionViewDidLeave(): void {
    this.stopLivePolling();
    document.removeEventListener('visibilitychange', this.visibilityHandler);
  }

  public override ngOnDestroy(): void {
    super.ngOnDestroy();
    this.stopLivePolling();
    document.removeEventListener('visibilitychange', this.visibilityHandler);
  }

  private startLivePolling(): void {
    this.stopLivePolling();
    this.livePollingId = setInterval(() => {
      this.tournamentApi.fetchMatches().catch(() => {});
    }, 30_000);
  }

  private stopLivePolling(): void {
    if (this.livePollingId !== null) {
      clearInterval(this.livePollingId);
      this.livePollingId = null;
    }
  }

  private onVisibilityChange(): void {
    if (document.visibilityState === 'visible') {
      this.tournamentApi.fetchMatches().catch(() => {});
      this.startLivePolling();
    } else {
      this.stopLivePolling();
    }
  }

  protected setFilter(value: Filter | null): void {
    this.filter = value ?? 'upcoming';
  }

  protected liveCount(): number {
    return this.matches.filter((m) => m.status === 'live').length;
  }

  protected matchdayTitle(md: string): string {
    if (!md) return this.transloco.translate('matches.noMatchday');
    const up = md.toUpperCase();
    const m = up.match(/^MD(\d+)$/);
    if (m) return `${this.transloco.translate('matches.matchday')} ${m[1]}`;
    if (up.startsWith('R32')) return this.transloco.translate('matches.roundOf32');
    if (up.startsWith('R16')) return this.transloco.translate('matches.roundOf16');
    if (up.startsWith('QF')) return this.transloco.translate('matches.quarterFinals');
    if (up.startsWith('SF')) return this.transloco.translate('matches.semiFinals');
    if (up.startsWith('3RD')) return this.transloco.translate('matches.thirdPlace');
    if (up === 'FINAL') return this.transloco.translate('matches.final');
    return md;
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
        stage: match.stage,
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
    return parseServerDate(first.kickoffAt).toLocaleDateString('es-ES', {
      day: '2-digit', month: 'short',
    });
  }

  protected canPredict(m: MatchVm): boolean {
    if (m.status !== 'scheduled') return false;
    if (this.leagues.length === 0) return false;
    return serverTime(m.kickoffAt) > Date.now();
  }

  private passes(match: Match): boolean {
    if (this.matchdayFilter && match.matchday !== this.matchdayFilter) return false;
    if (this.groupFilter) {
      const teams = new Map(this.teams.map((t) => [t.id, t]));
      const home = teams.get(match.homeTeamId);
      const away = teams.get(match.awayTeamId);
      const matchGroup = home?.groupKey || away?.groupKey;
      if (!matchGroup || matchGroup !== this.groupFilter) return false;
    }
    switch (this.filter) {
      case 'live':     return match.status === 'live';
      case 'finished': return match.status === 'finished';
      case 'upcoming':
      default:         return match.status === 'scheduled' || match.status === 'postponed';
    }
  }

  protected setMatchdayFilter(md: string | null): void {
    this.matchdayFilter = md;
    // Knockout matchdays don't have groups → clear group filter automatically.
    if (md && !this.isGroupStageMatchday(md)) this.groupFilter = null;
  }

  protected setGroupFilter(g: string | null): void {
    this.groupFilter = g;
  }

  /**
   * Matchdays to offer as chips: every matchday present in the data PLUS the
   * full knockout bracket (R32..Final), so the cup rounds always show even
   * before their fixtures exist. Sorted group-first, then bracket order.
   */
  protected availableMatchdays(): string[] {
    const set = new Set<string>();
    for (const m of this.matches) {
      if (m.matchday) set.add(m.matchday);
    }
    for (const r of KNOCKOUT_ROUNDS) set.add(r);
    return [...set].sort((a, b) => matchdayOrder(a) - matchdayOrder(b));
  }

  /** A knockout round is selected but football-data has no fixtures for it yet. */
  protected comingSoonRound(): boolean {
    const md = this.matchdayFilter;
    if (!md || !KNOCKOUT_ROUNDS.includes(md.toUpperCase())) return false;
    return !this.matches.some((m) => m.matchday === md);
  }

  /** Localised round name for the "Próximamente" placeholder header. */
  protected comingSoonTitle(): string {
    return this.matchdayFilter ? this.matchdayTitle(this.matchdayFilter) : '';
  }

  /** All groups (A..L) actually present in teams. */
  protected availableGroups(): string[] {
    const set = new Set<string>();
    for (const t of this.teams) {
      if (t.groupKey) set.add(t.groupKey);
    }
    return [...set].sort();
  }

  /** Show the group chip row only when the user is looking at a group-stage
   *  matchday, or no matchday filter is set. */
  protected showGroupRow(): boolean {
    if (!this.matchdayFilter) return true;
    return this.isGroupStageMatchday(this.matchdayFilter);
  }

  protected matchdayShort(md: string): string {
    const up = md.toUpperCase();
    const m = up.match(/^MD(\d+)$/);
    if (m) return `J${m[1]}`;
    if (up.startsWith('R32')) return this.transloco.translate('matches.roundOf32Short');
    if (up === 'R16' || up.startsWith('R16')) return this.transloco.translate('matches.roundOf16Short');
    if (up.startsWith('QF')) return this.transloco.translate('matches.quarterFinalsShort');
    if (up.startsWith('SF')) return this.transloco.translate('matches.semiFinalsShort');
    if (up === 'FINAL') return this.transloco.translate('matches.final');
    if (up.startsWith('3RD')) return this.transloco.translate('matches.thirdPlace');
    return md;
  }

  private isGroupStageMatchday(md: string): boolean {
    return /^MD\d+$/i.test(md);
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
      await this.toast.show(this.transloco.translate('matches.createOrJoinFirst'), 'info');
      return;
    }
    await this.router.navigate(
      ['/leagues', targetLeague.id, 'predict', 'match_exact'],
      { queryParams: { matchId: m.id } },
    );
  }
}
