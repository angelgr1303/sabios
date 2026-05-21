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
      <img
        src="assets/icons/icon-192x192.png"
        alt=""
        loading="lazy"
        [style.width.px]="size"
        [style.height.px]="size"
        class="rounded-2xl shadow-sabios-glow ring-1 ring-white/15" />
    </span>
  `,
})
export class SabiosLogoComponent {
  @Input() public size = 96;
}
