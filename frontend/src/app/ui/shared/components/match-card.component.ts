import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { LockedTagComponent } from './locked-tag.component';
import { LiveDotComponent } from './live-dot.component';
import { FlagPipe } from './flag.pipe';
import { TeamNamePipe } from './team-name.pipe';
import { serverTime, parseServerDate } from '@domain/function/date.helper';

// TODO(merge): Real models from sibling agent at `@domain/model/tournament/*`.
interface TeamLike { id?: string; code?: string; name?: string; crestUrl?: string }
interface MatchLike {
  id?: string;
  matchday?: string | number;
  stage?: string;
  homeTeam?: TeamLike;
  awayTeam?: TeamLike;
  homeGoals?: number | null;
  awayGoals?: number | null;
  kickoffAt?: string;
  status?: 'scheduled' | 'live' | 'finished' | 'postponed' | 'cancelled';
}
interface PredictionLike { homeGoals?: number; awayGoals?: number; points?: number }

/**
 * Bold fixture card. Two team blocks flank a big central scoreline (or
 * kickoff time if scheduled). Live status pulses red; the user's prediction,
 * when provided, appears as a strip at the bottom.
 */
@Component({
  selector: 'app-match-card',
  standalone: true,
  imports: [CommonModule, IonicModule, LockedTagComponent, LiveDotComponent, FlagPipe, TeamNamePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    :host-context(.dark) .bg-white { background-color: #0e1e34 !important; color: #f5f7fb; }
    :host-context(.dark) .text-sabios-primary { color: #f5f7fb !important; }
    :host-context(.dark) .text-sabios-muted { color: #7a8aa3 !important; }
    :host-context(.dark) .text-sabios-primary\/70 { color: rgba(245, 247, 251, 0.7) !important; }
    :host-context(.dark) .border-slate-100 { border-color: rgba(255, 255, 255, 0.08) !important; }
    :host-context(.dark) .ring-black\/5 { --tw-ring-color: rgba(255, 255, 255, 0.1) !important; }
    :host-context(.dark) .from-sabios-bg { --tw-gradient-from: #06121e !important; }
    :host-context(.dark) .to-white { --tw-gradient-to: #0e1e34 !important; }
  `],
  template: `
    <div
      class="relative overflow-hidden rounded-2xl bg-white ring-1 ring-black/5
             shadow-sabios-card hover:shadow-sabios-lift hover:-translate-y-0.5
             active:scale-[0.99] transition-all duration-200 cursor-pointer">

      <!-- Status strip -->
      <div class="flex items-center justify-between px-4 py-2
                  text-[11px] uppercase tracking-[0.15em] font-semibold border-b border-slate-100">
        <span class="text-sabios-muted">
          {{ stageLabel(match?.stage) }}
          @if (groupJornada(match?.matchday)) { · {{ groupJornada(match?.matchday) }} }
        </span>
        @if (match?.status === 'live') {
          <span class="inline-flex items-center gap-1.5 text-sabios-danger">
            <app-live-dot [size]="8"></app-live-dot>
            En vivo
          </span>
        } @else if (match?.status === 'finished') {
          <span class="text-sabios-success">Final</span>
        } @else if (match?.status === 'postponed') {
          <span class="text-sabios-muted">Aplazado</span>
        } @else if (match?.status === 'cancelled') {
          <span class="text-sabios-danger">Cancelado</span>
        } @else {
          <span class="text-sabios-primary/70">Próximo</span>
        }
      </div>

      <!-- Teams + score -->
      <div class="px-4 py-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <!-- Home -->
        <div class="flex flex-col items-center gap-1.5 text-center">
          @if (match?.homeTeam?.crestUrl) {
            <img [src]="match!.homeTeam!.crestUrl" alt="" class="w-12 h-12 object-contain" />
          } @else {
            <span class="text-4xl leading-none">{{ (match?.homeTeam?.code || '') | flag }}</span>
          }
          <span class="text-xs font-extrabold tracking-wider text-sabios-primary">
            {{ match?.homeTeam?.code || '---' }}
          </span>
          <span class="text-[10px] text-sabios-muted truncate max-w-[8rem]">
            {{ match?.homeTeam?.code | teamName : match?.homeTeam?.name }}
          </span>
        </div>

        <!-- Centre: score or time -->
        <div class="flex flex-col items-center min-w-[80px] gap-1">
          @if (isFinishedOrLive()) {
            <div class="text-4xl font-display font-extrabold leading-none tracking-tighter text-sabios-primary">
              {{ match?.homeGoals ?? 0 }}<span class="text-sabios-muted mx-1">-</span>{{ match?.awayGoals ?? 0 }}
            </div>
          } @else {
            <div class="text-xs text-sabios-muted">{{ kickoffDayLabel() }}</div>
            <div class="text-xl font-display font-bold text-sabios-primary leading-none">
              {{ kickoffTimeLabel() }}
            </div>
          }
        </div>

        <!-- Away -->
        <div class="flex flex-col items-center gap-1.5 text-center">
          @if (match?.awayTeam?.crestUrl) {
            <img [src]="match!.awayTeam!.crestUrl" alt="" class="w-12 h-12 object-contain" />
          } @else {
            <span class="text-4xl leading-none">{{ (match?.awayTeam?.code || '') | flag }}</span>
          }
          <span class="text-xs font-extrabold tracking-wider text-sabios-primary">
            {{ match?.awayTeam?.code || '---' }}
          </span>
          <span class="text-[10px] text-sabios-muted truncate max-w-[8rem]">
            {{ match?.awayTeam?.code | teamName : match?.awayTeam?.name }}
          </span>
        </div>
      </div>

      @if (myPrediction) {
        <div class="px-4 py-2.5 bg-gradient-to-r from-sabios-bg to-white
                    flex items-center justify-between text-sm border-t border-slate-100">
          <span class="text-sabios-muted text-xs uppercase tracking-wider">Tu predicción</span>
          <div class="flex items-center gap-2">
            <span class="font-display font-extrabold text-sabios-primary">
              {{ myPrediction.homeGoals ?? 0 }} - {{ myPrediction.awayGoals ?? 0 }}
            </span>
            @if (locked()) { <app-locked-tag></app-locked-tag> }
          </div>
        </div>
      }
    </div>
  `,
})
export class MatchCardComponent {
  @Input() public match: MatchLike | null = null;
  @Input() public myPrediction: PredictionLike | null = null;

  /** Spanish round label from the stage value (falls back to group stage). */
  protected stageLabel(stage?: string): string {
    switch (stage) {
      case 'round_of_32': return 'Dieciseisavos';
      case 'round_of_16': return 'Octavos';
      case 'quarter':     return 'Cuartos';
      case 'semi':        return 'Semifinales';
      case 'final':       return 'Final';
      default:            return 'Fase de grupos';
    }
  }

  /** "J1".."J3" for a group matchday; empty for knockout (the round names it). */
  protected groupJornada(matchday?: string | number): string {
    const m = String(matchday ?? '').toUpperCase().match(/^MD(\d+)$/);
    return m ? `J${m[1]}` : '';
  }

  protected isFinishedOrLive(): boolean {
    const s = this.match?.status;
    return s === 'finished' || s === 'live';
  }

  protected locked(): boolean {
    if (!this.match?.kickoffAt) return false;
    return serverTime(this.match.kickoffAt) <= Date.now();
  }

  protected kickoffDayLabel(): string {
    if (!this.match?.kickoffAt) return '';
    return parseServerDate(this.match.kickoffAt)
      .toLocaleString('es-ES', { weekday: 'short', day: '2-digit', month: 'short' });
  }

  protected kickoffTimeLabel(): string {
    if (!this.match?.kickoffAt) return '';
    return parseServerDate(this.match.kickoffAt)
      .toLocaleString('es-ES', { hour: '2-digit', minute: '2-digit' });
  }
}
