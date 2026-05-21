import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

/**
 * Reusable header for each admin page. Pairs a big title with an optional
 * subtitle and projects a trailing slot for actions (refresh / new / etc.).
 */
@Component({
  selector: 'app-admin-page-header',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="admin-page-header">
      <div>
        <h1 class="admin-page-header__title">{{ title }}</h1>
        <p *ngIf="subtitle" class="admin-page-header__subtitle">{{ subtitle }}</p>
      </div>
      <div class="admin-page-header__actions">
        <ng-content></ng-content>
      </div>
    </header>
  `,
  styles: [`
    .admin-page-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 12px;
      margin-bottom: 20px;
      flex-wrap: wrap;
    }
    .admin-page-header__title {
      font-family: var(--sabios-font-display, inherit);
      font-weight: 800;
      font-size: 26px;
      letter-spacing: -0.02em;
      margin: 0;
    }
    .admin-page-header__subtitle {
      margin: 4px 0 0;
      color: #64748b;
      font-size: 13px;
    }
    .admin-page-header__actions {
      display: flex; gap: 8px; align-items: center;
    }
  `],
})
export class AdminPageHeaderComponent {
  @Input() public title = '';
  @Input() public subtitle?: string;
}
