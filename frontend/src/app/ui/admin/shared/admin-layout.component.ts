import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

/**
 * Desktop-style admin layout.
 *
 * <p>Renders a fixed navy sidebar on viewports >= 768px and collapses it into
 * a top tab strip on phones. The content area is a {@code <router-outlet/>}
 * so each admin page focuses on its own DOM.</p>
 */
@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [CommonModule, IonicModule, RouterLink, RouterLinkActive, RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-content [fullscreen]="true" class="ion-no-padding admin-shell">
      <div class="admin-grid">
        <!-- Sidebar (desktop) / top strip (mobile) -->
        <aside class="admin-sidebar">
          <div class="admin-brand">
            <div class="admin-brand__logo">S</div>
            <div class="admin-brand__text">
              <div class="admin-brand__title">Sabios</div>
              <div class="admin-brand__sub">Admin</div>
            </div>
          </div>

          <nav class="admin-nav">
            <a
              *ngFor="let item of items"
              class="admin-nav__item"
              routerLink="/admin/{{ item.path }}"
              routerLinkActive="admin-nav__item--active">
              <ion-icon [name]="item.icon" class="admin-nav__icon"></ion-icon>
              <span class="admin-nav__label">{{ item.label }}</span>
            </a>
          </nav>

          <a
            routerLink="/home/leagues"
            class="admin-nav__back">
            <ion-icon name="arrow-back-outline"></ion-icon>
            <span>Volver a la app</span>
          </a>
        </aside>

        <!-- Main content -->
        <main class="admin-main">
          <router-outlet></router-outlet>
        </main>
      </div>
    </ion-content>
  `,
  styles: [`
    .admin-shell { --background: #0b1d3a; }
    .admin-grid {
      display: grid;
      grid-template-columns: 240px 1fr;
      min-height: 100vh;
    }
    @media (max-width: 767px) {
      .admin-grid {
        grid-template-columns: 1fr;
        grid-template-rows: auto 1fr;
      }
    }

    /* Sidebar */
    .admin-sidebar {
      background: linear-gradient(180deg, #0b1d3a 0%, #07142b 100%);
      color: #cbd5f5;
      padding: 22px 16px;
      display: flex;
      flex-direction: column;
      gap: 18px;
      border-right: 1px solid rgba(255, 255, 255, 0.06);
    }
    @media (max-width: 767px) {
      .admin-sidebar {
        flex-direction: row;
        align-items: center;
        gap: 8px;
        /* Reserve the iOS notch / Dynamic Island area; otherwise the nav
           strip slides under the status bar on iPhone. */
        padding: calc(12px + env(safe-area-inset-top)) 12px 12px;
        overflow-x: auto;
      }
    }

    .admin-brand {
      display: flex; align-items: center; gap: 12px;
      padding: 4px 6px 18px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }
    @media (max-width: 767px) {
      .admin-brand { border-bottom: none; padding: 0 4px 0 0; }
    }
    .admin-brand__logo {
      width: 36px; height: 36px;
      border-radius: 10px;
      background: linear-gradient(135deg, #f4c95d, #d6a52e);
      color: #0b1d3a;
      font-weight: 900;
      font-size: 18px;
      display: flex; align-items: center; justify-content: center;
      box-shadow: 0 6px 14px rgba(244, 201, 93, 0.35);
    }
    .admin-brand__title { font-weight: 800; color: #fff; letter-spacing: -0.01em; }
    .admin-brand__sub {
      font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase;
      color: #f4c95d; font-weight: 700;
    }

    /* Nav */
    .admin-nav { display: flex; flex-direction: column; gap: 2px; }
    @media (max-width: 767px) {
      .admin-nav { flex-direction: row; gap: 4px; }
    }
    .admin-nav__item {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 12px;
      border-radius: 10px;
      color: #cbd5f5;
      text-decoration: none;
      font-weight: 600;
      font-size: 14px;
      transition: background 160ms, color 160ms;
    }
    @media (max-width: 767px) {
      .admin-nav__item { padding: 8px 10px; font-size: 12px; flex-shrink: 0; }
      .admin-nav__label { display: none; }
    }
    .admin-nav__item:hover { background: rgba(255, 255, 255, 0.06); color: #fff; }
    .admin-nav__item--active {
      background: rgba(244, 201, 93, 0.14);
      color: #f4c95d;
    }
    .admin-nav__icon { font-size: 18px; }

    .admin-nav__back {
      margin-top: auto;
      display: flex; align-items: center; gap: 10px;
      padding: 10px 12px;
      color: #94a3b8;
      text-decoration: none;
      font-size: 13px;
      font-weight: 600;
      border-radius: 10px;
    }
    .admin-nav__back:hover { background: rgba(255, 255, 255, 0.05); color: #fff; }
    @media (max-width: 767px) {
      .admin-nav__back { margin-top: 0; padding: 8px 10px; font-size: 12px; flex-shrink: 0; }
      .admin-nav__back span { display: none; }
    }

    /* Main */
    .admin-main {
      background: #f5f7fb;
      color: #0f172a;
      min-height: 100vh;
      padding: 24px;
      overflow-y: auto;
    }
    @media (max-width: 767px) {
      .admin-main { padding: 16px; }
    }
    :host-context(.dark) .admin-main {
      background: #0f172a;
      color: #e2e8f0;
    }
  `],
})
export class AdminLayoutComponent {
  public readonly items = [
    { path: 'dashboard', label: 'Dashboard', icon: 'grid-outline' },
    { path: 'users',     label: 'Usuarios',  icon: 'people-outline' },
    { path: 'leagues',   label: 'Ligas',     icon: 'trophy-outline' },
    { path: 'payments',  label: 'Pagos',     icon: 'card-outline' },
    { path: 'coins',     label: 'SabiCoins', icon: 'cash-outline' },
    { path: 'sync',      label: 'Sync',      icon: 'sync-outline' },
    { path: 'resolve',   label: 'Resoluciones', icon: 'clipboard-outline' },
    { path: 'scoring',   label: 'Scoring',   icon: 'calculator-outline' },
    { path: 'audit',     label: 'Audit',     icon: 'document-text-outline' },
    { path: 'push',      label: 'Push',      icon: 'notifications-outline' },
    { path: 'email',     label: 'Email',     icon: 'mail-outline' },
  ];
}
