import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

/** Gold pill showing a point total — e.g. "+12" on a leaderboard delta. */
@Component({
  selector: 'app-points-pill',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="sabios-points-pill">{{ prefix }}{{ value }} pts</span>`,
})
export class PointsPillComponent {
  @Input() public value = 0;
  @Input() public prefix = '';
}
