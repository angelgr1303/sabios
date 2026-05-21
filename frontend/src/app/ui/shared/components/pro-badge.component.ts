import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Tiny gold "PRO" pill — used on PRO leagues and PRO-only prediction rows. */
@Component({
  selector: 'app-pro-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="sabios-pro-pill">PRO</span>`,
})
export class ProBadgeComponent {}
