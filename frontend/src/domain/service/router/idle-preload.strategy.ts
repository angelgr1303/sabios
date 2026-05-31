import { Injectable } from '@angular/core';
import { PreloadingStrategy, Route } from '@angular/router';
import { Observable, of, timer } from 'rxjs';
import { mergeMap } from 'rxjs/operators';

/**
 * Preloads lazy route chunks only after the page is past its first paint,
 * and never on data-saver or 2G connections.
 *
 * Replaces `PreloadAllModules`, which started downloading EVERY lazy chunk
 * (admin, user, predictions, SEO…) immediately after the initial navigation.
 * On a low-end device + slow 4G that flooded the network and main thread
 * exactly while the public landing should have been painting — the #1 cause
 * of the landing's ~7.6 s LCP (the hero logo only paints once Angular has
 * booted and removed the opaque `#_boot` splash).
 *
 * Net effect: the anonymous landing visitor no longer pays to warm chunks
 * they will never reach, while in-app navigation stays near-instant because
 * the chunks are still preloaded — just a couple of seconds later, once the
 * page is interactive.
 *
 * Rollback: restore `withPreloading(PreloadAllModules)` in app.config.ts and
 * delete this file.
 */
@Injectable({ providedIn: 'root' })
export class IdlePreloadStrategy implements PreloadingStrategy {
  /** Delay before background preloading kicks in (ms). */
  private static readonly DELAY_MS = 2500;

  public preload(_route: Route, load: () => Observable<unknown>): Observable<unknown> {
    const conn = (navigator as unknown as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (conn?.saveData) return of(null);
    if (conn?.effectiveType && /2g/.test(conn.effectiveType)) return of(null);

    return timer(IdlePreloadStrategy.DELAY_MS).pipe(mergeMap(() => load()));
  }
}
