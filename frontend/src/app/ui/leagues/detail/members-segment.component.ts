import { ChangeDetectionStrategy, Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { ScrollingModule } from '@angular/cdk/scrolling';

import { AvatarComponent } from '@app/ui/shared/components/avatar.component';
import { ProBadgeComponent } from '@app/ui/shared/components/pro-badge.component';
import { LeagueApi, LeagueMember } from '@domain/service/api/league.api';
import { League, isPlatinum } from '@domain/model/league.model';
import { defer } from '@domain/function/promise.helper';
import { defaultError } from '@domain/function/bus.helper';
import { BaseComponent } from '@app/ui/shared/base/base.component';
import { Alert } from '@domain/ionic/alert.ionic';
import { Toast } from '@domain/ionic/toast.ionic';

@Component({
  selector: 'app-members-segment',
  standalone: true,
  imports: [CommonModule, IonicModule, ScrollingModule, AvatarComponent, ProBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (members.length === 0) {
      <!-- Empty state with invite CTA so the owner can fill the league. -->
      <div class="mx-2 mt-3 rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 p-6 text-center">
        <div class="text-5xl mb-3">🪑</div>
        <h3 class="font-display text-lg font-extrabold text-sabios-primary">Aún sin sabios</h3>
        <p class="text-sm text-sabios-muted mt-1">
          Comparte el código o el enlace para que tus amigos se unan.
        </p>
        @if (league?.inviteCode) {
          <div class="mt-5 flex flex-col items-center gap-3">
            <button type="button" (click)="copyCode()"
              class="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-sabios-bg
                     ring-1 ring-black/5 hover:bg-white transition-all">
              <ion-icon name="key-outline" class="text-sabios-accent"></ion-icon>
              <span class="font-mono text-lg tracking-[0.3em] font-bold text-sabios-primary">
                {{ league!.inviteCode }}
              </span>
              <ion-icon name="copy-outline" class="text-sabios-muted"></ion-icon>
            </button>
            <button type="button" (click)="shareInvite()"
              class="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl
                     bg-sabios-gold text-sabios-primary font-extrabold
                     shadow-sabios-glow active:scale-95 transition-all">
              <ion-icon name="share-social"></ion-icon>
              Compartir enlace
            </button>
          </div>
        }
      </div>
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
              [avatarUrl]="m.avatarUrl"
              [size]="42">
            </app-avatar>
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-2">
                <span class="font-bold text-sabios-primary truncate">{{ m.displayName || 'Sabio' }}</span>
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
              <span class="text-xs text-sabios-muted">
                Desde {{ joinedLabel(m.joinedAt) }}
              </span>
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

      <!-- Invite card under the list, always available to grow the league. -->
      @if (league?.inviteCode) {
        <div class="mx-2 mt-4 rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 p-4
                    flex items-center gap-3">
          <button type="button" (click)="copyCode()"
            class="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl
                   bg-sabios-bg ring-1 ring-black/5 hover:bg-white transition-all">
            <ion-icon [name]="codeCopied ? 'checkmark-circle' : 'key-outline'" [class.text-sabios-accent]="!codeCopied" [class.text-green-500]="codeCopied"></ion-icon>
            <span class="font-mono text-base tracking-[0.3em] font-bold" [class.text-sabios-primary]="!codeCopied" [class.text-green-600]="codeCopied">
              {{ codeCopied ? 'Copiado' : league!.inviteCode }}
            </span>
          </button>
          <button type="button" (click)="shareInvite()"
            class="px-4 py-2 rounded-xl bg-sabios-gold text-sabios-primary font-extrabold
                   shadow-sabios-glow active:scale-95 transition-all
                   inline-flex items-center gap-1.5">
            <ion-icon name="share-social"></ion-icon>
            Compartir
          </button>
        </div>
      }
    }

    <!-- Owner-only: custom crest image upload (PLATINUM) -->
    @if (isOwner) {
      <div class="mx-2 mt-6 rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5 p-4">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-3">
            @if (league?.crestImageUrl) {
              <img [src]="league!.crestImageUrl" class="w-12 h-12 rounded-xl object-cover ring-1 ring-black/10" alt="" />
            } @else {
              <div class="w-12 h-12 rounded-xl bg-sabios-bg ring-1 ring-black/5 flex items-center justify-center text-2xl">
                {{ league?.crestEmoji || '⚽' }}
              </div>
            }
            <div>
              <p class="font-bold text-sabios-primary text-sm">Icono de la liga</p>
              <p class="text-xs text-sabios-muted">Sube una imagen personalizada</p>
            </div>
          </div>
          @if (isPlatinumLeague()) {
            <label
              class="px-3 py-2 rounded-xl bg-sabios-gold text-sabios-primary font-bold text-sm
                     shadow-sabios-glow active:scale-95 transition-all cursor-pointer
                     inline-flex items-center gap-1.5">
              <ion-icon name="image-outline"></ion-icon>
              Cambiar
              <input type="file" accept="image/*" class="hidden"
                     (change)="onCrestFileSelected($event)" />
            </label>
          } @else {
            <div class="flex items-center gap-2">
              <app-pro-badge tier="platinum"></app-pro-badge>
              <span class="text-xs text-sabios-muted">Requerido</span>
            </div>
          }
        </div>
      </div>
    }

    <!-- Owner-only destructive action lives ONLY inside the Members tab. -->
    @if (isOwner) {
      <div class="mx-2 mt-8 rounded-2xl bg-white shadow-sabios-card ring-1 ring-black/5
                  border border-red-100 p-4 flex items-center justify-between">
        <div>
          <p class="font-bold text-sabios-danger">Zona peligrosa</p>
          <p class="text-xs text-sabios-muted">Borrar la liga es irreversible.</p>
        </div>
        <button type="button" (click)="deleteRequested.emit()"
          class="px-3 py-2 rounded-xl bg-red-50 text-sabios-danger font-bold text-sm
                 hover:bg-red-100 active:scale-95 transition-all">
          Borrar liga
        </button>
      </div>
    }
  `,
})
export class MembersSegmentComponent extends BaseComponent implements OnChanges {
  @Input() public leagueId: string | null = null;
  @Input() public isOwner = false;
  @Input() public currentUserId: string | null = null;
  @Input() public league: League | null = null;

  @Output() public deleteRequested = new EventEmitter<void>();

  private readonly leagueApi = inject(LeagueApi);
  private readonly alert = inject(Alert);
  private readonly toast = inject(Toast);

  public members: LeagueMember[] = [];

  public ngOnChanges(changes: SimpleChanges): void {
    if (changes['leagueId'] && this.leagueId) {
      defer(async () => {
        try {
          const detail = await this.leagueApi.fetchDetail(this.leagueId!);
          this.members = detail.members ?? [];
          this.cdr.markForCheck();
        } catch {
          /* keep empty list */
        }
      });
    }
  }

  protected canKick(m: LeagueMember): boolean {
    return this.isOwner && m.role !== 'owner' && m.userId !== this.currentUserId;
  }

  protected async kick(m: LeagueMember): Promise<void> {
    if (!this.leagueId) return;
    const leagueId = this.leagueId;
    const memberName = m.displayName || 'este miembro';
    const doKick = async () => {
      try {
        await this.leagueApi.kick({ leagueId, memberId: m.userId });
        const detail = await this.leagueApi.fetchDetail(leagueId);
        this.members = detail.members ?? [];
        this.cdr.markForCheck();
        await this.toast.show(`${memberName} expulsado`, 'success');
      } catch (err) {
        await this.alert.show({
          header: 'Error',
          message: defaultError(err),
          buttons: ['OK'],
        });
      }
    };
    await this.alert.show({
      header: `Expulsar a ${memberName}`,
      message: 'Esta persona perderá el acceso a la liga y sus predicciones se conservarán.',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Sí, expulsar', role: 'destructive', handler: () => { void doKick(); } },
      ],
    });
  }

  protected joinedLabel(iso?: string): string {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  protected codeCopied = false;

  protected async copyCode(): Promise<void> {
    if (!this.league?.inviteCode) return;
    try {
      await navigator.clipboard.writeText(this.league.inviteCode);
      this.codeCopied = true;
      this.cdr.markForCheck();
      setTimeout(() => { this.codeCopied = false; this.cdr.markForCheck(); }, 2000);
    } catch {
      /* clipboard blocked — ignore */
    }
  }

  protected async shareInvite(): Promise<void> {
    if (!this.league) return;
    const code = this.league.inviteCode;
    const name = this.league.name;
    const url = `${window.location.origin}/leagues/join?code=${code}`;
    const text = `Únete a "${name}" en Sabios 🧠⚽ con el código ${code}: ${url}`;

    if (navigator.share) {
      try {
        await navigator.share({ title: `Sabios — ${name}`, text, url });
        return;
      } catch {
        /* user cancelled or share unavailable */
      }
    }
    // Fallback: open WhatsApp web/app with the prefilled message.
    const wa = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(wa, '_blank');
  }

  protected isPlatinumLeague(): boolean {
    return isPlatinum(this.league);
  }

  protected async onCrestFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input?.files?.[0];
    if (!file || !this.leagueId) return;
    // Reset input so re-selecting the same file triggers change.
    input.value = '';

    try {
      const absoluteUrl = await this.leagueApi.uploadCrestImage(this.leagueId, file);
      // Patch the local league reference so the UI updates immediately.
      if (this.league) {
        this.league = { ...this.league, crestImageUrl: absoluteUrl };
      }
      this.cdr.markForCheck();
      await this.toast.show('Icono actualizado', 'success');
    } catch (err: unknown) {
      const status = (err as { status?: number }).status;
      if (status === 402) {
        await this.alert.show({
          header: 'PLATINUM requerido',
          message: 'La imagen personalizada requiere Liga PLATINUM.',
          buttons: ['OK'],
        });
      } else {
        await this.alert.show({
          header: 'Error',
          message: defaultError(err),
          buttons: ['OK'],
        });
      }
    }
  }
}
