import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiClient } from '../network/api.client';
import { TournamentStore } from '@domain/store/tournament.store';
import { TeamStore } from '@domain/store/team.store';
import { PlayerStore } from '@domain/store/player.store';
import { MatchStore } from '@domain/store/match.store';
import { Tournament } from '@domain/model/tournament.model';
import { Team } from '@domain/model/team.model';
import { Player } from '@domain/model/player.model';
import { Match } from '@domain/model/match.model';

/**
 * Optional filter passed to `GET /public/matches`. Only params the backend
 * actually reads (`matchday`, `status`, `teamId`) belong here — a `stage`
 * param used to exist but was silently ignored server-side.
 */
export interface MatchesFilter {
  matchday?: string;
}

/**
 * Public-surface aggregator. Pulls the read-mostly tournament data needed
 * by the client.
 *
 * Routes (all `/public/*`):
 *  - `GET /public/tournament`              → fetchTournament
 *  - `GET /public/teams`                   → fetchTeams
 *  - `GET /public/teams/group/{key}`       → fetchTeamsByGroup
 *  - `GET /public/players?teamId=...`      → fetchPlayers
 *  - `GET /public/matches?matchday=`       → fetchMatches
 *  - `GET /public/matches/{id}`            → fetchMatchById
 */
@Injectable({ providedIn: 'root' })
export class TournamentApi {
  private readonly api = inject(ApiClient);
  private readonly tournamentStore = inject(TournamentStore);
  private readonly teamStore = inject(TeamStore);
  private readonly playerStore = inject(PlayerStore);
  private readonly matchStore = inject(MatchStore);

  // --- Selectors ------------------------------------------------------------

  public current$(): Observable<Tournament | null> {
    return this.tournamentStore.current$;
  }

  public teams$(): Observable<Team[]> {
    return this.teamStore.teams$;
  }

  public players$(): Observable<Player[]> {
    return this.playerStore.players$;
  }

  public matches$(): Observable<Match[]> {
    return this.matchStore.matches$;
  }

  // --- Queries --------------------------------------------------------------

  public async fetchTournament(): Promise<void> {
    const t = await this.api.get<Tournament>('/public/tournament');
    this.tournamentStore.save(t);
    this.tournamentStore.snapshot();
  }

  public async fetchTeams(): Promise<void> {
    const teams = await this.api.get<Team[]>('/public/teams');
    this.teamStore.saveAll(teams);
    this.teamStore.snapshot();
  }

  public async fetchTeamsByGroup(groupKey: string): Promise<void> {
    // Path variant — the backend ignores a `?group=` query param on /teams.
    const teams = await this.api.get<Team[]>(`/public/teams/group/${groupKey}`);
    this.teamStore.saveAll(teams);
    this.teamStore.snapshot();
  }

  public async fetchPlayers(teamId?: string): Promise<void> {
    const params = teamId ? { teamId } : undefined;
    const players = await this.api.get<Player[]>('/public/players', params);
    this.playerStore.saveAll(players);
    this.playerStore.snapshot();
  }

  public async fetchMatches(filter?: MatchesFilter): Promise<void> {
    const params: Record<string, unknown> = {};
    if (filter?.matchday) params['matchday'] = filter.matchday;
    const matches = await this.api.get<Match[]>(
      '/public/matches',
      Object.keys(params).length ? params : undefined,
    );
    this.matchStore.saveAll(matches);
    this.matchStore.snapshot();
  }

  public async fetchMatchById(id: string): Promise<void> {
    const match = await this.api.get<Match>(`/public/matches/${id}`);
    this.matchStore.save(match);
    this.matchStore.snapshot();
  }
}
