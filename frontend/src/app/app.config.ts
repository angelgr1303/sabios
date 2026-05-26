import { ApplicationConfig, importProvidersFrom, APP_INITIALIZER, isDevMode } from '@angular/core';
import { provideRouter, withComponentInputBinding, withPreloading, PreloadAllModules } from '@angular/router';
import { provideHttpClient, withInterceptorsFromDi, HTTP_INTERCEPTORS } from '@angular/common/http';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideServiceWorker } from '@angular/service-worker';
import { IonicStorageModule } from '@ionic/storage-angular';
import { IonicModule } from '@ionic/angular';
import { Drivers } from '@ionic/storage';
import { provideTransloco } from '@ngneat/transloco';

import { JwtInterceptor } from '@domain/service/network/jwt.interceptor';
import { Bootstrap } from '@domain/service/bootstrap/bootstrap';
import { TranslocoHttpLoader } from './core/transloco.loader';
import { appRoutes } from './app.routes';

export function bootstrapFactory(bootstrap: Bootstrap): () => Promise<void> {
  return () => Promise.race([
    bootstrap.bootstrap(),
    new Promise<void>((resolve) => setTimeout(resolve, 6000)),
  ]);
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
    // iOS mode keeps the look consistent across iOS + Android. IonicModule.forRoot()
    // is what actually registers every ion-* custom element with the browser —
    // the standalone provideIonicAngular() path doesn't auto-register them, so
    // ion-input was rendering as an empty element with no native <input> inside
    // (no keyboard, no scroll). forRoot fixes that AND keeps mode=ios.
    importProvidersFrom(
      IonicModule.forRoot({ mode: 'ios' }),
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
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode() && !/iPhone|iPad|iPod/.test(navigator.userAgent),
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
};
