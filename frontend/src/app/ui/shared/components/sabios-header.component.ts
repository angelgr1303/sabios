import { ChangeDetectionStrategy, Component, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { Router } from '@domain/ionic/router';

/**
 * Reusable page header with a custom gold-circle back button (replaces
 * Ionic's default `<ion-back-button>` arrow + "Back" text). The header is
 * fully dark-mode aware: when `transparent` is true the toolbar background
 * is removed so callers can render their own hero band behind it; otherwise
 * a subtle frosted-glass background is applied.
 *
 * Usage:
 *
 *   <app-sabios-header title="Crear liga"></app-sabios-header>
 *   <app-sabios-header title="Liga" subtitle="Detalle" transparent></app-sabios-header>
 *
 *   <app-sabios-header title="Predicciones">
 *     <ion-button slot="trailing" (click)="onShare()">
 *       <ion-icon name="share-social-outline"></ion-icon>
 *     </ion-button>
 *   </app-sabios-header>
 *
 * The custom back button calls `history.back()` when a previous route
 * exists (tracked by `@domain/ionic/router`); otherwise it falls back to
 * `backHref` (default `/home`).
 */
@Component({
  selector: 'app-sabios-header',
  standalone: true,
  imports: [CommonModule, IonicModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-header class="ion-no-border sabios-header"
                [class.sabios-header--floating]="transparent">
      <ion-toolbar [style.--background]="transparent ? 'transparent' : null"
                   [style.--border-width]="'0px'">
        <ion-buttons slot="start">
          <button
            type="button"
            (click)="goBack()"
            class="sabios-back-btn"
            [class.sabios-back-btn--on-dark]="transparent"
            aria-label="Atrás">
            <ion-icon name="chevron-back" class="sabios-back-btn__icon"></ion-icon>
          </button>
        </ion-buttons>

        <div class="sabios-header__titles">
          <div class="sabios-header__title font-display">{{ title }}</div>
          @if (subtitle) {
            <div class="sabios-header__subtitle">{{ subtitle }}</div>
          }
        </div>

        <ion-buttons slot="end" class="sabios-header__trailing">
          <ng-content select="[trailing]"></ng-content>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
  `,
  styles: [`
    :host { display: contents; }
    .sabios-header { z-index: 30; }
    /* The floating variant sits ABOVE ion-content (over the hero banner).
       It must reserve the iOS notch / status-bar area via safe-area-inset-top,
       otherwise the back button and title get hidden under the notch. */
    .sabios-header--floating {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      padding-top: env(safe-area-inset-top);
    }
    /* Solid variant: Ionic adds safe-area itself when the header is the
       child of ion-header, but enforce it explicitly so it works whether
       the header is hosted via ion-header or just inserted in the page. */
    .sabios-header:not(.sabios-header--floating) {
      padding-top: env(safe-area-inset-top);
    }
    ion-toolbar {
      --min-height: 56px;
    }
    /* On non-transparent headers, draw a subtle frosted background that
       respects dark mode automatically via ion-background-color overrides. */
    .sabios-header:not(.sabios-header--floating) ion-toolbar {
      --background: var(--ion-background-color);
    }
    .sabios-header__titles {
      position: absolute;
      left: 0; right: 0;
      top: 50%;
      transform: translateY(-50%);
      pointer-events: none;
      text-align: center;
      padding: 0 64px; /* leave room for the leading/trailing button */
    }
    .sabios-header__title {
      font-weight: 800;
      font-size: 17px;
      letter-spacing: -0.01em;
      color: var(--sabios-primary);
      line-height: 1.1;
    }
    .sabios-header--floating .sabios-header__title { color: #ffffff; }
    .sabios-header__subtitle {
      margin-top: 2px;
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--sabios-muted);
    }
    .sabios-header--floating .sabios-header__subtitle {
      color: rgba(255, 255, 255, 0.72);
    }

    /* Gold-circle glassmorphic back button. */
    .sabios-back-btn {
      width: 38px;
      height: 38px;
      margin: 0 6px;
      border-radius: 9999px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, #f4c95d 0%, #d6a52e 100%);
      color: #0b1d3a;
      box-shadow: 0 6px 14px rgba(244, 201, 93, 0.45),
                  inset 0 0 0 1px rgba(255, 255, 255, 0.55);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      transition: transform 120ms ease-out, box-shadow 200ms ease-out, filter 200ms ease-out;
    }
    .sabios-back-btn:hover { filter: brightness(1.05); }
    .sabios-back-btn:active {
      transform: scale(0.9);
      box-shadow: 0 3px 8px rgba(244, 201, 93, 0.35),
                  inset 0 0 0 1px rgba(255, 255, 255, 0.6);
    }
    /* Floating (over hero) variant: slightly more glass / lifted shadow. */
    .sabios-back-btn--on-dark {
      box-shadow: 0 10px 24px rgba(0, 0, 0, 0.35),
                  inset 0 0 0 1px rgba(255, 255, 255, 0.55);
    }
    .sabios-back-btn__icon { font-size: 22px; line-height: 1; }

    /* Trailing slot styling — projected children look consistent with the
       back button (gold/glass, round, ~38px). */
    .sabios-header__trailing ::ng-deep ion-button {
      --background: rgba(255, 255, 255, 0.12);
      --background-hover: rgba(255, 255, 255, 0.2);
      --color: var(--sabios-primary);
      --border-radius: 9999px;
      --padding-start: 0;
      --padding-end: 0;
      width: 38px;
      height: 38px;
      margin: 0 6px;
    }
    .sabios-header--floating .sabios-header__trailing ::ng-deep ion-button {
      --color: #ffffff;
      --background: rgba(255, 255, 255, 0.12);
      --background-hover: rgba(255, 255, 255, 0.22);
    }
  `],
})
export class SabiosHeaderComponent {
  @Input() public title = '';
  @Input() public subtitle?: string;
  @Input() public backHref = '/home';
  @Input() public transparent = false;

  private readonly router = inject(Router);

  public async goBack(): Promise<void> {
    if (this.router.canGoBack()) {
      await this.router.goBack(this.backHref);
      return;
    }
    await this.router.navigateByUrl(this.backHref);
  }
}
