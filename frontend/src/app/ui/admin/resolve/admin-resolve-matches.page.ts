import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import {
  AdminApi,
  GroupStandingInput,
  MatchPlayerOption,
  PendingResolutionMatch,
  TournamentAwardRow,
} from '@domain/service/api/admin.api';
import { BasePage } from '@app/ui/shared/base/base.page';
import { AdminPageHeaderComponent } from '@app/ui/admin/shared/admin-page-header.component';
import { competitionLabel } from '@app/ui/admin/shared/competition-label';
import { firstValueFrom } from 'rxjs';
import { defer } from '@domain/function/promise.helper';
import { defaultError } from '@domain/function/bus.helper';
import { TournamentApi } from '@domain/service/api/tournament.api';
import { TeamStore } from '@domain/store/team.store';
import { PlayerStore } from '@domain/store/player.store';
import { Team } from '@domain/model/team.model';
import { Player } from '@domain/model/player.model';

type Tab = 'matches' | 'awards' | 'groups';
type MatchSource = 'pending' | 'finished';

/** One group's 1st/2nd/3rd selection in the standings tab. */
interface GroupStandingForm {
  groupKey: string;
  teams: Team[];
  firstTeamId: string;
  secondTeamId: string;
  thirdTeamId: string;
}

interface MatchForm {
  match: PendingResolutionMatch;
  scoreHome: number | null;
  scoreAway: number | null;
  /** Prórroga (extra-time) winner picker: '' | homeId | awayId | PENALTIES sentinel. */
  scoreEtWinnerId: string;
  /** Penalty-shootout winner picker (only when scoreEtWinnerId === PENALTIES). */
  scorePenWinnerId: string;
  scoreSaving: boolean;
  scoreSaved: boolean;
  totalCards: number | null;
  motmPlayerId: string;
  motmSearch: string;
  motmShowSuggestions: boolean;
  scorerPlayerIds: string[];
  scorerSearch: string;
  scorerShowSuggestions: boolean;
  assisterPlayerIds: string[];
  assisterSearch: string;
  assisterShowSuggestions: boolean;
  players: MatchPlayerOption[];
  loadingPlayers: boolean;
  saving: boolean;
  saved: boolean;
}

/**
 * Admin Match Resolution panel.
 *
 * Two tabs:
 *  1. **Partidos**: finished matches pending resolution (totalCards / MOTM).
 *  2. **Premios**: end-of-tournament awards (Balón de Oro, Silver Ball, etc.).
 */
