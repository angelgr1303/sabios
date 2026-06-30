import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';

export type ThemePreference = 'light' | 'dark' | 'system';

const STORAGE_KEY = '__sabios_theme__';

/**
 * Applies and persists the user's preferred colour scheme. Reads
 * `localStorage` synchronously so the boot is flicker-free.
 *
 * - `light` / `dark`  — force the respective theme.
 * - `system`          — follow `prefers-color-scheme` and react to changes.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private pref: ThemePreference = 'system';
  private mediaQuery: MediaQueryList | null = null;
  private mediaListener: ((e: MediaQueryListEvent) => void) | null = null;

  constructor() {
    this.pref = this.readStoredPreference();
    this.apply();
  }

  public getPreference(): ThemePreference {
    return this.pref;
  }

  public setPreference(value: ThemePreference): void {
    this.pref = value;
    try { localStorage.setItem(STORAGE_KEY, value); } catch { /* ignore */ }
    this.apply();
  }

  /** Returns the effective theme actually rendered (resolves `system`). */
  public effective(): 'light' | 'dark' {
    if (this.pref === 'system') {
      return this.systemPrefersDark() ? 'dark' : 'light';
    }
    return this.pref;
  }

  private readStoredPreference(): ThemePreference {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
    } catch { /* ignore */ }
    return 'system';
  }

  private systemPrefersDark(): boolean {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  /**
   * Keeps the native status bar in sync with the active theme. No-op on web
   * (the plugin isn't available, calls are swallowed). The bar overlays the
   * webview (edge-to-edge): screens already pad with `env(safe-area-inset-top)`.
   *
   * `Style.Light` renders white text/icons (for the navy brand headers),
   * `Style.Dark` renders dark text (for light backgrounds). On Android the bar
   * has no overlay, so we also paint its background to match the header.
   */
  private syncStatusBar(dark: boolean): void {
    if (!Capacitor.isNativePlatform()) return;
    StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }).catch(() => undefined);
    if (Capacitor.getPlatform() === 'android') {
      StatusBar.setBackgroundColor({ color: dark ? '#0e1e34' : '#0b1d3a' }).catch(() => undefined);
      // White status-bar text on the navy bar in both themes.
      StatusBar.setStyle({ style: Style.Dark }).catch(() => undefined);
    }
  }

  private apply(): void {
    const dark = this.effective() === 'dark';
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', dark);
      document.body?.classList.toggle('dark', dark);
    }

    this.syncStatusBar(dark);

    // Manage live updates when in "system" mode.
    if (this.mediaListener && this.mediaQuery) {
      this.mediaQuery.removeEventListener?.('change', this.mediaListener);
      this.mediaListener = null;
    }
    if (this.pref === 'system' && typeof window !== 'undefined' && window.matchMedia) {
      this.mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      this.mediaListener = () => this.apply();
      this.mediaQuery.addEventListener?.('change', this.mediaListener);
    }
  }
}
