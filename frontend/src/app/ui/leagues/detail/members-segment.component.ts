import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

import { EmptyStateComponent } from '@app/ui/shared/components/empty-state.component';
import { AvatarComponent } from '@app/ui/shared/components/avatar.component';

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
  imports: [CommonModule, IonicModule, EmptyStateComponent, AvatarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (members.length === 0) {
      <app-empty-state
        icon="people-outline"
        title="Sin miembros"
        subtitle="Comparte el código de invitación para llenar tu liga.">
      </app-empty-state>
    } @else {
      <div class="mx-2 mt-3 rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 overflow-hidden">
        <h3 class="px-4 pt-4 pb-2 text-[11px] uppercase tracking-[0.18em] font-bold text-sabios-muted">
          {{ members.length }} {{ members.length === 1 ? 'sabio' : 'sabios' }} en la liga
        </h3>
        @for (m of members; track m.userId) {
          <div class="flex items-center gap-3 px-4 py-3 border-t border-slate-100">
            <app-avatar
              [displayName]="m.displayName"
              [userId]="m.userId"
              [size]="42">
            </app-avatar>
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-2">
                <span class="font-bold text-sabios-primary truncate">{{ m.displayName }}</span>
                @if (m.role === 'owner') {
                  <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full
                               bg-sabios-gold text-sabios-primary text-[10px] font-extrabold tracking-wider">
                    <span>👑</span> OWNER
                  </span>
                }
                @if (m.userId === currentUserId) {
                  <span class="inline-flex items-center px-1.5 py-0.5 rounded-full
                               bg-sabios-primary/10 text-sabios-primary text-[10px] font-bold tracking-wider">
                    TÚ
                  </span>
                }
              </div>
              <span class="text-xs text-sabios-muted">{{ m.points ?? 0 }} pts</span>
            </div>
            @if (canKick(m)) {
              <button
                type="button"
                (click)="kick(m)"
                class="w-9 h-9 rounded-full flex items-center justify-center
                       text-sabios-danger hover:bg-red-50 transition-colors">
                <ion-icon name="remove-circle-outline" class="text-xl"></ion-icon>
              </button>
            }
          </div>
        }
      </div>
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
