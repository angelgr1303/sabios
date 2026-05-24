import { ChangeDetectionStrategy, Component, Input, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

/**
 * Glassy chip that surfaces the number of days remaining until a target date.
 *   <app-countdown-chip [targetDate]="'2026-06-11'" label="Mundial"></app-countdown-chip>
 *
 * Re-evaluates every minute so the chip stays in sync without a manual refresh.
 */
@Component({
  selector: 'app-countdown-chip',
  standalone: true,
  imports: [CommonModule, IonicModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      class="inline-flex items-center gap-2 rounded-full px-3 py-1.5
             bg-sabios-glass backdrop-blur-md ring-1 ring-white/15
             text-white text-xs font-semibold tracking-wide shadow-sabios-card
             leading-[1.25rem]">
      <ion-icon name="time-outline" class="text-sabios-accent text-base"></ion-icon>
      @if (days > 0) {
        <span class="opacity-90">{{ label }}</span>
        <span class="text-sabios-accent text-sm font-bold">{{ days }}</span>
        <span class="opacity-90">{{ days === 1 ? 'día' : 'días' }}</span>
      } @else if (days === 0) {
        <span class="text-sabios-accent font-bold uppercase tracking-wider">¡Hoy!</span>
      } @else {
        <span class="opacity-90">{{ label }} en curso</span>
      }
    </span>
  `,
})
export class CountdownChipComponent implements OnInit, OnDestroy {
  /** Target date as an ISO string (YYYY-MM-DD or full ISO). */
  @Input() public targetDate: string | Date | null = null;
  @Input() public label = 'Faltan';

  public days = 0;
  private timer: ReturnType<typeof setInterval> | null = null;

  public ngOnInit(): void {
    this.recalc();
    // Update every minute — cheap and keeps the chip honest at midnight rollovers.
    this.timer = setInterval(() => this.recalc(), 60_000);
  }

  public ngOnDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  private recalc(): void {
    if (!this.targetDate) { this.days = -1; return; }
    const target = new Date(this.targetDate).getTime();
    const now    = Date.now();
    if (Number.isNaN(target)) { this.days = -1; return; }
    this.days = Math.ceil((target - now) / 86_400_000);
  }
}
