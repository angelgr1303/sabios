import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { ProBadgeComponent } from './pro-badge.component';
import { PointsPillComponent } from './points-pill.component';

// TODO(merge): `League` model from `@domain/model/league/league.model`.
interface LeagueLike {
  id?: string;
  name?: string;
  crestEmoji?: string;
  bannerColor?: string;
  tier?: 'free' | 'pro';
  memberCount?: number;
}

interface LeagueSummary {
  points?: number;
  position?: number;
  totalMembers?: number;
}

/**
 * Card summarising one league: banner color, crest emoji, name, tier badge and
 * the current user's leaderboard standing. Used in the Home/Leagues list.
 */
@Component({
  selector: 'app-league-card',
  standalone: true,
  imports: [CommonModule, IonicModule, ProBadgeComponent, PointsPillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-card class="m-0 sabios-card overflow-hidden" button="true">
      <div class="px-4 py-5 text-white flex items-center gap-4" [style.background]="bannerStyle()">
        <div class="text-4xl leading-none">{{ league?.crestEmoji || '⚽' }}</div>
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2">
            <h3 class="font-bold text-lg truncate">{{ league?.name || 'Liga' }}</h3>
            @if (league?.tier === 'pro') { <app-pro-badge></app-pro-badge> }
          </div>
          <div class="text-xs opacity-80">
            {{ league?.memberCount ?? mySummary?.totalMembers ?? 0 }} miembros
          </div>
        </div>
      </div>
      @if (mySummary) {
        <div class="flex items-center justify-between px-4 py-3 bg-sabios-card">
          <div class="text-sm text-sabios-muted">
            @if (mySummary.position) {
              Posición <span class="font-semibold text-sabios-primary">#{{ mySummary.position }}</span>
            } @else {
              Aún sin puntos
            }
          </div>
          <app-points-pill [value]="mySummary.points ?? 0"></app-points-pill>
        </div>
      }
    </ion-card>
  `,
})
export class LeagueCardComponent {
  @Input() public league: LeagueLike | null = null;
  @Input() public mySummary: LeagueSummary | null = null;

  protected bannerStyle(): string {
    const color = this.league?.bannerColor;
    // Accept either a CSS color string or one of our preset tokens.
    if (color && color.startsWith('#')) {
      return `linear-gradient(135deg, ${color}, #1a3258)`;
    }
    const preset: Record<string, string> = {
      primary: '#0b1d3a',
      accent:  '#f4c95d',
      success: '#1f9d55',
      danger:  '#dc2626',
    };
    const c = preset[color ?? 'primary'] ?? '#0b1d3a';
    return `linear-gradient(135deg, ${c}, #1a3258)`;
  }
}
