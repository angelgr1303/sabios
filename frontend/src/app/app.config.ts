import { ApplicationConfig, importProvidersFrom, APP_INITIALIZER, LOCALE_ID, isDevMode } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeEs from '@angular/common/locales/es';
import { provideRouter, withComponentInputBinding, withPreloading, RouteReuseStrategy } from '@angular/router';
import { provideHttpClient, withInterceptorsFromDi, HTTP_INTERCEPTORS } from '@angular/common/http';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideServiceWorker } from '@angular/service-worker';
import { IonicModule, IonicRouteStrategy } from '@ionic/angular';
import { provideTransloco } from '@ngneat/transloco';
import { Capacitor } from '@capacitor/core';

import { JwtInterceptor } from '@domain/service/network/jwt.interceptor';
import { Bootstrap } from '@domain/service/bootstrap/bootstrap';
import { AnalyticsService } from '@domain/service/analytics/analytics.service';
import { IdlePreloadStrategy } from '@domain/service/router/idle-preload.strategy';
import { TranslocoHttpLoader } from './core/transloco.loader';
import { appRoutes } from './app.routes';

export function bootstrapFactory(bootstrap: Bootstrap): () => Promise<void> {
  return () => bootstrap.bootstrap();
}

// La app es Spanish-first: los pipes `date`/`number` deben renderizar meses,
// horas y separadores en es-ES (sin esto caen al en-US de fábrica).
registerLocaleData(localeEs);

export const appConfig: ApplicationConfig = {
  providers: [
    { provide: LOCALE_ID, useValue: 'es' },
    provideRouter(
      appRoutes,
      withComponentInputBinding(),
      withPreloading(IdlePreloadStrategy),
    ),
    provideHttpClient(withInterceptorsFromDi()),
    provideAnimations(),
    // REQUIRED for <ion-router-outlet> page-stack management. In standalone
    // bootstrap, IonicModule.forRoot() does NOT register this strategy (only
    // NgModule-based IonicModule did), so without it Ionic runs on Angular's
    // default RouteReuseStrategy. The outlet then can't track its view stack,
    // which broke `navigateByUrl(previous)` back-navigations app-wide — the
    // header back arrow (app-sabios-header) silently no-op'd on many screens
    // (create-league, league settings, …). This one provider fixes all of them.
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
    // iOS mode keeps the look consistent across iOS + Android. IonicModule.forRoot()
    // is what actually registers every ion-* custom element with the browser —
    // the standalone provideIonicAngular() path doesn't auto-register them, so
    // ion-input was rendering as an empty element with no native <input> inside
    // (no keyboard, no scroll). forRoot fixes that AND keeps mode=ios.
    importProvidersFrom(
      IonicModule.forRoot({ mode: 'ios' }),
    ),
    provideTransloco({
      config: {
        availableLangs: ['es', 'en'],
        defaultLang: 'es',
        fallbackLang: 'es',
        reRenderOnLangChange: true,
        prodMode: !isDevMode(),
      },
      loader: TranslocoHttpLoader,
    }),
    { provide: HTTP_INTERCEPTORS, useClass: JwtInterceptor, multi: true },
    {
      provide: APP_INITIALIZER,
      useFactory: bootstrapFactory,
      deps: [Bootstrap],
      multi: true,
    },
    {
      // Non-blocking: schedules GA4 (UTM/campaign attribution) for after-load;
      // returns immediately so it never delays app start or the landing LCP.
      provide: APP_INITIALIZER,
      useFactory: (analytics: AnalyticsService) => () => { analytics.init(); },
      deps: [AnalyticsService],
      multi: true,
    },
    provideServiceWorker('ngsw-worker.js', {
      // Disabled in dev, on iOS Safari PWA (SW quirks handled in index.html),
      // and inside the native shell — Capacitor serves the bundle from disk, so
      // a service worker adds nothing and its update/cache cycle would fight the
      // Capgo OTA updater. The web/PWA on Android + desktop keeps it.
      enabled:
        !isDevMode() &&
        !Capacitor.isNativePlatform() &&
        !/iPhone|iPad|iPod/.test(navigator.userAgent),
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
};
