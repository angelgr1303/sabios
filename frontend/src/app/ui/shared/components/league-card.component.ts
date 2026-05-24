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
  crestImageUrl?: string;
  tier?: 'free' | 'pro' | 'platinum';
  memberCount?: number;
  inviteCode?: string;
}

interface LeagueSummary {
  points?: number;
  position?: number;
  totalMembers?: number;
}

/**
 * Card summarising one league: gradient banner, crest emoji, name, tier badge,
 * member count + invite code pills and the user's leaderboard standing.
 * Used in the Home/Leagues list.
 */
@Component({
  selector: 'app-league-card',
  standalone: true,
  imports: [CommonModule, IonicModule, ProBadgeComponent, PointsPillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="group relative overflow-hidden rounded-3xl shadow-sabios-card
             hover:shadow-sabios-lift hover:-translate-y-1
             active:scale-[0.99] transition-all duration-300 cursor-pointer
             ring-1 ring-black/5"
      [style.background]="bannerStyle()">

      <!-- Decorative shine -->
      <div class="absolute -top-10 -right-10 w-40 h-40 rounded-full bg-white/10 blur-2xl pointer-events-none"></div>
      <div class="absolute -bottom-12 -left-8 w-32 h-32 rounded-full bg-black/20 blur-2xl pointer-events-none"></div>

      <!-- Hero banner -->
      <div class="relative px-5 py-5 text-white flex items-center gap-4">
        <div class="relative">
          <div class="absolute inset-0 rounded-2xl bg-white/10 blur-md"></div>
          <div class="relative w-16 h-16 rounded-2xl bg-white/15 backdrop-blur-md
                      ring-1 ring-white/25 flex items-center justify-center
                      text-4xl leading-none shadow-sabios-card">
            @if (league?.crestImageUrl) {
              <img [src]="league!.crestImageUrl" class="w-16 h-16 rounded-2xl object-cover ring-2 ring-white/30" alt="" />
            } @else {
              {{ league?.crestEmoji || '⚽' }}
            }
          </div>
        </div>

        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2 mb-1">
            <h3 class="font-display font-extrabold text-xl truncate tracking-tight">
              {{ league?.name || 'Liga' }}
            </h3>
            @if (league?.tier === 'pro' || league?.tier === 'platinum') {
              <app-pro-badge [tier]="league?.tier === 'platinum' ? 'platinum' : 'pro'"></app-pro-badge>
            }
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full
                         bg-white/15 backdrop-blur-md ring-1 ring-white/20
                         text-[11px] font-semibold">
              <ion-icon name="people" class="text-[12px]"></ion-icon>
              {{ league?.memberCount ?? mySummary?.totalMembers ?? 0 }}
            </span>
            @if (league?.inviteCode) {
              <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full
                           bg-white/15 backdrop-blur-md ring-1 ring-white/20
                           text-[11px] font-mono tracking-widest">
                {{ league!.inviteCode }}
              </span>
            }
          </div>
        </div>

        <ion-icon
          name="chevron-forward"
          class="text-2xl opacity-80 group-hover:translate-x-1 transition-transform">
        </ion-icon>
      </div>

      <!-- Footer (summary) -->
      <div class="relative px-5 py-3 bg-white/95 backdrop-blur-md flex items-center justify-between">
        @if (mySummary) {
          <div class="text-sm text-sabios-muted">
            @if (mySummary.position) {
              Posición
              <span class="font-extrabold text-sabios-primary text-base">
                #{{ mySummary.position }}
              </span>
            } @else {
              <span class="italic">Aún sin puntos</span>
            }
          </div>
          <app-points-pill [value]="mySummary.points ?? 0"></app-points-pill>
        } @else {
          <div class="text-sm text-sabios-muted italic">Pulsa para entrar</div>
          <span class="text-sabios-primary text-xs font-bold uppercase tracking-wider
                       inline-flex items-center gap-1">
            Acceder
            <ion-icon name="arrow-forward"></ion-icon>
          </span>
        }
      </div>
    </div>
  `,
})
export class LeagueCardComponent {
  @Input() public league: LeagueLike | null = null;
  @Input() public mySummary: LeagueSummary | null = null;

  protected bannerStyle(): string {
    const color = this.league?.bannerColor;
    // Accept either a CSS color string or one of our preset tokens.
    if (color && color.startsWith('#')) {
      return `linear-gradient(135deg, ${color} 0%, ${this.darken(color, 0.35)} 100%)`;
    }
    const preset: Record<string, string> = {
      primary: '#0b1d3a',
      accent:  '#f4c95d',
      success: '#1f9d55',
      danger:  '#dc2626',
    };
    const c = preset[color ?? 'primary'] ?? '#0b1d3a';
    return `linear-gradient(135deg, ${c} 0%, ${this.darken(c, 0.35)} 100%)`;
  }

  /** Darkens a hex colour by mixing it with black at `factor` (0..1). */
  private darken(hex: string, factor: number): string {
    const clean = hex.replace('#', '');
    const num = parseInt(clean.length === 3
      ? clean.split('').map((c) => c + c).join('')
      : clean, 16);
    const r = Math.max(0, Math.round(((num >> 16) & 0xff) * (1 - factor)));
    const g = Math.max(0, Math.round(((num >> 8) & 0xff) * (1 - factor)));
    const b = Math.max(0, Math.round((num & 0xff) * (1 - factor)));
    return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  }
}
