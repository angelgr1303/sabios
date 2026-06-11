import { Injectable, inject } from '@angular/core';
import { Router as AngularRouter, NavigationEnd, UrlTree, NavigationExtras } from '@angular/router';
import { filter } from 'rxjs/operators';

/**
 * Wrapper around Angular's `Router` that also tracks navigation history,
 * enabling reliable `goBack()` behavior in hybrid apps.
 */
@Injectable({ providedIn: 'root' })
export class Router {
  private readonly angularRouter = inject(AngularRouter);
  private readonly history: string[] = [];

  constructor() {
    this.angularRouter.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((event) => this.history.push(event.urlAfterRedirects));
  }

  public navigate(commands: unknown[], extras?: NavigationExtras): Promise<boolean> {
    return this.angularRouter.navigate(commands, extras);
  }

  public navigateByUrl(url: string | UrlTree, extras?: NavigationExtras): Promise<boolean> {
    return this.angularRouter.navigateByUrl(url, extras);
  }

  /**
   * Navigate while REPLACING the page we're leaving in the tracked history, so
   * a later `goBack()` skips it. Use for defensive on-load redirects (a page
   * that decides it shouldn't be shown and bounces elsewhere) — otherwise the
   * bounced-from page stays in history and the back button ping-pongs into it.
   */
  public replace(commands: unknown[], extras?: NavigationExtras): Promise<boolean> {
    this.history.pop(); // drop the current (to-be-replaced) entry
    return this.angularRouter.navigate(commands, { ...extras, replaceUrl: true });
  }

  public canGoBack(): boolean {
    return this.history.length > 1;
  }

  public goBack(fallback: string = '/'): Promise<boolean> {
    if (this.canGoBack()) {
      this.history.pop(); // remove current
      const previous = this.history.pop() ?? fallback;
      return this.angularRouter.navigateByUrl(previous);
    }
    return this.angularRouter.navigateByUrl(fallback);
  }

  public generateUrl(commands: unknown[]): string {
    return this.angularRouter.createUrlTree(commands).toString();
  }

  public currentUrl(): string {
    return this.angularRouter.url;
  }
}