@Component({
  selector: 'app-admin-resolve-matches',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule, AdminPageHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-admin-page-header
      title="Resoluciones"
      subtitle="Datos post-partido y premios del torneo que la API no proporciona.">
      <button
        type="button"
        class="admin-btn admin-btn--ghost"
        (click)="onRefresh()">
        <ion-icon name="refresh-outline"></ion-icon>
        <span>Refrescar</span>
      </button>
    </app-admin-page-header>

    <!-- Tab strip -->
    <div class="tab-strip">
      <button
        type="button"
        class="tab-strip__btn"
        [class.tab-strip__btn--active]="activeTab === 'matches'"
        (click)="activeTab = 'matches'">
        <ion-icon name="football-outline"></ion-icon>
        Partidos
        <span *ngIf="forms.length" class="tab-strip__badge">{{ forms.length }}</span>
      </button>
      <button
        type="button"
        class="tab-strip__btn"
        [class.tab-strip__btn--active]="activeTab === 'awards'"
        (click)="switchToAwards()">
        <ion-icon name="medal-outline"></ion-icon>
        Premios del torneo
      </button>
      <button
        type="button"
        class="tab-strip__btn"
        [class.tab-strip__btn--active]="activeTab === 'groups'"
        (click)="switchToGroups()">
        <ion-icon name="podium-outline"></ion-icon>
        Grupos
      </button>
    </div>

    <!-- =============== TAB: MATCHES =============== -->
    <ng-container *ngIf="activeTab === 'matches'">
      <!-- Source toggle: pending-resolution vs every finished match -->
      <div class="match-source-toggle">
        <button
          type="button"
          class="match-source-toggle__btn"
          [class.match-source-toggle__btn--active]="matchSource === 'pending'"
          (click)="switchMatchSource('pending')">
          Pendientes
        </button>
        <button
          type="button"
          class="match-source-toggle__btn"
          [class.match-source-toggle__btn--active]="matchSource === 'finished'"
          (click)="switchMatchSource('finished')">
          Todos los terminados
        </button>
      </div>

      <div *ngIf="busy" class="admin-card admin-empty">Cargando partidos...</div>

      <div *ngIf="!busy && forms.length === 0" class="admin-card admin-empty">
        {{ matchSource === 'pending'
          ? 'Todos los partidos finalizados han sido resueltos.'
          : 'No hay partidos terminados.' }}
      </div>

      <div class="match-grid" *ngIf="!busy && forms.length > 0">
        <div class="match-resolve-card" *ngFor="let f of forms; trackBy: trackByMatchId">
          <!-- Header -->
          <div class="match-resolve-card__header">
            <div class="match-resolve-card__teams">
              <span class="match-resolve-card__team">{{ f.match.homeTeamName }}</span>
              <span class="match-resolve-card__score">
                {{ f.match.homeGoals }} - {{ f.match.awayGoals }}
              </span>
              <span class="match-resolve-card__team">{{ f.match.awayTeamName }}</span>
            </div>
            <div class="match-resolve-card__meta">
              <span class="match-comp-badge">{{ competitionLabel(f.match.competitionCode) }}</span>
              · {{ f.match.kickoffAt | date:'medium' }} · {{ f.match.stage }}
            </div>
          </div>

          <!-- Score correction (90-minute result) -->
          <div class="score-edit">
            <div class="score-edit__title">Resultado (90 min)</div>

            <!-- Persisted resolution state: lets the admin confirm the stored
                 result_duration (prórroga / penaltis) is correct before trusting
                 that the prórroga/penaltis points were awarded. -->
            @if (resolutionBadge(f); as rb) {
              <div class="res-badge"
                   [class.res-badge--ok]="rb.tone === 'ok'"
                   [class.res-badge--warn]="rb.tone === 'warn'">
                <span class="res-badge__label">Guardado:</span>
                <span>{{ rb.text }}</span>
              </div>
            }

            <div class="score-edit__row">
              <input
                type="number"
                min="0"
                max="99"
                [attr.aria-label]="f.match.homeTeamName"
                [(ngModel)]="f.scoreHome" />
              <span class="score-edit__sep">-</span>
              <input
                type="number"
                min="0"
                max="99"
                [attr.aria-label]="f.match.awayTeamName"
                [(ngModel)]="f.scoreAway" />
            </div>

            <!-- Knockout level on 90' → who advanced, and how (prórroga / penaltis). -->
            <ng-container *ngIf="needsWinnerPicker(f)">
              <p class="score-edit__hint">Empate a 90 min: indica cómo se resolvió la eliminatoria.</p>
              <div class="resolve-field">
                <label>⏱️ Ganador en la prórroga</label>
                <select [(ngModel)]="f.scoreEtWinnerId">
                  <option value="">-- Seleccionar --</option>
                  <option [value]="f.match.homeTeamId">{{ f.match.homeTeamName }}</option>
                  <option [value]="f.match.awayTeamId">{{ f.match.awayTeamName }}</option>
                  <option [value]="PENALTIES">Se decidió en penaltis →</option>
                </select>
              </div>

              <div class="resolve-field" *ngIf="f.scoreEtWinnerId === PENALTIES">
                <label>🥅 Ganador en los penaltis</label>
                <select [(ngModel)]="f.scorePenWinnerId">
                  <option value="">-- Seleccionar --</option>
                  <option [value]="f.match.homeTeamId">{{ f.match.homeTeamName }}</option>
                  <option [value]="f.match.awayTeamId">{{ f.match.awayTeamName }}</option>
                </select>
              </div>
            </ng-container>

            <div class="score-edit__footer">
              <span *ngIf="f.scoreSaved" class="resolve-ok">
                <ion-icon name="checkmark-circle"></ion-icon> Guardado
              </span>
              <button
                type="button"
                class="admin-btn admin-btn--ghost"
                [disabled]="f.scoreSaving"
                (click)="onSaveScore(f)">
                {{ f.scoreSaving ? 'Guardando...' : 'Guardar resultado' }}
              </button>
            </div>
          </div>

          <!-- Resolution form -->
          <div class="match-resolve-card__body">
            <div class="resolve-field">
              <label>Tarjetas totales <span style="font-weight:400;opacity:.6">(rojas cuentan como 2)</span></label>
              <input
                type="number"
                min="0"
                max="20"
                placeholder="0-20"
                [(ngModel)]="f.totalCards" />
            </div>

            <div class="resolve-field resolve-field--autocomplete">
              <label>MVP del partido</label>
              <input
                type="text"
                [placeholder]="f.loadingPlayers ? 'Cargando...' : 'Escribe nombre del jugador'"
                [(ngModel)]="f.motmSearch"
                (input)="f.motmShowSuggestions = true"
                (focus)="f.motmShowSuggestions = true"
                class="resolve-input" />
              @if (f.motmSearch && f.motmShowSuggestions) {
                <div class="autocomplete-list">
                  @for (p of filterPlayers(f); track p.id) {
                    <button type="button" class="autocomplete-item" (click)="selectMotm(f, p)">
                      <span class="autocomplete-name">{{ p.name }}</span>
                      <span class="autocomplete-team">{{ p.teamName }}</span>
                    </button>
                  }
                  <button type="button" class="autocomplete-item autocomplete-item--free"
                    (click)="selectMotmFreeText(f)">
                    <ion-icon name="create-outline"></ion-icon>
                    Usar "{{ f.motmSearch }}" como texto libre
                  </button>
                </div>
              }
              @if (f.motmPlayerId && !f.motmShowSuggestions) {
                <div class="motm-selected">
                  <ion-icon name="person-circle" class="text-sabios-accent"></ion-icon>
                  {{ motmDisplayName(f) }}
                  <button type="button" class="motm-clear" (click)="clearMotm(f)">
                    <ion-icon name="close-circle"></ion-icon>
                  </button>
                </div>
              }
            </div>

            <div class="resolve-field resolve-field--autocomplete">
              <label>Goleadores del partido</label>
              <input
                type="text"
                [placeholder]="f.loadingPlayers ? 'Cargando...' : 'Añade los jugadores que marcaron'"
                [(ngModel)]="f.scorerSearch"
                (input)="f.scorerShowSuggestions = true"
                (focus)="f.scorerShowSuggestions = true"
                class="resolve-input" />
              @if (f.scorerSearch && f.scorerShowSuggestions) {
                <div class="autocomplete-list">
                  @for (p of filterScorerPlayers(f); track p.id) {
                    <button type="button" class="autocomplete-item" (click)="addScorer(f, p)">
                      <span class="autocomplete-name">{{ p.name }}</span>
                      <span class="autocomplete-team">{{ p.teamName }}</span>
                    </button>
                  }
                </div>
              }
              @if (f.scorerPlayerIds.length) {
                <div class="scorer-chips">
                  @for (g of scorerGroups(f); track g.id) {
                    <span class="scorer-chip">
                      <button type="button" class="scorer-chip__step" (click)="removeGoal(f, g.id)" aria-label="Quitar un gol">
                        <ion-icon name="remove"></ion-icon>
                      </button>
                      {{ g.name }} <strong>×{{ g.count }}</strong>
                      <button type="button" class="scorer-chip__step" (click)="addGoal(f, g.id)" aria-label="Añadir un gol">
                        <ion-icon name="add"></ion-icon>
                      </button>
                    </span>
                  }
                </div>
                <p class="resolve-field__loading">Cada gol suma. Usa + para un doblete/triplete del mismo jugador.</p>
              } @else {
                <p class="resolve-field__loading">Sin goleadores (deja vacío para un 0-0).</p>
              }
            </div>

            <div class="resolve-field resolve-field--autocomplete">
              <label>Asistentes del partido</label>
              <input
                type="text"
                [placeholder]="f.loadingPlayers ? 'Cargando...' : 'Añade los jugadores que asistieron'"
                [(ngModel)]="f.assisterSearch"
                (input)="f.assisterShowSuggestions = true"
                (focus)="f.assisterShowSuggestions = true"
                class="resolve-input" />
              @if (f.assisterSearch && f.assisterShowSuggestions) {
                <div class="autocomplete-list">
                  @for (p of filterAssisterPlayers(f); track p.id) {
                    <button type="button" class="autocomplete-item" (click)="addAssister(f, p)">
                      <span class="autocomplete-name">{{ p.name }}</span>
                      <span class="autocomplete-team">{{ p.teamName }}</span>
                    </button>
                  }
                </div>
              }
              @if (f.assisterPlayerIds.length) {
                <div class="scorer-chips">
                  @for (g of assisterGroups(f); track g.id) {
                    <span class="scorer-chip">
                      <button type="button" class="scorer-chip__step" (click)="removeAssist(f, g.id)" aria-label="Quitar una asistencia">
                        <ion-icon name="remove"></ion-icon>
                      </button>
                      {{ g.name }} <strong>×{{ g.count }}</strong>
                      <button type="button" class="scorer-chip__step" (click)="addAssist(f, g.id)" aria-label="Añadir una asistencia">
                        <ion-icon name="add"></ion-icon>
                      </button>
                    </span>
                  }
                </div>
                <p class="resolve-field__loading">Cada asistencia suma. Usa + para varias asistencias del mismo jugador.</p>
              } @else {
                <p class="resolve-field__loading">Sin asistentes (deja vacío si no hubo asistencias).</p>
              }
            </div>
          </div>

          <!-- Footer -->
          <div class="match-resolve-card__footer">
            <span *ngIf="f.saved" class="resolve-ok">
              <ion-icon name="checkmark-circle"></ion-icon> Guardado
            </span>
            <button
              type="button"
              class="admin-btn admin-btn--primary"
              [disabled]="f.saving"
              (click)="onSaveMatch(f)">
              {{ f.saving ? 'Guardando...' : 'Guardar' }}
            </button>
          </div>
        </div>
      </div>
    </ng-container>

    <!-- =============== TAB: AWARDS =============== -->
    <ng-container *ngIf="activeTab === 'awards'">
      <div *ngIf="awardsBusy" class="admin-card admin-empty">Cargando premios...</div>

      <div class="admin-card awards-card" *ngIf="!awardsBusy">
        <h2 class="awards-card__title">Premios del Mundial 2026</h2>

        <div class="awards-grid">
          <div class="resolve-field">
            <label>Balón de Oro (MVP)</label>
            <select [(ngModel)]="awards.mvpPlayerId">
              <option value="">-- Seleccionar --</option>
              <option *ngFor="let p of allPlayers" [value]="p.id">
                {{ p.name }} ({{ getTeamName(p.teamId) }})
              </option>
            </select>
          </div>

          <div class="resolve-field">
            <label>Balón de Plata</label>
            <select [(ngModel)]="awards.silverBallPlayerId">
              <option value="">-- Seleccionar --</option>
              <option *ngFor="let p of allPlayers" [value]="p.id">
                {{ p.name }} ({{ getTeamName(p.teamId) }})
              </option>
            </select>
          </div>

          <div class="resolve-field">
            <label>Mejor jugador joven</label>
            <select [(ngModel)]="awards.bestYoungPlayerId">
              <option value="">-- Seleccionar --</option>
              <option *ngFor="let p of allPlayers" [value]="p.id">
                {{ p.name }} ({{ getTeamName(p.teamId) }})
              </option>
            </select>
          </div>

          <div class="resolve-field">
            <label>Guante de Oro</label>
            <select [(ngModel)]="awards.goldenGlovePlayerId">
              <option value="">-- Seleccionar --</option>
              <option *ngFor="let p of goalkeepers" [value]="p.id">
                {{ p.name }} ({{ getTeamName(p.teamId) }})
              </option>
            </select>
          </div>

          <div class="resolve-field">
            <label>Tercer puesto</label>
            <select [(ngModel)]="awards.thirdPlaceTeamId">
              <option value="">-- Seleccionar --</option>
              <option *ngFor="let t of allTeams" [value]="t.id">
                {{ t.name }}
              </option>
            </select>
          </div>
        </div>

        <h3 class="awards-card__subtitle">Respaldo manual (opcional)</h3>
        <p class="awards-card__hint awards-card__hint--tight">
          Normalmente se calculan solos desde las estadísticas de goleadores del feed.
          Rellena estos campos solo si el feed falla o quieres forzar el valor: lo que
          pongas aquí manda sobre lo derivado; si lo dejas vacío, se usa el feed.
        </p>
        <div class="awards-grid">
          <div class="resolve-field">
            <label>Bota de Oro (máximo goleador)</label>
            <select [(ngModel)]="awards.topScorerPlayerId">
              <option value="">-- Automático (feed) --</option>
              <option *ngFor="let p of allPlayers" [value]="p.id">
                {{ p.name }} ({{ getTeamName(p.teamId) }})
              </option>
            </select>
          </div>

          <div class="resolve-field">
            <label>Máximo asistente</label>
            <select [(ngModel)]="awards.topAssisterPlayerId">
              <option value="">-- Automático (feed) --</option>
              <option *ngFor="let p of allPlayers" [value]="p.id">
                {{ p.name }} ({{ getTeamName(p.teamId) }})
              </option>
            </select>
          </div>

          <div class="resolve-field">
            <label>Selección del pichichi</label>
            <select [(ngModel)]="awards.topScorerTeamId">
              <option value="">-- Automático (feed) --</option>
              <option *ngFor="let t of allTeams" [value]="t.id">
                {{ t.name }}
              </option>
            </select>
          </div>
        </div>

        <div class="awards-card__footer">
          <span *ngIf="awardsSaved && globalsScoredCount === null" class="resolve-ok">
            <ion-icon name="checkmark-circle"></ion-icon> Guardado
          </span>
          <span *ngIf="globalsScoredCount !== null" class="resolve-ok">
            <ion-icon name="checkmark-circle"></ion-icon>
            Guardado y puntuado ({{ globalsScoredCount }} predicciones)
          </span>
          <button
            type="button"
            class="admin-btn"
            [disabled]="awardsSaving || globalsScoring"
            (click)="onSaveAwards()">
            {{ awardsSaving ? 'Guardando...' : 'Guardar premios' }}
          </button>
          <button
            type="button"
            class="admin-btn admin-btn--primary"
            [disabled]="awardsSaving || globalsScoring"
            (click)="onScoreGlobals()">
            {{ globalsScoring ? 'Puntuando...' : 'Guardar y puntuar predicciones' }}
          </button>
        </div>
        <p class="awards-card__hint">
          «Guardar y puntuar» reparte los puntos de todas las predicciones globales
          (campeón, finalistas, semifinalistas, bota de oro, máx. asistente, MVP,
          guante de oro, etc.) a partir de los resultados y premios ya introducidos.
          Se puede pulsar de nuevo sin duplicar puntos según vayas resolviendo más partidos.
        </p>
      </div>
    </ng-container>

    <!-- =============== TAB: GROUPS =============== -->
    <ng-container *ngIf="activeTab === 'groups'">
      <div *ngIf="groupsBusy" class="admin-card admin-empty">Cargando grupos...</div>

      <div *ngIf="!groupsBusy && groupForms.length === 0" class="admin-card admin-empty">
        No hay equipos con grupo asignado todavía. Sincroniza el torneo primero.
      </div>

      <ng-container *ngIf="!groupsBusy && groupForms.length > 0">
        <p class="groups-hint">
          Introduce la clasificación real de cada grupo. El 1º y 2º puntúan la apuesta
          <strong>"1º y 2º del grupo"</strong>; el 3º puntúa la apuesta
          <strong>"3º del grupo"</strong> (solo ligas PRO/PLATINUM). Puedes guardar un
          grupo en cuanto termine — no hace falta esperar al resto.
        </p>

        <div class="groups-grid">
          <div class="group-resolve-card" *ngFor="let g of groupForms; trackBy: trackByGroupKey">
            <div class="group-resolve-card__header">
              <span class="group-badge">Grupo {{ g.groupKey }}</span>
              <span *ngIf="groupSavedKey === g.groupKey" class="resolve-ok">
                <ion-icon name="checkmark-circle"></ion-icon> Guardado
              </span>
            </div>

            <div class="resolve-field">
              <label>1º del grupo</label>
              <select [(ngModel)]="g.firstTeamId">
                <option value="">-- Seleccionar --</option>
                <option *ngFor="let t of g.teams" [value]="t.id">{{ t.name }}</option>
              </select>
            </div>

            <div class="resolve-field">
              <label>2º del grupo</label>
              <select [(ngModel)]="g.secondTeamId">
                <option value="">-- Seleccionar --</option>
                <option *ngFor="let t of g.teams" [value]="t.id">{{ t.name }}</option>
              </select>
            </div>

            <div class="resolve-field">
              <label>3º del grupo <span style="font-weight:400;opacity:.6">(opcional)</span></label>
              <select [(ngModel)]="g.thirdTeamId">
                <option value="">-- Seleccionar --</option>
                <option *ngFor="let t of g.teams" [value]="t.id">{{ t.name }}</option>
              </select>
            </div>

            <div class="group-resolve-card__footer">
              <button
                type="button"
                class="admin-btn admin-btn--ghost"
                [disabled]="groupsSaving || !canSaveGroup(g)"
                (click)="onSaveGroup(g)">
                Guardar grupo {{ g.groupKey }}
              </button>
            </div>
          </div>
        </div>

        <div class="groups-actions">
          <span *ngIf="groupsResult" class="resolve-ok">
            <ion-icon name="checkmark-circle"></ion-icon>
            {{ groupsResult.scored }} predicciones puntuadas
          </span>
          <button
            type="button"
            class="admin-btn admin-btn--primary"
            [disabled]="groupsSaving || !anyGroupReady()"
            (click)="onSaveAllGroups()">
            {{ groupsSaving ? 'Guardando...' : 'Guardar y puntuar todos' }}
          </button>
        </div>
      </ng-container>
    </ng-container>
  `,
  styleUrls: ['../shared/admin-table.styles.css'],
  styles: [`
    /* Tab strip */
    .tab-strip {
      display: flex;
      gap: 4px;
      margin-bottom: 18px;
    }
    .tab-strip__btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 10px 18px;
      border-radius: 10px;
      font-weight: 700;
      font-size: 14px;
      color: #64748b;
      background: rgba(15, 23, 42, 0.04);
      cursor: pointer;
      transition: all 160ms;
    }
    .tab-strip__btn:hover { background: rgba(15, 23, 42, 0.08); }
    .tab-strip__btn--active {
      background: linear-gradient(135deg, #f4c95d, #d6a52e);
      color: #0b1d3a;
      box-shadow: 0 4px 12px rgba(244, 201, 93, 0.3);
    }
    :host-context(.dark) .tab-strip__btn {
      background: rgba(255, 255, 255, 0.06);
      color: #94a3b8;
    }
    :host-context(.dark) .tab-strip__btn--active {
      background: linear-gradient(135deg, #f4c95d, #d6a52e);
      color: #0b1d3a;
    }
    .tab-strip__badge {
      background: rgba(239, 68, 68, 0.18);
      color: #dc2626;
      font-size: 11px;
      font-weight: 800;
      padding: 1px 7px;
      border-radius: 99px;
    }

    /* Match source toggle (pending vs all finished) */
    .match-source-toggle {
      display: inline-flex;
      gap: 2px;
      padding: 3px;
      margin-bottom: 16px;
      border-radius: 12px;
      background: rgba(15, 23, 42, 0.05);
    }
    :host-context(.dark) .match-source-toggle { background: rgba(255, 255, 255, 0.06); }
    .match-source-toggle__btn {
      padding: 7px 16px;
      border: none;
      border-radius: 9px;
      background: transparent;
      font-size: 13px;
      font-weight: 700;
      color: #64748b;
      cursor: pointer;
      transition: all 140ms;
    }
    .match-source-toggle__btn--active {
      background: #fff;
      color: #0b1d3a;
      box-shadow: 0 2px 6px rgba(15, 23, 42, 0.1);
    }
    :host-context(.dark) .match-source-toggle__btn { color: #94a3b8; }
    :host-context(.dark) .match-source-toggle__btn--active {
      background: #334155;
      color: #f1f5f9;
    }

    /* Match card grid */
    .match-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(380px, 1fr));
      gap: 14px;
    }
    @media (max-width: 520px) {
      .match-grid { grid-template-columns: 1fr; }
    }

    .match-resolve-card {
      background: #fff;
      border-radius: 14px;
      box-shadow: 0 6px 18px rgba(15, 23, 42, 0.06);
      overflow: hidden;
    }
    :host-context(.dark) .match-resolve-card {
      background: #1e293b;
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.3);
    }

    .match-resolve-card__header {
      padding: 14px 16px 10px;
      border-bottom: 1px solid #f1f5f9;
    }
    :host-context(.dark) .match-resolve-card__header { border-bottom-color: #334155; }

    .match-resolve-card__teams {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
    }
    .match-resolve-card__team {
      font-weight: 700;
      font-size: 15px;
      color: #0b1d3a;
    }
    :host-context(.dark) .match-resolve-card__team { color: #e2e8f0; }
    .match-resolve-card__score {
      font-family: var(--sabios-font-display, inherit);
      font-weight: 900;
      font-size: 22px;
      color: #0b1d3a;
      letter-spacing: -0.02em;
    }
    :host-context(.dark) .match-resolve-card__score { color: #f4c95d; }

    .match-resolve-card__meta {
      text-align: center;
      font-size: 12px;
      color: #94a3b8;
      margin-top: 4px;
    }
    .match-comp-badge {
      display: inline-block;
      padding: 1px 8px;
      border-radius: 999px;
      font-weight: 800;
      font-size: 11px;
      background: rgba(244, 201, 93, 0.25);
      color: #92400e;
    }
    :host-context(.dark) .match-comp-badge { color: #f4c95d; }

    .match-resolve-card__body {
      padding: 14px 16px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .match-resolve-card__footer {
      padding: 10px 16px 14px;
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 10px;
    }

    /* Shared field styles */
    .resolve-field {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .resolve-field label {
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #475569;
    }
    :host-context(.dark) .resolve-field label { color: #94a3b8; }

    .resolve-field input,
    .resolve-field select {
      padding: 10px 12px;
      border-radius: 10px;
      border: 1px solid #e2e8f0;
      background: #fff;
      font-size: 14px;
      font-weight: 600;
      color: #0b1d3a;
      outline: none;
    }
    .resolve-field input:focus,
    .resolve-field select:focus {
      border-color: #f4c95d;
      box-shadow: 0 0 0 3px rgba(244, 201, 93, 0.25);
    }
    :host-context(.dark) .resolve-field input,
    :host-context(.dark) .resolve-field select {
      background: #0f172a;
      border-color: #334155;
      color: #e2e8f0;
    }
    .resolve-field__loading {
      font-size: 12px;
      color: #94a3b8;
      padding: 8px 0;
    }
    .resolve-field--autocomplete { position: relative; }
    .autocomplete-list {
      position: absolute; top: 100%; left: 0; right: 0; z-index: 50;
      max-height: 220px; overflow-y: auto;
      background: #fff; border: 1px solid #e2e8f0; border-radius: 10px;
      box-shadow: 0 8px 24px rgba(0,0,0,0.12); margin-top: 4px;
    }
    :host-context(.dark) .autocomplete-list { background: #1e293b; border-color: #334155; }
    .autocomplete-item {
      display: flex; align-items: center; justify-content: space-between;
      width: 100%; padding: 10px 14px; border: none; background: none;
      cursor: pointer; text-align: left; border-bottom: 1px solid #f1f5f9;
    }
    .autocomplete-item:hover { background: #f8fafc; }
    :host-context(.dark) .autocomplete-item { border-bottom-color: #334155; }
    :host-context(.dark) .autocomplete-item:hover { background: #0f172a; }
    .autocomplete-item--free {
      color: #64748b; font-style: italic; gap: 6px; justify-content: flex-start;
    }
    .autocomplete-name { font-weight: 700; font-size: 14px; color: #0b1d3a; }
    :host-context(.dark) .autocomplete-name { color: #f1f5f9; }
    .autocomplete-team { font-size: 12px; color: #94a3b8; }
    .motm-selected {
      display: flex; align-items: center; gap: 8px; margin-top: 6px;
      padding: 8px 12px; border-radius: 10px; background: #f0fdf4;
      font-weight: 600; font-size: 14px; color: #15803d;
    }
    :host-context(.dark) .motm-selected { background: #052e16; color: #4ade80; }
    .motm-clear { background: none; border: none; color: #94a3b8; cursor: pointer; font-size: 18px; margin-left: auto; }

    .scorer-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
    .scorer-chip {
      display: inline-flex; align-items: center; gap: 4px;
      padding: 5px 8px 5px 10px; border-radius: 999px;
      background: #eef2ff; color: #3730a3; font-weight: 700; font-size: 13px;
    }
    :host-context(.dark) .scorer-chip { background: #1e1b4b; color: #c7d2fe; }
    .scorer-chip__remove {
      background: none; border: none; cursor: pointer; color: inherit;
      display: inline-flex; align-items: center; font-size: 15px; opacity: 0.7;
    }
    .scorer-chip__remove:hover { opacity: 1; }
    .scorer-chip__step {
      background: rgba(55, 48, 163, 0.12); border: none; cursor: pointer; color: inherit;
      display: inline-flex; align-items: center; justify-content: center;
      width: 20px; height: 20px; border-radius: 999px; font-size: 14px; opacity: 0.85;
    }
    .scorer-chip__step:hover { opacity: 1; }
    :host-context(.dark) .scorer-chip__step { background: rgba(199, 210, 254, 0.18); }

    .resolve-ok {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      color: #15803d;
      font-size: 13px;
      font-weight: 700;
    }

    /* Score correction */
    .score-edit {
      padding: 12px 16px;
      border-bottom: 1px solid #f1f5f9;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    :host-context(.dark) .score-edit { border-bottom-color: #334155; }
    .score-edit__title {
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #475569;
    }
    :host-context(.dark) .score-edit__title { color: #94a3b8; }
    .score-edit__hint {
      margin: 0;
      font-size: 12px;
      color: #94a3b8;
    }
    /* Persisted result_duration badge (knockout resolution state) */
    .res-badge {
      align-self: flex-start;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 700;
      background: rgba(100, 116, 139, 0.12);
      color: #475569;
    }
    :host-context(.dark) .res-badge { background: rgba(148, 163, 184, 0.16); color: #cbd5e1; }
    .res-badge__label { font-weight: 600; opacity: 0.65; }
    .res-badge--ok { background: rgba(34, 197, 94, 0.15); color: #15803d; }
    :host-context(.dark) .res-badge--ok { background: rgba(34, 197, 94, 0.22); color: #4ade80; }
    .res-badge--warn { background: rgba(245, 158, 11, 0.18); color: #b45309; }
    :host-context(.dark) .res-badge--warn { background: rgba(245, 158, 11, 0.24); color: #fbbf24; }
    .score-edit__row {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
    }
    .score-edit__row input {
      width: 64px;
      text-align: center;
      padding: 10px 8px;
      border-radius: 10px;
      border: 1px solid #e2e8f0;
      background: #fff;
      font-size: 18px;
      font-weight: 800;
      color: #0b1d3a;
      outline: none;
    }
    .score-edit__row input:focus {
      border-color: #f4c95d;
      box-shadow: 0 0 0 3px rgba(244, 201, 93, 0.25);
    }
    :host-context(.dark) .score-edit__row input {
      background: #0f172a;
      border-color: #334155;
      color: #e2e8f0;
    }
    .score-edit__sep {
      font-size: 20px;
      font-weight: 900;
      color: #94a3b8;
    }
    .score-edit__footer {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 10px;
    }

    /* Awards */
    .awards-card {
      padding: 20px;
    }
    .awards-card__title {
      font-family: var(--sabios-font-display, inherit);
      font-weight: 800;
      font-size: 20px;
      margin: 0 0 18px;
      color: #0b1d3a;
    }
    :host-context(.dark) .awards-card__title { color: #e2e8f0; }

    .awards-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: 14px;
    }

    .awards-card__footer {
      margin-top: 18px;
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 10px;
      flex-wrap: wrap;
    }

    .awards-card__hint {
      margin: 12px 0 0;
      font-size: 0.82rem;
      line-height: 1.4;
      color: #64748b;
    }
    :host-context(.dark) .awards-card__hint { color: #94a3b8; }

    .awards-card__subtitle {
      margin: 24px 0 4px;
      font-size: 0.95rem;
      font-weight: 600;
      color: #0b1d3a;
    }
    :host-context(.dark) .awards-card__subtitle { color: #e2e8f0; }
    .awards-card__hint--tight { margin: 0 0 12px; }

    .admin-card { background: #fff; border-radius: 14px; box-shadow: 0 6px 18px rgba(15,23,42,0.06); }
    :host-context(.dark) .admin-card { background: #1e293b; }
    .admin-empty { padding: 26px 14px; text-align: center; color: #64748b; }

    /* Groups standings */
    .groups-hint {
      font-size: 13px;
      color: #64748b;
      margin: 0 0 16px;
      line-height: 1.5;
    }
    :host-context(.dark) .groups-hint { color: #94a3b8; }
    .groups-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
      gap: 14px;
    }
    .group-resolve-card {
      background: #fff;
      border-radius: 14px;
      box-shadow: 0 6px 18px rgba(15, 23, 42, 0.06);
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    :host-context(.dark) .group-resolve-card {
      background: #1e293b;
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.3);
    }
    .group-resolve-card__header {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .group-badge {
      font-family: var(--sabios-font-display, inherit);
      font-weight: 900;
      font-size: 16px;
      color: #0b1d3a;
    }
    :host-context(.dark) .group-badge { color: #f4c95d; }
    .group-resolve-card__footer {
      display: flex;
      justify-content: flex-end;
    }
    .groups-actions {
      margin-top: 18px;
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 12px;
    }
  `],
})
export class AdminResolveMatchesPage extends BasePage implements OnInit {
  private readonly admin = inject(AdminApi);
  private readonly tournamentApi = inject(TournamentApi);
  private readonly teamStore = inject(TeamStore);
  private readonly playerStore = inject(PlayerStore);

  /** Sentinel value for the prórroga picker meaning "decided on penalties". */
  protected readonly PENALTIES = '__penalties__';

  public activeTab: Tab = 'matches';
  public busy = true;
  public forms: MatchForm[] = [];

  protected readonly competitionLabel = competitionLabel;

  /** Which list feeds the matches tab: still-pending vs every finished match. */
  public matchSource: MatchSource = 'pending';

  // Awards tab
  public awardsBusy = false;
  public awardsSaving = false;
  public awardsSaved = false;
  public globalsScoring = false;
  public globalsScoredCount: number | null = null;
  public awards: TournamentAwardRow = {
    mvpPlayerId: '',
    silverBallPlayerId: '',
    bestYoungPlayerId: '',
    goldenGlovePlayerId: '',
    thirdPlaceTeamId: '',
    topScorerPlayerId: '',
    topAssisterPlayerId: '',
    topScorerTeamId: '',
  };

  // Cached lookups for the awards tab
  public allPlayers: Player[] = [];
  public goalkeepers: Player[] = [];
  public allTeams: Team[] = [];
  private teamMap = new Map<string, string>();

  // Groups tab
  public groupsBusy = false;
  public groupsSaving = false;
  public groupForms: GroupStandingForm[] = [];
  /** Group key whose single-group save just succeeded (for the inline check). */
  public groupSavedKey: string | null = null;
  public groupsResult: { scored: number } | null = null;

  public ngOnInit(): void {
    defer(async () => this.loadMatches());
  }

  protected async onRefresh(): Promise<void> {
    if (this.activeTab === 'matches') {
      await this.loadMatches();
    } else if (this.activeTab === 'awards') {
      await this.loadAwards();
    } else {
      await this.loadGroups();
    }
  }

  protected switchToAwards(): void {
    this.activeTab = 'awards';
    if (!this.awards.tournamentId) {
      defer(async () => this.loadAwards());
    }
  }

  protected switchToGroups(): void {
    this.activeTab = 'groups';
    if (this.groupForms.length === 0) {
      defer(async () => this.loadGroups());
    }
  }

  protected trackByMatchId(_idx: number, f: MatchForm): string {
    return f.match.id;
  }

  protected getTeamName(teamId: string): string {
    return this.teamMap.get(teamId) ?? '?';
  }

  // --- Match resolution -------------------------------------------------------

  protected filterPlayers(f: MatchForm): MatchPlayerOption[] {
    const q = (f.motmSearch || '').toLowerCase().trim();
    if (!q) return f.players.slice(0, 10);
    return f.players.filter((p) =>
      p.name.toLowerCase().includes(q) || (p.teamName || '').toLowerCase().includes(q),
    ).slice(0, 10);
  }

  protected selectMotm(f: MatchForm, p: MatchPlayerOption): void {
    f.motmPlayerId = p.id;
    f.motmSearch = p.name;
    f.motmShowSuggestions = false;
    this.cdr.markForCheck();
  }

  protected selectMotmFreeText(f: MatchForm): void {
    f.motmPlayerId = f.motmSearch;
    f.motmShowSuggestions = false;
    this.cdr.markForCheck();
  }

  protected clearMotm(f: MatchForm): void {
    f.motmPlayerId = '';
    f.motmSearch = '';
    f.motmShowSuggestions = false;
    this.cdr.markForCheck();
  }

  protected motmDisplayName(f: MatchForm): string {
    const found = f.players.find((p) => p.id === f.motmPlayerId);
    return found ? `${found.name} (${found.teamName})` : f.motmPlayerId;
  }

  // --- Goalscorers (multi-select) --------------------------------------------

  protected filterScorerPlayers(f: MatchForm): MatchPlayerOption[] {
    // Players stay selectable even after being added — a brace/hat-trick is
    // represented by adding the same player once per goal.
    const q = (f.scorerSearch || '').toLowerCase().trim();
    if (!q) return f.players.slice(0, 10);
    return f.players.filter((p) =>
      p.name.toLowerCase().includes(q) || (p.teamName || '').toLowerCase().includes(q),
    ).slice(0, 10);
  }

  protected addScorer(f: MatchForm, p: MatchPlayerOption): void {
    // Append (no dedupe): each entry is one goal, so scoring pays 3 pts per goal.
    f.scorerPlayerIds = [...f.scorerPlayerIds, p.id];
    f.scorerSearch = '';
    f.scorerShowSuggestions = false;
    this.cdr.markForCheck();
  }

  /** Goalscorers grouped by player with their goal count (e.g. Messi ×2). */
  protected scorerGroups(f: MatchForm): { id: string; name: string; count: number }[] {
    const counts = new Map<string, number>();
    for (const id of f.scorerPlayerIds) counts.set(id, (counts.get(id) ?? 0) + 1);
    return [...counts.entries()].map(([id, count]) => ({ id, name: this.scorerName(f, id), count }));
  }

  protected addGoal(f: MatchForm, id: string): void {
    f.scorerPlayerIds = [...f.scorerPlayerIds, id];
    this.cdr.markForCheck();
  }

  /** Removes a single goal (one entry) for the player. */
  protected removeGoal(f: MatchForm, id: string): void {
    const i = f.scorerPlayerIds.indexOf(id);
    if (i < 0) return;
    const next = [...f.scorerPlayerIds];
    next.splice(i, 1);
    f.scorerPlayerIds = next;
    this.cdr.markForCheck();
  }

  protected scorerName(f: MatchForm, id: string): string {
    const found = f.players.find((p) => p.id === id);
    return found ? found.name : id;
  }

  // --- Assisters (multi-select) ----------------------------------------------

  protected filterAssisterPlayers(f: MatchForm): MatchPlayerOption[] {
    // Players stay selectable even after being added — multiple assists are
    // represented by adding the same player once per assist.
    const q = (f.assisterSearch || '').toLowerCase().trim();
    if (!q) return f.players.slice(0, 10);
    return f.players.filter((p) =>
      p.name.toLowerCase().includes(q) || (p.teamName || '').toLowerCase().includes(q),
    ).slice(0, 10);
  }

  protected addAssister(f: MatchForm, p: MatchPlayerOption): void {
    // Append (no dedupe): each entry is one assist.
    f.assisterPlayerIds = [...f.assisterPlayerIds, p.id];
    f.assisterSearch = '';
    f.assisterShowSuggestions = false;
    this.cdr.markForCheck();
  }

  /** Assisters grouped by player with their assist count (e.g. Messi ×2). */
  protected assisterGroups(f: MatchForm): { id: string; name: string; count: number }[] {
    const counts = new Map<string, number>();
    for (const id of f.assisterPlayerIds) counts.set(id, (counts.get(id) ?? 0) + 1);
    return [...counts.entries()].map(([id, count]) => ({ id, name: this.assisterName(f, id), count }));
  }

  protected addAssist(f: MatchForm, id: string): void {
    f.assisterPlayerIds = [...f.assisterPlayerIds, id];
    this.cdr.markForCheck();
  }

  /** Removes a single assist (one entry) for the player. */
  protected removeAssist(f: MatchForm, id: string): void {
    const i = f.assisterPlayerIds.indexOf(id);
    if (i < 0) return;
    const next = [...f.assisterPlayerIds];
    next.splice(i, 1);
    f.assisterPlayerIds = next;
    this.cdr.markForCheck();
  }

  protected assisterName(f: MatchForm, id: string): string {
    const found = f.players.find((p) => p.id === id);
    return found ? found.name : id;
  }

  // --- Score correction -------------------------------------------------------

  /**
   * Persisted resolution state of a knockout match (what's actually stored, not
   * the form inputs). Drives the "Guardado:" badge so the admin can confirm the
   * result_duration is correct — a 90' draw that still reads "regular"/"sin fijar"
   * means the prórroga/penaltis points were NOT awarded yet.
   */
  protected resolutionBadge(f: MatchForm): { text: string; tone: 'ok' | 'warn' | 'muted' } | null {
    if (f.match.stage === 'group') return null;
    const winnerName =
      f.match.winnerTeamId === f.match.homeTeamId ? f.match.homeTeamName :
      f.match.winnerTeamId === f.match.awayTeamId ? f.match.awayTeamName : null;
    const suffix = winnerName ? ` · gana ${winnerName}` : '';
    const draw = f.match.homeGoals != null && f.match.awayGoals != null
      && f.match.homeGoals === f.match.awayGoals;
    switch (f.match.resultDuration) {
      case 'penalty_shootout': return { text: `🥅 Penaltis${suffix}`, tone: 'ok' };
      case 'extra_time':       return { text: `⏱️ Prórroga${suffix}`, tone: 'ok' };
      case 'regular':
        return draw
          ? { text: '⚠️ Marcado 90 min pero hay empate — revisar', tone: 'warn' }
          : { text: `90 min${suffix}`, tone: 'muted' };
      default:
        return draw
          ? { text: '⚠️ Desempate sin fijar (prórroga/penaltis sin puntuar)', tone: 'warn' }
          : { text: 'Sin fijar', tone: 'muted' };
    }
  }

  /**
   * Knockout match level on the 90-minute score: the tie was settled in extra
   * time or on penalties, so the admin must pick who advanced and how.
   */
  protected needsWinnerPicker(f: MatchForm): boolean {
    const knockout = f.match.stage !== 'group';
    const draw = f.scoreHome != null && f.scoreAway != null && f.scoreHome === f.scoreAway;
    return knockout && draw;
  }

  /**
   * Maps the two tie-break pickers to the backend (duration, winnerTeamId) pair.
   * Only relevant for a knockout level on the 90-minute score:
   *  - a prórroga winner chosen → duration 'extra_time'
   *  - "se decidió en penaltis" + a penalty winner → duration 'penalty_shootout'
   */
  private resolveTie(f: MatchForm): { duration?: string; winnerTeamId?: string } {
    if (!this.needsWinnerPicker(f)) return {};
    if (f.scoreEtWinnerId === this.PENALTIES) {
      return { duration: 'penalty_shootout', winnerTeamId: f.scorePenWinnerId || undefined };
    }
    if (f.scoreEtWinnerId) {
      return { duration: 'extra_time', winnerTeamId: f.scoreEtWinnerId };
    }
    return {};
  }

  protected async onSaveScore(f: MatchForm): Promise<void> {
    if (f.scoreHome == null || f.scoreAway == null) {
      await this.alert.show({
        header: 'Error',
        message: 'Introduce ambos marcadores.',
        buttons: ['OK'],
      });
      return;
    }
    const tie = this.resolveTie(f);
    if (this.needsWinnerPicker(f) && !tie.winnerTeamId) {
      await this.alert.show({
        header: 'Error',
        message: 'Empate a 90 min: elige el ganador en la prórroga o, si se decidió en penaltis, el ganador de los penaltis.',
        buttons: ['OK'],
      });
      return;
    }
    f.scoreSaving = true;
    f.scoreSaved = false;
    this.cdr.markForCheck();
    try {
      await this.admin.correctMatchScore(
        f.match.id,
        f.scoreHome,
        f.scoreAway,
        tie.winnerTeamId,
        tie.duration,
      );
      // Reflect the saved score + resolution in the card immediately so the
      // "Guardado:" badge flips to the persisted state without a reload. Mirror
      // the backend's correctScore logic exactly.
      f.match.homeGoals = f.scoreHome;
      f.match.awayGoals = f.scoreAway;
      if (f.match.stage !== 'group') {
        if (f.scoreHome === f.scoreAway) {
          f.match.resultDuration = tie.duration ?? null;
          f.match.winnerTeamId = tie.winnerTeamId ?? null;
        } else {
          f.match.resultDuration = 'regular';
          f.match.winnerTeamId = f.scoreHome > f.scoreAway ? f.match.homeTeamId : f.match.awayTeamId;
        }
      }
      f.scoreSaved = true;
      await this.toast.show('Resultado guardado', 'success');
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    } finally {
      f.scoreSaving = false;
      this.cdr.markForCheck();
    }
  }

  protected async onSaveMatch(f: MatchForm): Promise<void> {
    f.saving = true;
    f.saved = false;
    this.cdr.markForCheck();
    try {
      await this.admin.resolveMatch(f.match.id, {
        totalCards: f.totalCards,
        motmPlayerId: f.motmPlayerId || null,
        scorerPlayerIds: f.scorerPlayerIds,
        assisterPlayerIds: f.assisterPlayerIds,
      });
      f.saved = true;
      // In the "pending" list a resolved match no longer belongs, so drop it
      // after a short confirmation delay. In the "all finished" list the match
      // isn't pending — keep it visible with its "Guardado" confirmation.
      if (this.matchSource === 'pending') {
        setTimeout(() => {
          this.forms = this.forms.filter((item) => item.match.id !== f.match.id);
          this.cdr.markForCheck();
        }, 1500);
      }
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    } finally {
      f.saving = false;
      this.cdr.markForCheck();
    }
  }

  /** Reloads the matches tab from the source the admin currently has selected. */
  protected async switchMatchSource(source: MatchSource): Promise<void> {
    if (this.matchSource === source && !this.busy) return;
    this.matchSource = source;
    await this.loadMatches();
  }

  /** Pre-fills the prórroga picker from a match's saved tie-break, if any. */
  private etPickerFromMatch(m: PendingResolutionMatch): string {
    if (m.resultDuration === 'penalty_shootout') return this.PENALTIES;
    if (m.resultDuration === 'extra_time') return m.winnerTeamId ?? '';
    return '';
  }

  /** Builds a fresh {@link MatchForm} for a match (shared by both lists). */
  private toMatchForm(m: PendingResolutionMatch): MatchForm {
    return {
      match: m,
      scoreHome: m.homeGoals ?? null,
      scoreAway: m.awayGoals ?? null,
      scoreEtWinnerId: this.etPickerFromMatch(m),
      scorePenWinnerId: m.resultDuration === 'penalty_shootout' ? (m.winnerTeamId ?? '') : '',
      scoreSaving: false,
      scoreSaved: false,
      totalCards: m.totalCards ?? null,
      motmPlayerId: m.motmPlayerId ?? '',
      motmSearch: '',
      motmShowSuggestions: false,
      scorerPlayerIds: m.scorerPlayerIds ? [...m.scorerPlayerIds] : [],
      scorerSearch: '',
      scorerShowSuggestions: false,
      assisterPlayerIds: m.assisterPlayerIds ? [...m.assisterPlayerIds] : [],
      assisterSearch: '',
      assisterShowSuggestions: false,
      players: [],
      loadingPlayers: true,
      saving: false,
      saved: false,
    };
  }

  private async loadMatches(): Promise<void> {
    this.busy = true;
    this.cdr.markForCheck();
    try {
      const matches = this.matchSource === 'finished'
        ? await this.admin.finishedMatches()
        : await this.admin.pendingResolutionMatches();
      this.forms = matches.map((m) => this.toMatchForm(m));
      // Load players for each match in parallel
      await Promise.all(this.forms.map((f) => this.loadPlayersForMatch(f)));
    } finally {
      this.busy = false;
      this.cdr.markForCheck();
    }
  }

  private async loadPlayersForMatch(f: MatchForm): Promise<void> {
    try {
      f.players = await this.admin.matchPlayers(f.match.id);
    } catch {
      f.players = [];
    } finally {
      f.loadingPlayers = false;
      this.cdr.markForCheck();
    }
  }

  // --- Awards -----------------------------------------------------------------

  protected async onSaveAwards(): Promise<void> {
    this.awardsSaving = true;
    this.awardsSaved = false;
    this.cdr.markForCheck();
    try {
      await this.admin.saveTournamentAwards({
        mvpPlayerId: this.awards.mvpPlayerId || undefined,
        silverBallPlayerId: this.awards.silverBallPlayerId || undefined,
        bestYoungPlayerId: this.awards.bestYoungPlayerId || undefined,
        goldenGlovePlayerId: this.awards.goldenGlovePlayerId || undefined,
        thirdPlaceTeamId: this.awards.thirdPlaceTeamId || undefined,
        topScorerPlayerId: this.awards.topScorerPlayerId || undefined,
        topAssisterPlayerId: this.awards.topAssisterPlayerId || undefined,
        topScorerTeamId: this.awards.topScorerTeamId || undefined,
      });
      this.awardsSaved = true;
      this.globalsScoredCount = null;
      await this.toast.show('Premios guardados', 'success');
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    } finally {
      this.awardsSaving = false;
      this.cdr.markForCheck();
    }
  }

  /**
   * Persists the jury awards, then triggers the idempotent global-scoring pass
   * so every tournament-wide prediction (winner, finalists, semifinalists, top
   * scorer / assister, final score, MVP, Golden Glove, Silver Ball, best young,
   * third place) is (re)scored from the current results. Safe to press again as
   * more matches get resolved.
   */
  protected async onScoreGlobals(): Promise<void> {
    this.globalsScoring = true;
    this.awardsSaved = false;
    this.globalsScoredCount = null;
    this.cdr.markForCheck();
    try {
      await this.admin.saveTournamentAwards({
        mvpPlayerId: this.awards.mvpPlayerId || undefined,
        silverBallPlayerId: this.awards.silverBallPlayerId || undefined,
        bestYoungPlayerId: this.awards.bestYoungPlayerId || undefined,
        goldenGlovePlayerId: this.awards.goldenGlovePlayerId || undefined,
        thirdPlaceTeamId: this.awards.thirdPlaceTeamId || undefined,
        topScorerPlayerId: this.awards.topScorerPlayerId || undefined,
        topAssisterPlayerId: this.awards.topAssisterPlayerId || undefined,
        topScorerTeamId: this.awards.topScorerTeamId || undefined,
      });
      const res = await this.admin.scoreTournamentGlobals();
      this.globalsScoredCount = res.scored;
      await this.toast.show(`Predicciones globales puntuadas (${res.scored})`, 'success');
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    } finally {
      this.globalsScoring = false;
      this.cdr.markForCheck();
    }
  }

  private async loadAwards(): Promise<void> {
    this.awardsBusy = true;
    this.cdr.markForCheck();
    try {
      // Load awards, players and teams in parallel
      const [awardsData] = await Promise.all([
        this.admin.getTournamentAwards(),
      ]);

      this.awards = {
        tournamentId: awardsData.tournamentId ?? '',
        mvpPlayerId: awardsData.mvpPlayerId ?? '',
        silverBallPlayerId: awardsData.silverBallPlayerId ?? '',
        bestYoungPlayerId: awardsData.bestYoungPlayerId ?? '',
        goldenGlovePlayerId: awardsData.goldenGlovePlayerId ?? '',
        thirdPlaceTeamId: awardsData.thirdPlaceTeamId ?? '',
        topScorerPlayerId: awardsData.topScorerPlayerId ?? '',
        topAssisterPlayerId: awardsData.topAssisterPlayerId ?? '',
        topScorerTeamId: awardsData.topScorerTeamId ?? '',
      };

      // Use store snapshots for player/team dropdowns
      this.allPlayers = (await firstValueFrom(this.playerStore.players$))
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name));
      this.goalkeepers = this.allPlayers.filter(
        (p) => p.position?.toLowerCase().includes('goalkeeper'),
      );
      // If no goalkeepers found in data, show all players as fallback
      if (this.goalkeepers.length === 0) {
        this.goalkeepers = this.allPlayers;
      }

      this.allTeams = (await firstValueFrom(this.teamStore.teams$))
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name));

      this.teamMap = new Map(this.allTeams.map((t) => [t.id, t.name]));
    } finally {
      this.awardsBusy = false;
      this.cdr.markForCheck();
    }
  }

  // --- Groups -----------------------------------------------------------------

  protected trackByGroupKey(_idx: number, g: GroupStandingForm): string {
    return g.groupKey;
  }

  /** A group is submittable once a distinct 1st and 2nd are picked (3rd optional). */
  protected canSaveGroup(g: GroupStandingForm): boolean {
    if (!g.firstTeamId || !g.secondTeamId) return false;
    const ids = [g.firstTeamId, g.secondTeamId, g.thirdTeamId].filter(Boolean);
    return new Set(ids).size === ids.length;
  }

  protected anyGroupReady(): boolean {
    return this.groupForms.some((g) => this.canSaveGroup(g));
  }

  private toInput(g: GroupStandingForm): GroupStandingInput {
    return {
      groupKey: g.groupKey,
      firstTeamId: g.firstTeamId,
      secondTeamId: g.secondTeamId,
      thirdTeamId: g.thirdTeamId || undefined,
    };
  }

  protected async onSaveGroup(g: GroupStandingForm): Promise<void> {
    if (!this.canSaveGroup(g)) {
      await this.alert.show({
        header: 'Datos incompletos',
        message: 'Selecciona un 1º y un 2º distintos (el 3º es opcional).',
        buttons: ['OK'],
      });
      return;
    }
    await this.submitGroups([this.toInput(g)], g.groupKey);
  }

  protected async onSaveAllGroups(): Promise<void> {
    const ready = this.groupForms.filter((g) => this.canSaveGroup(g));
    if (ready.length === 0) return;
    await this.submitGroups(ready.map((g) => this.toInput(g)), null);
  }

  private async submitGroups(inputs: GroupStandingInput[], savedKey: string | null): Promise<void> {
    this.groupsSaving = true;
    this.groupsResult = null;
    this.cdr.markForCheck();
    try {
      const res = await this.admin.scoreGroupStandings(inputs);
      this.groupSavedKey = savedKey;
      this.groupsResult = { scored: res.scored };
      const suffix = res.failed > 0 ? ` · ${res.failed} omitidas` : '';
      await this.toast.show(`${res.scored} predicciones puntuadas${suffix}`, 'success');
    } catch (err) {
      await this.alert.show({ header: 'Error', message: defaultError(err), buttons: ['OK'] });
    } finally {
      this.groupsSaving = false;
      this.cdr.markForCheck();
    }
  }

  private async loadGroups(): Promise<void> {
    this.groupsBusy = true;
    this.groupSavedKey = null;
    this.groupsResult = null;
    this.cdr.markForCheck();
    try {
      // Make sure the team store is hydrated before grouping.
      try {
        await this.tournamentApi.fetchTeams();
      } catch {
        // Fall back to whatever the store already holds.
      }
      const teams = (await firstValueFrom(this.teamStore.teams$))
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name));

      const byGroup = new Map<string, Team[]>();
      for (const t of teams) {
        const key = (t.groupKey || '').trim().toUpperCase();
        if (!key) continue;
        (byGroup.get(key) ?? byGroup.set(key, []).get(key)!).push(t);
      }

      this.groupForms = [...byGroup.keys()].sort().map((key) => ({
        groupKey: key,
        teams: byGroup.get(key)!,
        firstTeamId: '',
        secondTeamId: '',
        thirdTeamId: '',
      }));
    } finally {
      this.groupsBusy = false;
      this.cdr.markForCheck();
    }
  }
}
