import { Directive, OnDestroy } from '@angular/core';
import { Observable, Subject, Subscription } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

/**
 * Base component with built-in auto-unsubscribe.
 *
 * Extend this class and use `this.subscribe(observable$, callback)` — all
 * subscriptions are automatically cleaned up on destroy.
 */
@Directive()
export abstract class BaseComponent implements OnDestroy {
  private readonly destroy$ = new Subject<void>();

  public ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /** Subscribes to an observable, auto-unsubscribing on destroy. */
  protected subscribe<T>(source$: Observable<T>, next: (value: T) => void): Subscription {
    return source$.pipe(takeUntil(this.destroy$)).subscribe(next);
  }
}
