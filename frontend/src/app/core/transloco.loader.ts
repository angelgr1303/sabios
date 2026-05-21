import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Translation, TranslocoLoader } from '@ngneat/transloco';
import { firstValueFrom } from 'rxjs';

/**
 * Loads Transloco translation files from `/assets/i18n/{lang}.json`.
 * Used by `provideTransloco` in `app.config.ts`.
 */
@Injectable({ providedIn: 'root' })
export class TranslocoHttpLoader implements TranslocoLoader {
  private readonly http = inject(HttpClient);

  public getTranslation(lang: string): Promise<Translation> {
    return firstValueFrom(this.http.get<Translation>(`/assets/i18n/${lang}.json`));
  }
}
