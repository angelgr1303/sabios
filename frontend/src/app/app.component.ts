import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { IonicModule } from '@ionic/angular';
import { addIcons } from 'ionicons';
import * as allIcons from 'ionicons/icons';
import { App, URLOpenListenerEvent } from '@capacitor/app';

import { Router } from '@domain/ionic/router';
import { Toast } from '@domain/ionic/toast.ionic';
import { PwaUpdateService } from '@domain/service/pwa-update/pwa-update.service';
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

  public ngOnInit(): void {
    // Watch for new PWA bundles and prompt the user to reload — solves the
    // "stuck on old version until reinstall" problem on iOS Safari.
    this.pwaUpdate.init();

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
