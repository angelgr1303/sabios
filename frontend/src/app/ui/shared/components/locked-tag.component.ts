import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

/** Gray "Cerrada" pill rendered next to predictions whose lock time has passed. */
@Component({
  selector: 'app-locked-tag',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="sabios-locked-pill">{{ label }}</span>`,
})
export class LockedTagComponent {
  @Input() public label = 'Cerrada';
}
