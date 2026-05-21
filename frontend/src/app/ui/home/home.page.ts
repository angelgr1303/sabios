import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';

/**
 * Three-tab bottom shell — the home of an authenticated user.
 *   leagues  — list of my leagues
 *   matches  — global matches feed
 *   me       — profile + settings
 *
 * The tab bar is restyled so the active tab uses the gold accent and a
 * subtle lift animation, while inactive tabs stay muted for contrast.
 */
@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [CommonModule, IonicModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-tabs>
      <ion-tab-bar slot="bottom" class="sabios-tab-bar">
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
  styles: [`
    .sabios-tab-bar {
      --background: #ffffff;
      --color: #94a3b8;
      --color-selected: #f4c95d;
      --border: 0;
      box-shadow: 0 -8px 24px rgba(11, 29, 58, 0.08);
      height: 68px;
      padding-top: 6px;
      padding-bottom: 6px;
    }
    .sabios-tab-bar ion-tab-button {
      --color: #94a3b8;
      --color-selected: #0b1d3a;
      --background-focused: transparent;
      --ripple-color: transparent;
      transition: transform 200ms ease-out;
      position: relative;
    }
    .sabios-tab-bar ion-tab-button ion-icon {
      font-size: 26px;
      transition: transform 200ms ease-out, color 200ms ease-out;
    }
    .sabios-tab-bar ion-tab-button ion-label {
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.02em;
      margin-top: 2px;
    }
    .sabios-tab-bar ion-tab-button.tab-selected ion-icon {
      transform: translateY(-3px) scale(1.08);
      color: #0b1d3a;
    }
    .sabios-tab-bar ion-tab-button.tab-selected ion-label {
      color: #0b1d3a;
      font-weight: 700;
    }
    /* Gold dot under the active tab */
    .sabios-tab-bar ion-tab-button.tab-selected::after {
      content: '';
      position: absolute;
      bottom: 4px;
      left: 50%;
      width: 22px;
      height: 3px;
      background: linear-gradient(135deg, #f4c95d, #d6a52e);
      border-radius: 9999px;
      transform: translateX(-50%);
      box-shadow: 0 0 12px rgba(244, 201, 93, 0.7);
    }
  `],
})
export class HomePage extends BasePage {}
