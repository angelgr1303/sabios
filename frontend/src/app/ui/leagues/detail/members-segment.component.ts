import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { EmptyStateComponent } from '@app/ui/shared/components/empty-state.component';
import { ProBadgeComponent } from '@app/ui/shared/components/pro-badge.component';

// TODO(merge): real models from sibling agent.
interface MemberLike {
  userId: string;
  displayName: string;
  role: 'owner' | 'member';
  points?: number;
  avatarUrl?: string;
}

@Component({
  selector: 'app-members-segment',
  standalone: true,
  imports: [CommonModule, IonicModule, EmptyStateComponent, ProBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (members.length === 0) {
      <app-empty-state
        icon="people-outline"
        title="Sin miembros"
        subtitle="Comparte el código de invitación para llenar tu liga.">
      </app-empty-state>
    } @else {
      <ion-list inset="true" class="sabios-card">
        @for (m of members; track m.userId) {
          <ion-item lines="full">
            <div slot="start"
                 class="w-10 h-10 rounded-full bg-sabios-primary text-white font-bold flex items-center justify-center">
              {{ (m.displayName || '?').charAt(0).toUpperCase() }}
            </div>
            <ion-label>
              <h3 class="font-semibold flex items-center gap-2">
                {{ m.displayName }}
                @if (m.role === 'owner') {
                  <span class="text-xs uppercase tracking-wider font-bold text-sabios-accent">Owner</span>
                }
              </h3>
              <p class="text-sm text-sabios-muted">{{ m.points ?? 0 }} pts</p>
            </ion-label>
            @if (canKick(m)) {
              <ion-button slot="end" color="danger" fill="clear" (click)="kick(m)">
                <ion-icon name="remove-circle-outline"></ion-icon>
              </ion-button>
            }
          </ion-item>
        }
      </ion-list>
    }
  `,
})
export class MembersSegmentComponent {
  @Input() public leagueId: string | null = null;
  @Input() public isOwner = false;
  @Input() public currentUserId: string | null = null;

  public members: MemberLike[] = []; // TODO(merge): bind to MembershipApi.

  protected canKick(m: MemberLike): boolean {
    return this.isOwner && m.role !== 'owner' && m.userId !== this.currentUserId;
  }

  protected kick(_m: MemberLike): void {
    // TODO(P1): kick action. Confirm + call MembershipApi.kick(leagueId, userId).
  }
}
