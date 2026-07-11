import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  Input,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, PopoverController } from '@ionic/angular';
import { Subject, Subscription } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

import { Reaction } from '@domain/model/reaction.model';
import { ReactionApi } from '@domain/service/api/reaction.api';
import { AuthStore } from '@domain/store/auth/auth.store';

type MatchStatus = 'scheduled' | 'live' | 'finished' | 'postponed' | 'cancelled';

interface EmojiGroup {
  emoji: string;
  count: number;
  users: string[];
  isMine: boolean;
}

/**
 * Displays emoji reaction chips under a prediction card.
 *
 * Features:
 *  - Groups reactions by emoji, showing count.
 *  - Highlights the current user's reaction.
 *  - Tapping an existing emoji adds/removes the user's reaction with that emoji.
 *  - "+" button opens a simple emoji popover for free-form emoji selection.
 *  - Only interactive when matchStatus is 'live' or 'finished'.
 */
@Component({
  selector: 'app-reaction-bar',
  standalone: true,
  imports: [CommonModule, IonicModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (isLocked) {
      <div class="flex items-center gap-1.5 mt-2 opacity-50">
        <span class="inline-flex items-center gap-1 px-2 py-1 rounded-full
                     bg-slate-100 dark:bg-white/10 text-xs font-semibold text-sabios-muted">
          <span>🔒</span>
          <span>Reacciones</span>
          <span class="text-[9px] font-bold text-sabios-accent ml-0.5">PLATINUM</span>
        </span>
      </div>
    } @else if (groups.length > 0 || canReact) {
      <div class="flex items-center gap-1.5 flex-wrap mt-2">
        @for (g of groups; track g.emoji) {
          <button
            type="button"
            (click)="onEmojiTap(g)"
            [disabled]="!canReact"
            [ngClass]="g.isMine ? 'ring-2 ring-sabios-accent bg-sabios-accent/10 dark:bg-sabios-accent/15' : ''"
            class="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-8 rounded-full
                   bg-slate-100 dark:bg-white/10 text-xs font-semibold
                   hover:bg-slate-200 dark:hover:bg-white/15 active:scale-95 transition-all
                   disabled:opacity-60 disabled:cursor-default"
            [attr.title]="g.users.join(', ')">
            <span>{{ g.emoji }}</span>
            <span class="text-sabios-muted">{{ g.count }}</span>
          </button>
        }
        @if (canReact) {
          <button
            type="button"
            (click)="openEmojiPicker($event)"
            class="relative inline-flex items-center justify-center w-8 h-8 rounded-full
                   bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-300 text-sm
                   hover:bg-slate-200 dark:hover:bg-white/15 active:scale-95 transition-all
                   after:content-[''] after:absolute after:-inset-1.5"
            aria-label="Reaccionar">
            +
          </button>
        }
      </div>
    }
  `,
})
export class ReactionBarComponent implements OnChanges, OnDestroy {
  @Input() public predictionId = '';
  @Input() public leagueId = '';
  @Input() public matchId = '';
  @Input() public matchStatus: MatchStatus = 'scheduled';
  @Input() public predictionOwnerId = '';
  @Input() public leagueTier: 'free' | 'pro' | 'platinum' = 'free';

  private readonly reactionApi = inject(ReactionApi);
  private readonly authStore = inject(AuthStore);
  private readonly popoverCtrl = inject(PopoverController);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroy$ = new Subject<void>();
  private sub: Subscription | null = null;

  public groups: EmojiGroup[] = [];
  public canReact = false;
  public isLocked = false;

  private myUserId = '';

  public ngOnChanges(changes: SimpleChanges): void {
    const me = this.authStore.syncMe();
    this.myUserId = me?.id ?? '';

    // Reactions are PLATINUM-only.
    this.isLocked = this.leagueTier !== 'platinum';

    // Can only react to others' predictions on live/finished matches in PLATINUM leagues.
    this.canReact =
      !this.isLocked &&
      (this.matchStatus === 'live' || this.matchStatus === 'finished') &&
      this.predictionOwnerId !== this.myUserId &&
      !!this.predictionId;

    // Re-subscribe when inputs change.
    if (changes['predictionId'] || changes['leagueId'] || changes['matchId']) {
      this.resubscribe();
    }
  }

  public ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private resubscribe(): void {
    this.sub?.unsubscribe();
    if (!this.leagueId || !this.matchId || !this.predictionId) {
      this.groups = [];
      return;
    }
    this.sub = this.reactionApi
      .forPrediction$(this.leagueId, this.matchId, this.predictionId)
      .pipe(takeUntil(this.destroy$))
      .subscribe((reactions) => {
        this.groups = this.buildGroups(reactions);
        this.cdr.markForCheck();
      });
  }

  private buildGroups(reactions: Reaction[]): EmojiGroup[] {
    const map = new Map<string, EmojiGroup>();
    for (const r of reactions) {
      let group = map.get(r.emoji);
      if (!group) {
        group = { emoji: r.emoji, count: 0, users: [], isMine: false };
        map.set(r.emoji, group);
      }
      group.count++;
      group.users.push(r.displayName);
      if (r.userId === this.myUserId) {
        group.isMine = true;
      }
    }
    return Array.from(map.values());
  }

  /** Tap on an existing emoji chip: toggle reaction. */
  public async onEmojiTap(group: EmojiGroup): Promise<void> {
    if (!this.canReact) return;
    if (group.isMine) {
      // Remove my reaction.
      await this.reactionApi.removeReaction(this.predictionId, this.leagueId, this.matchId);
    } else {
      // React with this emoji.
      await this.reactionApi.addReaction(this.predictionId, this.leagueId, this.matchId, group.emoji);
    }
  }

  /** Opens a simple emoji picker popover. */
  public async openEmojiPicker(ev: Event): Promise<void> {
    if (!this.canReact) return;

    const popover = await this.popoverCtrl.create({
      component: EmojiPickerPopoverComponent,
      event: ev,
      translucent: true,
      showBackdrop: true,
      cssClass: 'emoji-picker-popover',
    });
    await popover.present();

    const { data } = await popover.onDidDismiss<string>();
    if (data) {
      await this.reactionApi.addReaction(this.predictionId, this.leagueId, this.matchId, data);
    }
  }
}

/**
 * Simple emoji picker popover — a grid of common emojis.
 * Users can tap any emoji to react.
 */
@Component({
  selector: 'app-emoji-picker-popover',
  standalone: true,
  imports: [CommonModule, IonicModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-3">
      <div class="grid grid-cols-6 gap-2">
        @for (emoji of emojis; track emoji) {
          <button
            type="button"
            (click)="select(emoji)"
            class="w-11 h-11 flex items-center justify-center rounded-lg
                   text-xl hover:bg-slate-100 dark:hover:bg-white/10 active:scale-90 transition-all">
            {{ emoji }}
          </button>
        }
      </div>
    </div>
  `,
})
export class EmojiPickerPopoverComponent {
  private readonly popoverCtrl = inject(PopoverController);

  public readonly emojis = [
    '🔥', '👏', '😂', '🤯', '😎', '🙌',
    '💯', '🏆', '❤️', '😱', '🤡', '💀',
    '🤔', '👎', '🙊', '🎉', '😍', '🤣',
    '👀', '😔', '🙄', '🤷', '🙈', '😈',
  ];

  public select(emoji: string): void {
    this.popoverCtrl.dismiss(emoji);
  }
}
