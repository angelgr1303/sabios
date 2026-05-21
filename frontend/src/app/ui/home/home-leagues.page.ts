import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, ActionSheetController } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';
import { LeagueCardComponent } from '@app/ui/shared/components/league-card.component';
import { EmptyStateComponent } from '@app/ui/shared/components/empty-state.component';
import { defer } from '@domain/function/promise.helper';

// TODO(merge): pulled from sibling agent at merge.
// import { LeagueApi } from '@domain/service/api/league.api';
// import { League } from '@domain/model/league/league.model';

interface LeagueLike {
  id: string;
  name?: string;
  crestEmoji?: string;
  bannerColor?: string;
  tier?: 'free' | 'pro';
  memberCount?: number;
}

interface SummaryLike { points?: number; position?: number; totalMembers?: number }

/**
 * "Mis ligas" tab content. Lists every league the user belongs to as a
 * `LeagueCard`. The FAB opens an action sheet to either create or join.
 */
@Component({
  selector: 'app-home-leagues-page',
  standalone: true,
  imports: [CommonModule, IonicModule, LeagueCardComponent, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar color="primary">
        <ion-title>Mis ligas</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      @if (leagues.length === 0) {
        <app-empty-state
          icon="people-outline"
          title="Aún no estás en ninguna liga"
          subtitle="Crea tu propia liga o únete con un código de invitación."
          ctaLabel="Crear o unirse"
          (cta)="openActions()">
        </app-empty-state>
      } @else {
        <div class="flex flex-col gap-3">
          @for (league of leagues; track league.id) {
            <app-league-card
              [league]="league"
              [mySummary]="summaryFor(league.id)"
              (click)="openLeague(league.id)">
            </app-league-card>
          }
        </div>
      }

      <ion-fab slot="fixed" vertical="bottom" horizontal="end">
        <ion-fab-button color="secondary" (click)="openActions()">
          <ion-icon name="add"></ion-icon>
        </ion-fab-button>
      </ion-fab>
    </ion-content>
  `,
})
export class HomeLeaguesPage extends BasePage implements OnInit {
  private readonly actionSheet = inject(ActionSheetController);
  // TODO(merge): inject real `LeagueApi` and subscribe to `leagueApi.mine$()`.
  // private readonly leagueApi = inject(LeagueApi);

  public leagues: LeagueLike[] = [];
  public summaries: Record<string, SummaryLike | undefined> = {};

  public ngOnInit(): void {
    // TODO(merge):
    // this.subscribe(this.leagueApi.mine$(), (l) => (this.leagues = l));
    defer(async () => {
      // TODO(merge): await this.leagueApi.fetchMine();
    });
  }

  protected summaryFor(leagueId: string): SummaryLike | null {
    return this.summaries[leagueId] ?? null;
  }

  protected async openLeague(id: string): Promise<void> {
    await this.router.navigate(['/leagues', id]);
  }

  protected async openActions(): Promise<void> {
    const sheet = await this.actionSheet.create({
      header: 'Liga',
      buttons: [
        {
          text: 'Crear nueva liga',
          icon: 'add-circle-outline',
          handler: () => { this.router.navigate(['/leagues/create']); },
        },
        {
          text: 'Unirme con código',
          icon: 'key-outline',
          handler: () => { this.router.navigate(['/leagues/join']); },
        },
        { text: 'Cancelar', role: 'cancel', icon: 'close' },
      ],
    });
    await sheet.present();
  }
}
