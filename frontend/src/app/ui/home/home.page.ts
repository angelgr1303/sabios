import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';

/**
 * Three-tab bottom shell — the home of an authenticated user.
 *   leagues  — list of my leagues
 *   matches  — global matches feed
 *   me       — profile + settings
 */
@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [CommonModule, IonicModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-tabs>
      <ion-tab-bar slot="bottom">
        <ion-tab-button tab="leagues">
          <ion-icon name="people"></ion-icon>
          <ion-label>Mis ligas</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="matches">
          <ion-icon name="football"></ion-icon>
          <ion-label>Partidos</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="me">
          <ion-icon name="person"></ion-icon>
          <ion-label>Yo</ion-label>
        </ion-tab-button>
      </ion-tab-bar>
    </ion-tabs>
  `,
})
export class HomePage extends BasePage {}
