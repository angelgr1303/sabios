import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Translation, TranslocoLoader } from '@ngneat/transloco';
import { firstValueFrom } from 'rxjs';

import { ES } from '@domain/i18n/es';

/**
 * Spanish is embedded inline so it never depends on a network fetch.
 * Other languages are loaded from `/assets/i18n/{lang}.json`.
 */
@Injectable({ providedIn: 'root' })
export class TranslocoHttpLoader implements TranslocoLoader {
  private readonly http = inject(HttpClient);

  public getTranslation(lang: string): Promise<Translation> {
    if (lang === 'es') return Promise.resolve(ES);
    return firstValueFrom(this.http.get<Translation>(`/assets/i18n/${lang}.json`));
  }
}
