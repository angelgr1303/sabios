import { ChangeDetectionStrategy, Component, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { Router } from '@domain/ionic/router';

type NavKey = 'leagues' | 'matches' | 'tienda' | 'me';

interface NavItem { key: NavKey; label: string; icon: string; route: string }

/**
 * Fixed bottom nav bar reused on every authenticated page outside the
 * `/home/*` tab shell. Renders the same 3 destinations as the home tabs and
 * a gold-glow underline on the active item.
 *
 * Drop it just before `</ion-content>` (or directly under it). The bar uses
 * `position: fixed` and respects iOS safe-area insets.
 */
@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [CommonModule, IonicModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="app-footer">
      @for (item of items; track item.key) {
        <button
          type="button"
          (click)="go(item)"
          [class.app-footer__btn--active]="item.key === active"
          class="app-footer__btn">
          <ion-icon [name]="item.icon" class="app-footer__icon"></ion-icon>
          <span class="app-footer__label">{{ item.label }}</span>
        </button>
      }
    </nav>
  `,
  styles: [`
    .app-footer {
      position: fixed;
      left: 0;
      right: 0;
      bottom: 0;
      z-index: 50;
      display: flex;
      align-items: stretch;
      justify-content: space-around;
      padding-top: 6px;
      padding-bottom: max(6px, env(safe-area-inset-bottom));
      background: rgba(255, 255, 255, 0.78);
      /* 12px: cap GPU (igual que el tab bar) — blur cuesta cuadrático. */
      backdrop-filter: blur(12px) saturate(140%);
      -webkit-backdrop-filter: blur(12px) saturate(140%);
      box-shadow: 0 -8px 24px rgba(11, 29, 58, 0.10);
    }
    :host-context(.dark) .app-footer {
      background: rgba(14, 30, 52, 0.85);
    }
    .app-footer__btn {
      position: relative;
      flex: 1 1 0;
      min-width: 0;
      padding: 6px 10px 4px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2px;
      background: transparent;
      color: #94a3b8;
      transition: color 200ms ease-out, transform 200ms ease-out;
    }
    .app-footer__btn:active { transform: scale(0.97); }
    .app-footer__icon {
      font-size: 26px;
      transition: transform 200ms ease-out, color 200ms ease-out;
    }
    .app-footer__label {
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.02em;
    }
    .app-footer__btn--active {
      color: #0b1d3a;
    }
    :host-context(.dark) .app-footer__btn--active {
      color: #f5f7fb;
    }
    .app-footer__btn--active .app-footer__icon {
      transform: translateY(-2px) scale(1.08);
    }
    .app-footer__btn--active .app-footer__label {
      font-weight: 700;
    }
    .app-footer__btn--active::after {
      content: '';
      position: absolute;
      bottom: 2px;
      left: 50%;
      width: 22px;
      height: 3px;
      transform: translateX(-50%);
      background: linear-gradient(135deg, #f4c95d, #d6a52e);
      border-radius: 9999px;
      box-shadow: 0 0 12px rgba(244, 201, 93, 0.7);
    }
  `],
})
export class AppFooterComponent {
  @Input() public active: NavKey = 'leagues';

  private readonly router = inject(Router);

  protected readonly items: NavItem[] = [
    { key: 'leagues', label: 'Mis ligas', icon: 'people',     route: '/home/leagues' },
    { key: 'matches', label: 'Partidos',  icon: 'football',   route: '/home/matches' },
    { key: 'tienda',  label: 'Tienda',    icon: 'storefront', route: '/home/tienda' },
    { key: 'me',      label: 'Yo',        icon: 'person',     route: '/home/me' },
  ];

  protected async go(item: NavItem): Promise<void> {
    await this.router.navigate([item.route]);
  }
}
