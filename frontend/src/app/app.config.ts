import { ApplicationConfig, importProvidersFrom, APP_INITIALIZER, isDevMode } from '@angular/core';
import { provideRouter, withComponentInputBinding, withPreloading, PreloadAllModules } from '@angular/router';
import { provideHttpClient, withInterceptorsFromDi, HTTP_INTERCEPTORS } from '@angular/common/http';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideServiceWorker } from '@angular/service-worker';
import { IonicStorageModule } from '@ionic/storage-angular';
import { provideIonicAngular } from '@ionic/angular/standalone';
import { Drivers } from '@ionic/storage';
import { provideTransloco } from '@ngneat/transloco';

import { JwtInterceptor } from '@domain/service/network/jwt.interceptor';
import { Bootstrap } from '@domain/service/bootstrap/bootstrap';
import { TranslocoHttpLoader } from './core/transloco.loader';
import { appRoutes } from './app.routes';

export function bootstrapFactory(bootstrap: Bootstrap): () => Promise<void> {
  return () => bootstrap.bootstrap();
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(
      appRoutes,
      withComponentInputBinding(),
      withPreloading(PreloadAllModules),
    ),
    provideHttpClient(withInterceptorsFromDi()),
    provideAnimations(),
    // iOS mode keeps the look consistent across iOS + Android.
    provideIonicAngular({ mode: 'ios' }),
    importProvidersFrom(
      IonicStorageModule.forRoot({
        name: '__sabios__',
        driverOrder: [Drivers.IndexedDB, Drivers.LocalStorage],
      }),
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
    // Register the PWA service worker — only in production builds. The dev
    // server doesn't compile ngsw-worker.js anyway. The 30s registration
    // delay gives the app a chance to bootstrap before SW takes over.
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
};
