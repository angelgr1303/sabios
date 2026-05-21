import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

/** Pulsing red dot used to flag live matches (and similar real-time states). */
@Component({
  selector: 'app-live-dot',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="relative inline-flex items-center" [style.width.px]="size" [style.height.px]="size">
      <span
        class="absolute inset-0 rounded-full bg-sabios-danger opacity-60 animate-live-pulse">
      </span>
      <span
        class="relative rounded-full bg-sabios-danger shadow-[0_0_10px_rgba(220,38,38,0.7)]"
        [style.width.px]="size"
        [style.height.px]="size">
      </span>
    </span>
  `,
})
export class LiveDotComponent {
  @Input() public size = 10;
}
