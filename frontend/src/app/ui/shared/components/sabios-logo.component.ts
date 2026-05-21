import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

/**
 * In-app brand mark. Renders the same crest used as the PWA app icon
 * (gold base + navy banner with 3 stars + bold S) so the in-app logo
 * and the home-screen icon are visually identical.
 *
 * Previously used Unicode emojis (🧠⚽) which iOS rendered as empty
 * space on some devices — only the glow ring around them was visible
 * ("círculo con blur en el centro" bug).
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
      <!-- border-radius: 22% matches the SVG icon's own rx=112 on a 512
           canvas (≈21.9%) so the CSS clip + ring align exactly with the
           pixel corners of the PNG — without it the ring sits inside
           the PNG corner and creates a visible gap. -->
      <img
        src="assets/icons/icon-192x192.png"
        alt=""
        loading="lazy"
        [style.width.px]="size"
        [style.height.px]="size"
        style="border-radius: 22%;"
        class="shadow-sabios-glow ring-1 ring-white/15" />
    </span>
  `,
})
export class SabiosLogoComponent {
  @Input() public size = 96;
}
