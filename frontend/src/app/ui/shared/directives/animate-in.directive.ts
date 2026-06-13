import {
  AfterViewInit,
  Directive,
  ElementRef,
  Input,
  OnDestroy,
  inject,
} from '@angular/core';

import { prefersReducedMotion } from '@domain/function/animation.helper';

/**
 * `appAnimateIn` — declarative, GPU-friendly entrance animation.
 *
 * Drop it on any element to fade+rise it into view once, with an optional
 * stagger so lists cascade. Effects are compositor-only (transform/opacity),
 * one-shot (no idle/battery cost), and `will-change` is removed the moment the
 * animation ends. Honours `prefers-reduced-motion` by skipping entirely
 * (element shows immediately — no flash, no CLS, the layout slot never moves).
 *
 * Usage:
 *   <div appAnimateIn>…</div>                      // default fade-rise
 *   <div appAnimateIn variant="pop">…</div>        // scale pop-in
 *   <div appAnimateIn variant="slide">…</div>      // slide from right
 *
 *   @for (item of items; track item.id; let i = $index) {
 *     <div appAnimateIn [animateInIndex]="i">…</div>  // staggered cascade
 *   }
 *
 * The visual primitives live in styles.scss (`.sb-animate-in*`, `@keyframes
 * sb-*`) so timing/easing are tuned in one place.
 */
@Directive({
  selector: '[appAnimateIn]',
  standalone: true,
})
export class AnimateInDirective implements AfterViewInit, OnDestroy {
  private readonly host = inject(ElementRef<HTMLElement>);

  /** Stagger index — multiplied by {@link animateInStagger} for the delay. */
  @Input() public animateInIndex = 0;

  /** Per-item stagger in ms (capped so long lists don't drag). */
  @Input() public animateInStagger = 55;

  /** Entrance style: fade-rise (default), `pop` (scale) or `slide`. */
  @Input() public variant: 'rise' | 'pop' | 'slide' = 'rise';

  private timer: ReturnType<typeof setTimeout> | null = null;

  public ngAfterViewInit(): void {
    const el = this.host.nativeElement;

    if (prefersReducedMotion()) {
      // No motion: ensure the element is plainly visible and carries no GPU hint.
      el.classList.add('sb-animate-in', 'sb-done');
      return;
    }

    el.classList.add('sb-animate-in');
    if (this.variant === 'pop') el.classList.add('sb-pop');
    else if (this.variant === 'slide') el.classList.add('sb-slide');

    // Cap total stagger at ~440ms so a long list still finishes quickly.
    const delay = Math.min(this.animateInIndex, 8) * this.animateInStagger;

    const start = (): void => {
      el.classList.add('sb-run');
      const onEnd = (): void => {
        // Remove will-change + lock the final visible state once we're done.
        el.classList.remove('sb-run', 'sb-pop', 'sb-slide');
        el.classList.add('sb-done');
        el.removeEventListener('animationend', onEnd);
      };
      el.addEventListener('animationend', onEnd);
    };

    if (delay > 0) this.timer = setTimeout(start, delay);
    else start();
  }

  public ngOnDestroy(): void {
    if (this.timer) clearTimeout(this.timer);
  }
}
