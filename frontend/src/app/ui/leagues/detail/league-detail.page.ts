import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';
import { ProBadgeComponent } from '@app/ui/shared/components/pro-badge.component';
import { LeaderboardSegmentComponent } from './leaderboard-segment.component';
import { PredictionsSegmentComponent } from './predictions-segment.component';
import { MatchesSegmentComponent } from './matches-segment.component';
import { MembersSegmentComponent } from './members-segment.component';
import { AuthStore } from '@domain/store/auth/auth.store';
import { defer } from '@domain/function/promise.helper';

// TODO(merge):
// import { LeagueApi } from '@domain/service/api/league.api';
// import { League } from '@domain/model/league/league.model';

interface LeagueLike {
  id: string;
  name?: string;
  ownerUserId?: string;
  crestEmoji?: string;
  bannerColor?: string;
  tier?: 'free' | 'pro';
  motto?: string;
  inviteCode?: string;
}

type SegmentKey = 'leaderboard' | 'predictions' | 'matches' | 'members';

/**
 * Detail page for a single league. Holds the banner header, a 4-way segment,
 * and renders the matching segment component below.
 */
@Component({
  selector: 'app-league-detail-page',
  standalone: true,
  imports: [
    CommonModule,
    IonicModule,
    ProBadgeComponent,
    LeaderboardSegmentComponent,
    PredictionsSegmentComponent,
    MatchesSegmentComponent,
    MembersSegmentComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar color="primary">
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/home/leagues"></ion-back-button>
        </ion-buttons>
        <ion-title>{{ league?.name || 'Liga' }}</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="shareInvite()">
            <ion-icon name="share-social-outline"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <div class="px-4 py-6 text-white flex items-center gap-4" [style.background]="bannerStyle()">
        <div class="text-5xl leading-none">{{ league?.crestEmoji || '⚽' }}</div>
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2">
            <h1 class="text-2xl font-bold truncate">{{ league?.name }}</h1>
            @if (league?.tier === 'pro') { <app-pro-badge></app-pro-badge> }
          </div>
          @if (league?.motto) {
            <p class="text-sm opacity-80 italic">"{{ league!.motto }}"</p>
          }
          @if (league?.inviteCode) {
            <div class="text-xs opacity-80 mt-1">Código: <span class="font-mono tracking-wider">{{ league!.inviteCode }}</span></div>
          }
        </div>
      </div>

      <ion-toolbar>
        <ion-segment [value]="segment" (ionChange)="setSegment($any($event.detail.value))" color="primary">
          <ion-segment-button value="leaderboard"><ion-label>Clasificación</ion-label></ion-segment-button>
          <ion-segment-button value="predictions"><ion-label>Predicciones</ion-label></ion-segment-button>
          <ion-segment-button value="matches"><ion-label>Partidos</ion-label></ion-segment-button>
          <ion-segment-button value="members"><ion-label>Miembros</ion-label></ion-segment-button>
        </ion-segment>
      </ion-toolbar>

      <div class="px-2 pb-24">
        @switch (segment) {
          @case ('leaderboard') {
            <app-leaderboard-segment [leagueId]="leagueId"></app-leaderboard-segment>
          }
          @case ('predictions') {
            <app-predictions-segment [leagueId]="leagueId"></app-predictions-segment>
          }
          @case ('matches') {
            <app-matches-segment [leagueId]="leagueId"></app-matches-segment>
          }
          @case ('members') {
            <app-members-segment
              [leagueId]="leagueId"
              [isOwner]="isOwner()"
              [currentUserId]="currentUserId()">
            </app-members-segment>
          }
        }
      </div>

      @if (showUpgradeCta()) {
        <ion-footer class="ion-no-border">
          <ion-toolbar>
            <ion-button expand="block" color="secondary" size="large" (click)="goUpgrade()">
              ⭐ Activar Liga PRO
            </ion-button>
          </ion-toolbar>
        </ion-footer>
      }
    </ion-content>
  `,
})
export class LeagueDetailPage extends BasePage implements OnInit {
  private readonly authStore = inject(AuthStore);
  // TODO(merge): private readonly leagueApi = inject(LeagueApi);

  public leagueId: string | null = null;
  public league: LeagueLike | null = null;
  public segment: SegmentKey = 'leaderboard';

  public ngOnInit(): void {
    this.leagueId = this.paramOrNull('id');
    // TODO(merge):
    // this.subscribe(this.leagueApi.byId$(this.leagueId), (l) => (this.league = l));
    defer(async () => {
      // TODO(merge): await this.leagueApi.fetchOne(this.leagueId);
    });
  }

  protected setSegment(value: SegmentKey | null): void {
    this.segment = value ?? 'leaderboard';
  }

  protected currentUserId(): string | null {
    return this.authStore.syncMe()?.id ?? null;
  }

  protected isOwner(): boolean {
    return !!this.league?.ownerUserId && this.league.ownerUserId === this.currentUserId();
  }

  protected showUpgradeCta(): boolean {
    return this.league?.tier === 'free' && this.isOwner();
  }

  protected async goUpgrade(): Promise<void> {
    if (!this.leagueId) return;
    await this.router.navigate(['/leagues', this.leagueId, 'upgrade']);
  }

  protected async shareInvite(): Promise<void> {
    const code = this.league?.inviteCode;
    if (!code) {
      await this.toast.show('Código de invitación no disponible', 'info');
      return;
    }
    // TODO(merge): integrate `@capacitor/share` for native share sheet.
    await this.toast.show(`Código: ${code}`, 'info');
  }

  protected bannerStyle(): string {
    const color = this.league?.bannerColor;
    if (color && color.startsWith('#')) return `linear-gradient(135deg, ${color}, #1a3258)`;
    const preset: Record<string, string> = {
      primary: '#0b1d3a', accent: '#f4c95d', success: '#1f9d55', danger: '#dc2626',
    };
    const c = preset[color ?? 'primary'] ?? '#0b1d3a';
    return `linear-gradient(135deg, ${c}, #1a3258)`;
  }
}
