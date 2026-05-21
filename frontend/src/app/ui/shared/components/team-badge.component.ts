import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

// TODO(merge): `Team` model will come from the sibling agent at
// `@domain/model/tournament/team.model`. We keep a structural shape here so
// this component compiles standalone.
interface TeamLike {
  id?: string;
  name?: string;
  code?: string;
  crestUrl?: string;
}

/**
 * Team identifier strip: crest image (or initials fallback) + 3-letter code +
 * optional full name. Used inside match cards, prediction rows, group lists.
 */
@Component({
  selector: 'app-team-badge',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="inline-flex items-center gap-2 align-middle">
      @if (team?.crestUrl) {
        <img [src]="team!.crestUrl" alt="" class="w-6 h-6 rounded-sm object-contain" />
      } @else {
        <span
          class="w-6 h-6 rounded-sm bg-sabios-primary text-white text-[10px] font-bold flex items-center justify-center"
        >
          {{ (team?.code || '??').slice(0, 3) }}
        </span>
      }
      <span class="font-semibold text-sabios-primary">{{ team?.code || '???' }}</span>
      @if (showName && team?.name) {
        <span class="text-sm text-sabios-muted">{{ team!.name }}</span>
      }
    </span>
  `,
})
export class TeamBadgeComponent {
  @Input() public team: TeamLike | null = null;
  @Input() public showName = false;
}
