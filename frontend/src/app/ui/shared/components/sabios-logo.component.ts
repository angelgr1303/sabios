import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

/**
 * Animated Sabios mark — brain + football combo with a subtle gold glow ring.
 * Used on the landing hero and at the top of auth pages / headers.
 */
@Component({
  selector: 'app-sabios-logo',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      class="relative inline-flex items-center justify-center select-none"
      [style.width.px]="size"
      [style.height.px]="size"
      aria-hidden="true">
      <!-- Outer glow ring -->
      <span
        class="absolute inset-0 rounded-full bg-sabios-gold opacity-60 blur-2xl animate-glow">
      </span>
      <!-- Inner shimmer disc -->
      <span
        class="absolute inset-2 rounded-full ring-1 ring-white/20 bg-sabios-glass backdrop-blur-md">
      </span>
      <!-- Emoji mark -->
      <span
        class="relative leading-none"
        [style.fontSize.px]="size * 0.55">
        🧠⚽
      </span>
    </span>
  `,
})
export class SabiosLogoComponent {
  @Input() public size = 96;
}
