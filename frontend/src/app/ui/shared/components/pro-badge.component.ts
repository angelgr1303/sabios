import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

/**
 * Tiny gold "PRO" pill — used on PRO leagues and PRO-only prediction rows.
 *
 * Accepts an optional `tier` input so the same component can render the
 * brighter "PLATINUM" variant for the top-tier upgrade.
 */
@Component({
  selector: 'app-pro-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (tier === 'platinum') {
      <span class="sabios-pro-pill sabios-platinum-pill">PLATINUM</span>
    } @else {
      <span class="sabios-pro-pill">PRO</span>
    }
  `,
  styles: [`
    .sabios-platinum-pill {
      background: linear-gradient(135deg, #f9d976, #f39f86);
      box-shadow: 0 0 12px rgba(244, 201, 93, 0.6);
      color: #0b1d3a;
      letter-spacing: 0.1em;
    }
  `],
})
export class ProBadgeComponent {
  @Input() public tier: 'pro' | 'platinum' = 'pro';
}
