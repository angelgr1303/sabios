import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiClient } from '../network/api.client';
import { LeagueStore } from '@domain/store/league.store';
import { League } from '@domain/model/league.model';
import {
  CreateLeague,
  CustomizeLeague,
  JoinLeague,
  KickMember,
  LeaveLeague,
  RenameLeague,
} from '@domain/command/league.command';

/**
 * `/user/leagues/*` API service.
 *
 * Routes:
 *  - `GET    /user/leagues`                          → fetchAll
 *  - `GET    /user/leagues/{id}`                     → fetchById
 *  - `POST   /user/leagues/create`                   → create
 *  - `POST   /user/leagues/join`                     → join
 *  - `POST   /user/leagues/{id}/rename`              → rename
 *  - `POST   /user/leagues/{id}/customize`           → customize (PRO only)
 *  - `POST   /user/leagues/{id}/leave`               → leave
 *  - `POST   /user/leagues/{id}/kick/{memberId}`     → kick (owner only)
 */
@Injectable({ providedIn: 'root' })
export class LeagueApi {
  private readonly api = inject(ApiClient);
  private readonly store = inject(LeagueStore);

  // --- Selectors ------------------------------------------------------------

  public all$(): Observable<League[]> {
    return this.store.leagues$;
  }

  public byId$(id: string): Observable<League | null> {
    return this.store.byId$(id);
  }

  public syncById(id: string): League | null {
    return this.store.syncById(id);
  }

  // --- Queries --------------------------------------------------------------

  public async fetchAll(): Promise<void> {
    const items = await this.api.get<League[]>('/leagues');
    this.store.saveAll(items);
    this.store.snapshot();
  }

  public async fetchById(id: string): Promise<void> {
    const item = await this.api.get<League>(`/leagues/${id}`);
    this.store.save(item);
    this.store.snapshot();
  }

  // --- Mutations ------------------------------------------------------------

  public async create(command: CreateLeague): Promise<void> {
    await this.api.post('/leagues/create', command);
    await this.fetchAll();
  }

  public async join(command: JoinLeague): Promise<void> {
    await this.api.post('/leagues/join', command);
    await this.fetchAll();
  }

  public async rename(command: RenameLeague): Promise<void> {
    await this.api.post(`/leagues/${command.id}/rename`, { name: command.name });
    await this.fetchById(command.id);
  }

  public async customize(command: CustomizeLeague): Promise<void> {
    await this.api.post(`/leagues/${command.id}/customize`, {
      crestEmoji: command.crestEmoji,
      bannerColor: command.bannerColor,
      motto: command.motto,
    });
    await this.fetchById(command.id);
  }

  public async leave(command: LeaveLeague): Promise<void> {
    await this.api.post(`/leagues/${command.id}/leave`, {});
    this.store.remove(command.id);
    this.store.snapshot();
  }

  public async kick(command: KickMember): Promise<void> {
    await this.api.post(`/leagues/${command.leagueId}/kick/${command.memberId}`, {});
    await this.fetchById(command.leagueId);
  }
}
