import { ChangeDetectionStrategy, Component, Input, OnChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { EmptyStateComponent } from '@app/ui/shared/components/empty-state.component';

// TODO(merge): real model + api.
// import { LeaderboardApi } from '@domain/service/api/leaderboard.api';
// import { LeaderboardEntry } from '@domain/model/leaderboard/leaderboard-entry.model';
interface LeaderboardEntryLike {
  userId: string;
  displayName: string;
  points: number;
  position: number;
  lastDelta?: number;
}

@Component({
  selector: 'app-leaderboard-segment',
  standalone: true,
  imports: [CommonModule, IonicModule, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (entries.length === 0) {
      <app-empty-state
        icon="trophy-outline"
        title="Sin clasificación todavía"
        subtitle="La tabla aparecerá cuando se calculen los primeros puntos.">
      </app-empty-state>
    } @else {
      <ion-list inset="true" class="sabios-card">
        @for (e of entries; track e.userId) {
          <ion-item lines="full">
            <div slot="start" class="w-8 text-center font-bold"
                 [class.text-sabios-accent]="e.position === 1"
                 [class.text-sabios-primary]="e.position !== 1">
              {{ e.position }}
            </div>
            <ion-label>
              <h3 class="font-semibold">{{ e.displayName }}</h3>
            </ion-label>
            <div slot="end" class="font-bold text-sabios-primary">{{ e.points }} pts</div>
          </ion-item>
        }
      </ion-list>
    }
  `,
})
export class LeaderboardSegmentComponent implements OnChanges {
  @Input() public leagueId: string | null = null;
  public entries: LeaderboardEntryLike[] = [];

  public ngOnChanges(): void {
    // TODO(merge): if (this.leagueId) this.leaderboardApi.fetchForLeague(this.leagueId);
  }
}
