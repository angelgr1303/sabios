import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { Meta, Title } from '@angular/platform-browser';
import { TranslocoModule, TranslocoService } from '@ngneat/transloco';
import { Subscription } from 'rxjs';

import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';

interface Phase {
  key: string;
}

interface Venue {
  city: string;
  stadium: string;
  country: string;
}

/**
 * SEO landing page: "Calendario del Mundial 2026".
 *
 * Public, no auth required. All content is statically rendered (no @if guards)
 * so search engines can crawl the full page. Dates and venues are based on
 * confirmed FIFA information for the 2026 World Cup.
 */
@Component({
  selector: 'app-calendario-mundial-page',
  standalone: true,
  imports: [CommonModule, RouterLink, IonicModule, TranslocoModule, SabiosHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
    <app-sabios-header [title]="t('calendario.header')" backHref="/landing" [transparent]="true"></app-sabios-header>
    <ion-content class="ion-no-padding" [scrollY]="true">
      <div class="relative w-full overflow-x-hidden text-white bg-sabios-hero">

        <!-- Background grid -->
        <div class="absolute inset-0 pointer-events-none opacity-[0.07]"
             style="background-image:
               linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px),
               linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px);
               background-size: 32px 32px;">
        </div>

        <!-- Spotlight glows -->
        <div class="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-sabios-accent/20 blur-[60px] pointer-events-none"></div>
        <div class="absolute -bottom-32 -left-32 w-96 h-96 rounded-full bg-blue-500/20 blur-[60px] pointer-events-none"></div>

        <div class="relative z-10 px-5 pt-24 pb-12"
             style="padding-bottom: calc(3rem + env(safe-area-inset-bottom));">

          <!-- H1 -->
          <h1 class="font-display text-2xl font-extrabold tracking-tight leading-tight text-center mb-6">
            {{ t('calendario.h1') }}
          </h1>

          <!-- Intro -->
          <div class="max-w-xl mx-auto space-y-4 text-sm text-white/80 leading-relaxed mb-8">
            <p [innerHTML]="t('calendario.intro.p1')"></p>
            <p>
              {{ t('calendario.intro.p2Before') }}
              <a routerLink="/mundial/grupos" class="text-sabios-accent underline font-semibold">{{ t('calendario.intro.p2Link') }}</a>
              {{ t('calendario.intro.p2After') }}
            </p>
          </div>

          <!-- Phases timeline -->
          <div class="max-w-xl mx-auto mb-10">
            <h2 class="font-display text-lg font-extrabold tracking-tight mb-4">
              {{ t('calendario.phases.title') }}
            </h2>
            <div class="space-y-3">
              <div *ngFor="let phase of phases"
                   class="flex gap-4 rounded-2xl bg-white/[0.06] backdrop-blur-md ring-1 ring-white/10 p-4">
                <div class="shrink-0 w-2 rounded-full bg-sabios-gold"></div>
                <div class="flex-1">
                  <h3 class="font-display text-base font-extrabold tracking-tight">{{ t('calendario.phases.' + phase.key + '.name') }}</h3>
                  <p class="text-sm text-sabios-accent font-semibold mt-0.5">{{ t('calendario.phases.' + phase.key + '.dates') }}</p>
                  <p class="text-xs text-white/65 mt-1">{{ t('calendario.phases.' + phase.key + '.detail') }}</p>
                </div>
              </div>
            </div>
          </div>

          <!-- Venues / Sedes -->
          <div class="max-w-xl mx-auto mb-10">
            <h2 class="font-display text-lg font-extrabold tracking-tight mb-4">
              {{ t('calendario.venues.title') }}
            </h2>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div *ngFor="let venue of venues"
                   class="rounded-2xl bg-white/[0.06] ring-1 ring-white/10 p-4">
                <div class="flex items-center gap-2 mb-1">
                  <span class="text-lg leading-none">{{ venue.country === 'USA' ? '\u{1F1FA}\u{1F1F8}' : venue.country === 'MEX' ? '\u{1F1F2}\u{1F1FD}' : '\u{1F1E8}\u{1F1E6}' }}</span>
                  <span class="font-display text-sm font-extrabold">{{ venue.city }}</span>
                </div>
                <p class="text-xs text-white/60">{{ venue.stadium }}</p>
              </div>
            </div>
          </div>

          <!-- Key dates summary -->
          <div class="max-w-xl mx-auto mb-10">
            <div class="rounded-2xl bg-white/[0.06] ring-1 ring-white/10 p-5">
              <h3 class="font-display text-base font-extrabold tracking-tight mb-3">{{ t('calendario.keyDates.title') }}</h3>
              <ul class="space-y-2 text-sm text-white/80">
                <li class="flex justify-between">
                  <span>{{ t('calendario.keyDates.opening.label') }}</span>
                  <span class="text-sabios-accent font-semibold">{{ t('calendario.keyDates.opening.date') }}</span>
                </li>
                <li class="flex justify-between">
                  <span>{{ t('calendario.keyDates.groupStageEnd.label') }}</span>
                  <span class="text-sabios-accent font-semibold">{{ t('calendario.keyDates.groupStageEnd.date') }}</span>
                </li>
                <li class="flex justify-between">
                  <span>{{ t('calendario.keyDates.knockoutStart.label') }}</span>
                  <span class="text-sabios-accent font-semibold">{{ t('calendario.keyDates.knockoutStart.date') }}</span>
                </li>
                <li class="flex justify-between">
                  <span>{{ t('calendario.keyDates.semiFinals.label') }}</span>
                  <span class="text-sabios-accent font-semibold">{{ t('calendario.keyDates.semiFinals.date') }}</span>
                </li>
                <li class="flex justify-between">
                  <span>{{ t('calendario.keyDates.thirdPlace.label') }}</span>
                  <span class="text-sabios-accent font-semibold">{{ t('calendario.keyDates.thirdPlace.date') }}</span>
                </li>
                <li class="flex justify-between border-t border-white/10 pt-2">
                  <span class="font-bold text-white">{{ t('calendario.keyDates.final.label') }}</span>
                  <span class="text-sabios-accent font-bold">{{ t('calendario.keyDates.final.date') }}</span>
                </li>
              </ul>
            </div>
          </div>

          <!-- Internal links -->
          <div class="max-w-xl mx-auto mb-8">
            <div class="rounded-2xl bg-white/[0.06] ring-1 ring-white/10 p-4">
              <h3 class="font-display text-sm font-extrabold mb-2">{{ t('calendario.more.title') }}</h3>
              <ul class="space-y-2 text-sm">
                <li>
                  <a routerLink="/mundial/grupos" class="text-sabios-accent underline">
                    {{ t('calendario.more.groupsLink') }}
                  </a>
                </li>
                <li>
                  <a routerLink="/landing" class="text-sabios-accent underline">
                    {{ t('calendario.more.homeLink') }}
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <!-- CTA -->
          <div class="max-w-md mx-auto text-center">
            <div class="rounded-3xl bg-white/[0.08] backdrop-blur-md ring-1 ring-white/15 p-6">
              <h2 class="font-display text-xl font-extrabold tracking-tight mb-2">
                {{ t('calendario.cta.title') }}
              </h2>
              <p class="text-sm text-white/70 mb-4">
                {{ t('calendario.cta.subtitle') }}
              </p>
              <a routerLink="/auth/register"
                 class="inline-block w-full py-4 rounded-2xl bg-sabios-gold text-sabios-primary
                        font-bold text-base tracking-wide shadow-sabios-glow text-center
                        hover:brightness-105 active:scale-[0.98] transition-all">
                {{ t('calendario.cta.button') }}
              </a>
              <p class="text-[11px] text-white/40 mt-3">
                {{ t('calendario.cta.disclaimer') }}
              </p>
            </div>
          </div>

          <!-- Footer -->
          <div class="mt-8 text-center text-[10px] text-white/30 select-none space-y-1">
            <p class="uppercase tracking-[0.22em]">{{ t('calendario.footer.tagline') }}</p>
            <a routerLink="/privacy" class="text-white/40 hover:text-white/60 underline cursor-pointer">
              {{ t('calendario.footer.privacy') }}
            </a>
          </div>
        </div>
      </div>
    </ion-content>
    </ng-container>
  `,
  styles: [`
    :host { --ion-background-color: #04102a; }
    ion-content { --background: #04102a; }
  `],
})
export class CalendarioMundialPage implements OnInit, OnDestroy {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly transloco = inject(TranslocoService);
  private metaSub?: Subscription;

  public readonly phases: Phase[] = [
    { key: 'groupStage' },
    { key: 'roundOf32' },
    { key: 'roundOf16' },
    { key: 'quarterFinals' },
    { key: 'semiFinals' },
    { key: 'thirdPlace' },
    { key: 'final' },
  ];

  public readonly venues: Venue[] = [
    // USA (11 cities)
    { city: 'Nueva York / Nueva Jersey', stadium: 'MetLife Stadium', country: 'USA' },
    { city: 'Los Angeles', stadium: 'SoFi Stadium', country: 'USA' },
    { city: 'Dallas', stadium: 'AT&T Stadium', country: 'USA' },
    { city: 'San Francisco', stadium: 'Levi\'s Stadium', country: 'USA' },
    { city: 'Miami', stadium: 'Hard Rock Stadium', country: 'USA' },
    { city: 'Atlanta', stadium: 'Mercedes-Benz Stadium', country: 'USA' },
    { city: 'Seattle', stadium: 'Lumen Field', country: 'USA' },
    { city: 'Houston', stadium: 'NRG Stadium', country: 'USA' },
    { city: 'Philadelphia', stadium: 'Lincoln Financial Field', country: 'USA' },
    { city: 'Kansas City', stadium: 'Arrowhead Stadium', country: 'USA' },
    { city: 'Boston / Foxborough', stadium: 'Gillette Stadium', country: 'USA' },
    // Mexico (2 cities)
    { city: 'Ciudad de Mexico', stadium: 'Estadio Azteca', country: 'MEX' },
    { city: 'Guadalajara', stadium: 'Estadio Akron', country: 'MEX' },
    { city: 'Monterrey', stadium: 'Estadio BBVA', country: 'MEX' },
    // Canada (2 cities)
    { city: 'Toronto', stadium: 'BMO Field', country: 'CAN' },
    { city: 'Vancouver', stadium: 'BC Place', country: 'CAN' },
  ];

  public ngOnInit(): void {
    // selectTranslate (unlike the synchronous translate()) waits until the
    // active language's translations are actually loaded before it emits, and
    // re-emits on every language change. Plain translate() in ngOnInit raced
    // the loader and set the tab title to the raw key (e.g. "calendario.meta.title")
    // on a cold direct entry — which is exactly how these SEO pages are reached
    // from a search engine.
    this.metaSub = this.transloco
      .selectTranslate<string[]>(['calendario.meta.title', 'calendario.meta.description', 'calendario.meta.keywords'])
      .subscribe(([title, description, keywords]) => {
        this.title.setTitle(title);
        this.meta.updateTag({ name: 'description', content: description });
        this.meta.updateTag({ name: 'keywords', content: keywords });
      });
  }

  public ngOnDestroy(): void {
    this.metaSub?.unsubscribe();
  }
}
