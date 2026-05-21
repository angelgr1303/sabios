import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

/**
 * Generic empty-state block: large icon, title, subtitle, optional CTA.
 * Drop it inside any `<ion-content>` when a list/table has zero items.
 */
@Component({
  selector: 'app-empty-state',
  standalone: true,
  imports: [CommonModule, IonicModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col items-center justify-center text-center px-6 py-16 gap-3">
      <ion-icon [name]="icon" class="text-6xl text-sabios-muted"></ion-icon>
      <h2 class="text-xl font-semibold text-sabios-primary">{{ title }}</h2>
      @if (subtitle) {
        <p class="text-sabios-muted max-w-xs">{{ subtitle }}</p>
      }
      @if (ctaLabel) {
        <ion-button color="secondary" (click)="cta.emit()" class="mt-4">
          {{ ctaLabel }}
        </ion-button>
      }
    </div>
  `,
})
export class EmptyStateComponent {
  @Input() public icon = 'cube-outline';
  @Input() public title = '';
  @Input() public subtitle = '';
  @Input() public ctaLabel = '';
  @Output() public readonly cta = new EventEmitter<void>();
}
