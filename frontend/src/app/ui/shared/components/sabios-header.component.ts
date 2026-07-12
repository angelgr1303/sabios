import { ChangeDetectionStrategy, Component, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, NavController } from '@ionic/angular';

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
 * The custom back button routes to the screen's declared `backHref` (default
 * `/home`) via Ionic's `NavController.navigateBack`, giving a reliable, animated
 * back across router outlets without depending on tracked navigation history.
 */
@Component({
  selector: 'app-sabios-header',
  standalone: true,
  imports: [CommonModule, IonicModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sabios-fixed-header">
      <div class="sabios-hdr-inner">
        <button
          type="button"
          (click)="goBack()"
          class="sabios-back-btn"
          [class.sabios-back-btn--on-dark]="transparent"
          aria-label="Atrás">
          <ion-icon name="chevron-back" class="sabios-back-btn__icon"></ion-icon>
        </button>

        @if (title) {
          <div class="sabios-header__titles">
            <div class="sabios-header__title font-display">{{ title }}</div>
            @if (subtitle) {
              <div class="sabios-header__subtitle">{{ subtitle }}</div>
            }
          </div>
        }

        <div class="sabios-header__trailing"
             [class.sabios-header__trailing--on-dark]="transparent">
          <ng-content select="[trailing]"></ng-content>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .sabios-fixed-header {
      position: fixed !important;
      top: 0;
      left: 0;
      right: 0;
      z-index: 9999;
      padding-top: env(safe-area-inset-top);
      pointer-events: none;
      -webkit-transform: translateZ(0);
    }
    .sabios-hdr-inner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      min-height: 56px;
      padding: 0 8px;
      pointer-events: none;
    }
    .sabios-hdr-inner > * { pointer-events: auto; }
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
      /* Own stacking context above the absolutely-positioned title strip and
         any GPU-composited page content that underlaps the fixed header, so the
         whole hit area stays clickable (the top half was being covered). */
      position: relative;
      z-index: 2;
      width: 38px;
      height: 38px;
      margin: 0 6px;
      border-radius: 9999px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: var(--sb-grad-gold);
      color: #0b1d3a;
      box-shadow: 0 6px 14px rgba(244, 201, 93, 0.45),
                  inset 0 0 0 1px rgba(255, 255, 255, 0.55);
      transition: transform 120ms ease-out, box-shadow 200ms ease-out, filter 200ms ease-out;
    }
    /* Extensión invisible del área táctil: 38px visual, 44px táctil (HIG). */
    .sabios-back-btn::after {
      content: '';
      position: absolute;
      inset: -4px;
      border-radius: inherit;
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
    /* Transparent headers sit over the dark navy hero in BOTH light and dark
       mode, so the trailing icon must stay white — otherwise the default
       --sabios-primary (navy) makes it invisible on the banner in light mode. */
    .sabios-header__trailing--on-dark ::ng-deep ion-button {
      --color: #ffffff;
      --background: rgba(255, 255, 255, 0.16);
      --background-hover: rgba(255, 255, 255, 0.26);
    }
  `],
})
export class SabiosHeaderComponent {
  @Input() public title = '';
  @Input() public subtitle?: string;
  @Input() public backHref = '/home';
  @Input() public transparent = false;

  private readonly navController = inject(NavController);

  /**
   * Navigate to the screen's declared parent via Ionic's NavController.
   *
   * Every caller sets `backHref` to the correct logical parent, so we route
   * there directly with the proper "back" animation/direction. We deliberately
   * do NOT replay the tracked navigation history: in club-competition flows the
   * extra on-load redirects (league detail / settings / predict) can leave the
   * global history in a state where a history-based `goBack()` resolves to a
   * no-op or ping-pongs, which is why the arrow looked dead on those screens.
   * `navigateBack(backHref)` is deterministic and works across Ionic router
   * outlets (top-level pages back into the tabs shell) for every screen, WC
   * included.
   */
  public async goBack(): Promise<void> {
    await this.navController.navigateBack(this.backHref);
  }
}
