import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

import { FlagPipe } from './flag.pipe';
import { TeamNamePipe } from './team-name.pipe';

// TODO(merge): `Team` model will come from the sibling agent at
// `@domain/model/tournament/team.model`. We keep a structural shape here so
// this component compiles standalone.
interface TeamLike {
  id?: string;
  name?: string;
  code?: string;
  crestUrl?: string;
  competitionCode?: string;
}

/**
 * Team identifier strip: flag emoji (from FIFA code), code pill, optional name.
 * Falls back to the team crest URL when available, then to a coloured initial
 * tile. Used inside match cards, prediction rows, group lists.
 */
@Component({
  selector: 'app-team-badge',
  standalone: true,
  imports: [CommonModule, FlagPipe, TeamNamePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="inline-flex items-center gap-2 align-middle">
      @if (team?.crestUrl) {
        <!-- Club teams (LaLiga/Champions) ship a crest image; country teams (WC)
             pass no crestUrl and fall through to the flag emoji below. -->
        <img [src]="team!.crestUrl!" alt=""
             class="w-6 h-6 object-contain select-none" />
      } @else if (team?.code) {
        <span class="text-2xl leading-none select-none" aria-hidden="true">
          {{ team!.code! | flag }}
        </span>
      } @else {
        <span
          class="w-7 h-7 rounded-md bg-sabios-primary text-white text-[10px] font-bold flex items-center justify-center">
          ??
        </span>
      }
      <span class="px-1.5 py-0.5 rounded-md bg-sabios-primary/10
                   text-sabios-primary text-[11px] font-extrabold tracking-wider">
        {{ team?.code || '???' }}
      </span>
      @if (showName && (team?.code || team?.name)) {
        <span class="text-sm font-semibold text-sabios-primary truncate">
          {{ team?.code | teamName : team?.name ?? null : team?.competitionCode }}
        </span>
      }
    </span>
  `,
})
export class TeamBadgeComponent {
  @Input() public team: TeamLike | null = null;
  @Input() public showName = false;
}
