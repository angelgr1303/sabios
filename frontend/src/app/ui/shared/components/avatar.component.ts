import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

/**
 * Circle avatar with initials + a deterministic background colour derived
 * from the supplied id (so the same user always gets the same colour).
 * Renders 1 or 2 initials from a display name; falls back to "?".
 */
@Component({
  selector: 'app-avatar',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (avatarUrl) {
      <img
        [src]="avatarUrl"
        [attr.alt]="displayName ?? ''"
        class="inline-block rounded-full object-cover shadow-sabios-card ring-2 ring-white/40"
        [style.width.px]="size"
        [style.height.px]="size" />
    } @else {
      <span
        class="inline-flex items-center justify-center rounded-full text-white font-bold select-none shadow-sabios-card ring-2 ring-white/40"
        [style.width.px]="size"
        [style.height.px]="size"
        [style.fontSize.px]="size * 0.4"
        [style.background]="bgStyle()">
        {{ initials() }}
      </span>
    }
  `,
})
export class AvatarComponent {
  @Input() public displayName: string | null | undefined = null;
  @Input() public userId: string | null | undefined = null;
  @Input() public avatarUrl: string | null | undefined = null;
  @Input() public size = 40;

  /** Curated palette — kept on-brand (navy/gold neighbours + saturated brights). */
  private static readonly PALETTE = [
    '#0b1d3a', '#1a3258', '#1f9d55', '#dc2626', '#7c3aed', '#0ea5e9',
    '#db2777', '#ea580c', '#0f766e', '#4338ca', '#b45309', '#15803d',
  ];

  protected initials(): string {
    const src = (this.displayName ?? '').trim();
    if (!src) return '?';
    const parts = src.split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  }

  protected bgStyle(): string {
    const key = (this.userId ?? this.displayName ?? '?').toString();
    let hash = 0;
    for (let i = 0; i < key.length; i++) {
      hash = (hash * 31 + key.charCodeAt(i)) | 0;
    }
    const idx = Math.abs(hash) % AvatarComponent.PALETTE.length;
    const c1 = AvatarComponent.PALETTE[idx];
    const c2 = AvatarComponent.PALETTE[(idx + 3) % AvatarComponent.PALETTE.length];
    return `linear-gradient(135deg, ${c1}, ${c2})`;
  }
}
