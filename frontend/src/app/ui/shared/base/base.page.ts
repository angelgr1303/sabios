import { Directive, inject } from '@angular/core';
import { ActivatedRoute, Params } from '@angular/router';
import { BaseComponent } from './base.component';
import { Router } from '@domain/ionic/router';
import { Loading } from '@domain/ionic/loading.ionic';
import { Toast } from '@domain/ionic/toast.ionic';
import { Alert } from '@domain/ionic/alert.ionic';

/**
 * Base page component.
 *
 * Provides common injections and conveniences for any page:
 *  - Wrapped Angular `Router` with history tracking and `goBack()`.
 *  - Ionic wrappers (loading, toast, alert).
 *  - Auto-unsubscribe on destroy (via `BaseComponent`).
 */
@Directive()
export abstract class BasePage extends BaseComponent {
  protected readonly route = inject(ActivatedRoute);
  protected readonly router = inject(Router);
  protected readonly loading = inject(Loading);
  protected readonly toast = inject(Toast);
  protected readonly alert = inject(Alert);

  /** Convenience: reactive route params stream. */
  protected params$(): Params {
    return this.route.snapshot.params;
  }

  /** Convenience: read a route param by key. */
  protected paramOrNull(key: string): string | null {
    return this.route.snapshot.paramMap.get(key);
  }
}
