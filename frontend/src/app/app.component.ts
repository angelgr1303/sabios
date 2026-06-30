import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { IonicModule } from '@ionic/angular';
import { addIcons } from 'ionicons';
import * as allIcons from 'ionicons/icons';
import { App, URLOpenListenerEvent } from '@capacitor/app';
import { SplashScreen } from '@capacitor/splash-screen';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

import { Router } from '@domain/ionic/router';
import { Toast } from '@domain/ionic/toast.ionic';
import { PwaUpdateService } from '@domain/service/pwa-update/pwa-update.service';
import { PlatformService } from '@domain/service/platform/platform.service';
import { HapticsService } from '@domain/service/haptics/haptics.service';
import { AdBannerComponent } from '@app/ui/shared/components/ad-banner.component';

// Register every Ionicon globally so any `<ion-icon name="...">` in any
// standalone component renders without needing per-component addIcons.
addIcons(allIcons as unknown as { [k: string]: string });

// Register the branded SabiCoin SVG as a custom ionicon so it can be used
// as a toast icon (`icon: 'sabicoin'`) without activating global HTML in alerts.
addIcons({ sabicoin: '/assets/icons/sabicoin.svg' });

/**
 * App root. Wires up `sabios://` deep links to the corresponding routes:
 *
 *   sabios://join/{code}                 -> /leagues/join?code={code}
 *   sabios://premium/success?leagueId=X  -> /leagues/X  + success toast
 *   sabios://premium/cancel?leagueId=X   -> /leagues/X/upgrade + cancel toast
 *
 * App initialization (auth restore + post-login hydration) runs from
 * `APP_INITIALIZER` in `app.config.ts` via `Bootstrap.bootstrap()`.
 */
@Component({
  selector: 'app-root',
  standalone: true,
  imports: [IonicModule, AdBannerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-app>
      <ion-router-outlet></ion-router-outlet>
      <!-- Global ad banner. Shows only to FREE-tier users on in-app content
           screens: it self-hides on public marketing/SEO routes (the only
           routes an anonymous visitor can reach) and for users who own at
           least one paid league. See AdBannerComponent.isNonContentRoute. -->
      <app-ad-banner></app-ad-banner>
    </ion-app>
  `,
})
export class AppComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly toast = inject(Toast);
  private readonly pwaUpdate = inject(PwaUpdateService);
  private readonly platform = inject(PlatformService);
  private readonly haptics = inject(HapticsService);

  public ngOnInit(): void {
    // On the web/PWA, watch for new bundles and prompt to reload. Inside the
    // native shell there is no service worker (see app.config.ts) and updates
    // ship via Capgo OTA, so skip it.
    if (this.platform.isWeb) {
      this.pwaUpdate.init();
    }

    if (this.platform.isNative) {
      this.initNativeShell();
    }

    // `@capacitor/app` is a no-op on web; safe to register unconditionally.
    App.addListener('appUrlOpen', (event: URLOpenListenerEvent) => {
      this.handleDeepLink(event.url).catch((err) => {
        // eslint-disable-next-line no-console
        console.error('Deep link error:', err);
      });
    }).catch(() => {
      /* plugin unavailable (e.g. SSR) — ignore. */
    });
  }

  /**
   * Native-only shell setup. The status bar style is driven by ThemeService;
   * here we just dismiss the native splash once the first frame is painted, so
   * the brand splash fades straight into the rendered app with no white flash.
   * `launchAutoHide:false` (capacitor.config.ts) keeps it up until this runs.
   */
  private initNativeShell(): void {
    // Tell Capgo this bundle booted successfully; without this call a freshly
    // downloaded OTA bundle is considered broken and rolled back on next launch.
    CapacitorUpdater.notifyAppReady().catch(() => undefined);

    requestAnimationFrame(() => {
      setTimeout(() => {
        SplashScreen.hide({ fadeOutDuration: 350 }).catch(() => undefined);
      }, 180);
    });

    // Global tactile feedback: one delegated listener gives every pressable
    // element (the app-wide `.sb-press` convention + ion-buttons/tabs) a light
    // tap on touch-down — native feel with zero per-screen wiring. The service
    // already no-ops under prefers-reduced-motion.
    document.addEventListener(
      'pointerdown',
      (ev) => {
        const target = ev.target as HTMLElement | null;
        if (target?.closest('.sb-press, ion-tab-button, ion-back-button, .sb-haptic')) {
          this.haptics.tap();
        }
      },
      { passive: true, capture: true },
    );
  }

  private async handleDeepLink(url: string): Promise<void> {
    if (!url || !url.startsWith('sabios://')) return;

    // Parse the custom-scheme URL into { path, query }.
    const stripped = url.replace(/^sabios:\/\//, '');
    const [pathPart, queryPart] = stripped.split('?');
    const segments = pathPart.split('/').filter(Boolean);
    const query = new URLSearchParams(queryPart ?? '');

    // sabios://join/{code}
    if (segments[0] === 'join' && segments[1]) {
      await this.router.navigate(['/leagues/join'], { queryParams: { code: segments[1] } });
      return;
    }

    // sabios://premium/success?leagueId=X
    if (segments[0] === 'premium' && segments[1] === 'success') {
      const leagueId = query.get('leagueId');
      if (leagueId) {
        await this.router.navigate(['/leagues', leagueId]);
        await this.toast.show('¡Liga PRO activada!', 'success');
      }
      return;
    }

    // sabios://premium/cancel?leagueId=X
    if (segments[0] === 'premium' && segments[1] === 'cancel') {
      const leagueId = query.get('leagueId');
      if (leagueId) {
        await this.router.navigate(['/leagues', leagueId, 'upgrade']);
        await this.toast.show('Compra cancelada', 'warning');
      }
      return;
    }
  }
}
