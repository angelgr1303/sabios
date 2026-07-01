import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { distinctUntilChanged, map } from 'rxjs/operators';

/**
 * Lets any screen force-hide the ad banner for as long as it is on screen,
 * regardless of the user's tier — e.g. PLATINUM league pages, which are a
 * premium context where ads must never appear (they also used to overlap the
 * PLATINUM prediction sections at the bottom of the match page).
 *
 * Ref-counted so nested/overlapping suppressors compose safely: the banner is
 * hidden while the count is > 0. Callers MUST pair every {@link suppress} with a
 * {@link release} (typically in `ionViewWillEnter` / `ionViewWillLeave`).
 */
@Injectable({ providedIn: 'root' })
export class AdSuppressionService {
  private readonly count = new BehaviorSubject<number>(0);

  /** Emits `true` while at least one screen is suppressing ads. */
  public readonly suppressed$: Observable<boolean> = this.count.pipe(
    map((c) => c > 0),
    distinctUntilChanged(),
  );

  public suppress(): void {
    this.count.next(this.count.value + 1);
  }

  public release(): void {
    this.count.next(Math.max(0, this.count.value - 1));
  }
}
