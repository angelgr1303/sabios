import { ApplicationConfig, importProvidersFrom, APP_INITIALIZER } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideHttpClient, withInterceptorsFromDi, HTTP_INTERCEPTORS } from '@angular/common/http';
import { provideAnimations } from '@angular/platform-browser/animations';
import { IonicStorageModule } from '@ionic/storage-angular';
import { provideIonicAngular } from '@ionic/angular/standalone';
import { Drivers } from '@ionic/storage';

import { JwtInterceptor } from '@domain/service/network/jwt.interceptor';
import { Bootstrap } from '@domain/service/bootstrap/bootstrap';
import { appRoutes } from './app.routes';

export function bootstrapFactory(bootstrap: Bootstrap): () => Promise<void> {
  return () => bootstrap.bootstrap();
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(appRoutes, withComponentInputBinding()),
    provideHttpClient(withInterceptorsFromDi()),
    provideAnimations(),
    provideIonicAngular({ mode: 'md' }),
    importProvidersFrom(
      IonicStorageModule.forRoot({
        name: '__app__',
        driverOrder: [Drivers.IndexedDB, Drivers.LocalStorage],
      }),
    ),
    { provide: HTTP_INTERCEPTORS, useClass: JwtInterceptor, multi: true },
    {
      provide: APP_INITIALIZER,
      useFactory: bootstrapFactory,
      deps: [Bootstrap],
      multi: true,
    },
  ],
};
