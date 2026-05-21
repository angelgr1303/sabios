import { ChangeDetectorRef, Directive, OnDestroy, inject } from '@angular/core';
import { Observable, Subject, Subscription } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

/**
 * Base component with built-in auto-unsubscribe and OnPush-aware change detection.
 *
 * Extend this class and use `this.subscribe(observable$, callback)` — all
 * subscriptions are automatically cleaned up on destroy AND `markForCheck()`
 * runs after each emission, so OnPush pages re-render without manual wiring.
 */
@Directive()
export abstract class BaseComponent implements OnDestroy {
  private readonly destroy$ = new Subject<void>();
  protected readonly cdr = inject(ChangeDetectorRef);

  public ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /**
   * Subscribes to an observable, auto-unsubscribing on destroy. After every
   * emission the component is marked for check, so OnPush change detection
   * picks the new state up without callers having to do it manually.
   */
  protected subscribe<T>(source$: Observable<T>, next: (value: T) => void): Subscription {
    return source$.pipe(takeUntil(this.destroy$)).subscribe((value) => {
      next(value);
      this.cdr.markForCheck();
    });
  }
}
