import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { Meta, Title } from '@angular/platform-browser';
import { TranslocoModule, TranslocoService } from '@ngneat/transloco';
import { Subscription } from 'rxjs';

import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';

interface GroupTeam {
  flag: string;
  /** Stable translation key (slug); looked up under `grupos.teams.*`. */
  key: string;
}

interface Group {
  letter: string;
  teams: GroupTeam[];
}

/**
 * SEO landing page: "Grupos del Mundial 2026".
 *
 * Public, no auth required. All content is statically rendered (no @if guards)
 * so search engines can crawl the full page. Teams are realistic predictions
 * based on FIFA rankings and expected qualification — the official draw has
 * not yet been confirmed.
 */
@Component({
  selector: 'app-grupos-mundial-page',
  standalone: true,
  imports: [CommonModule, RouterLink, IonicModule, TranslocoModule, SabiosHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
    <app-sabios-header [title]="t('grupos.header')" backHref="/landing" [transparent]="true"></app-sabios-header>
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
            {{ t('grupos.h1') }}
          </h1>

          <!-- Intro paragraphs -->
          <div class="max-w-xl mx-auto space-y-4 text-sm text-white/80 leading-relaxed mb-8">
            <p [innerHTML]="t('grupos.intro.p1')"></p>
            <p>{{ t('grupos.intro.p2') }}</p>
            <p>
              {{ t('grupos.intro.p3Before') }}
              <a routerLink="/mundial/calendario" class="text-sabios-accent underline font-semibold">{{ t('grupos.intro.p3Link') }}</a>
              {{ t('grupos.intro.p3After') }}
            </p>
          </div>

          <!-- Groups grid -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl mx-auto mb-10">
            <div *ngFor="let group of groups"
                 class="rounded-2xl bg-white/[0.06] backdrop-blur-md ring-1 ring-white/10 p-4">
              <div class="flex items-center gap-2 mb-3">
                <div class="w-8 h-8 rounded-full bg-sabios-gold text-sabios-primary
                            flex items-center justify-center font-display font-extrabold text-sm">
                  {{ group.letter }}
                </div>
                <span class="font-display text-base font-extrabold tracking-tight">
                  {{ t('grupos.groupLabel', { letter: group.letter }) }}
                </span>
              </div>
              <ul class="space-y-2">
                <li *ngFor="let team of group.teams"
                    class="flex items-center gap-3 text-sm text-white/90">
                  <span class="text-xl leading-none">{{ team.flag }}</span>
                  <span>{{ t('grupos.teams.' + team.key) }}</span>
                </li>
              </ul>
            </div>
          </div>

          <!-- Internal links -->
          <div class="max-w-xl mx-auto mb-8">
            <div class="rounded-2xl bg-white/[0.06] ring-1 ring-white/10 p-4">
              <h3 class="font-display text-sm font-extrabold mb-2">{{ t('grupos.more.title') }}</h3>
              <ul class="space-y-2 text-sm">
                <li>
                  <a routerLink="/mundial/calendario" class="text-sabios-accent underline">
                    {{ t('grupos.more.calendarLink') }}
                  </a>
                </li>
                <li>
                  <a routerLink="/landing" class="text-sabios-accent underline">
                    {{ t('grupos.more.homeLink') }}
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <!-- CTA -->
          <div class="max-w-md mx-auto text-center">
            <div class="rounded-3xl bg-white/[0.08] backdrop-blur-md ring-1 ring-white/15 p-6">
              <h2 class="font-display text-xl font-extrabold tracking-tight mb-2">
                {{ t('grupos.cta.title') }}
              </h2>
              <p class="text-sm text-white/70 mb-4">
                {{ t('grupos.cta.subtitle') }}
              </p>
              <a routerLink="/auth/register"
                 class="inline-block w-full py-4 rounded-2xl bg-sabios-gold text-sabios-primary
                        font-bold text-base tracking-wide shadow-sabios-glow text-center
                        hover:brightness-105 active:scale-[0.98] transition-all">
                {{ t('grupos.cta.button') }}
              </a>
              <p class="text-[11px] text-white/40 mt-3">
                {{ t('grupos.cta.disclaimer') }}
              </p>
            </div>
          </div>

          <!-- Footer -->
          <div class="mt-8 text-center text-[10px] text-white/30 select-none space-y-1">
            <p class="uppercase tracking-[0.22em]">{{ t('grupos.footer.tagline') }}</p>
            <a routerLink="/privacy" class="text-white/40 hover:text-white/60 underline cursor-pointer">
              {{ t('grupos.footer.privacy') }}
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
export class GruposMundialPage implements OnInit, OnDestroy {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly transloco = inject(TranslocoService);
  private metaSub?: Subscription;

  public readonly groups: Group[] = [
    { letter: 'A', teams: [
      { flag: '\u{1F1E8}\u{1F1FF}', key: 'cze' },
      { flag: '\u{1F1F2}\u{1F1FD}', key: 'mex' },
      { flag: '\u{1F1FF}\u{1F1E6}', key: 'rsa' },
      { flag: '\u{1F1F0}\u{1F1F7}', key: 'kor' },
    ]},
    { letter: 'B', teams: [
      { flag: '\u{1F1E7}\u{1F1E6}', key: 'bih' },
      { flag: '\u{1F1E8}\u{1F1E6}', key: 'can' },
      { flag: '\u{1F1F6}\u{1F1E6}', key: 'qat' },
      { flag: '\u{1F1E8}\u{1F1ED}', key: 'sui' },
    ]},
    { letter: 'C', teams: [
      { flag: '\u{1F1E7}\u{1F1F7}', key: 'bra' },
      { flag: '\u{1F1F2}\u{1F1E6}', key: 'mar' },
      { flag: '\u{1F1ED}\u{1F1F9}', key: 'hai' },
      { flag: '\u{1F3F4}\u{E0067}\u{E0062}\u{E0073}\u{E0063}\u{E0074}\u{E007F}', key: 'sco' },
    ]},
    { letter: 'D', teams: [
      { flag: '\u{1F1F9}\u{1F1F7}', key: 'tur' },
      { flag: '\u{1F1FA}\u{1F1F8}', key: 'usa' },
      { flag: '\u{1F1F5}\u{1F1FE}', key: 'par' },
      { flag: '\u{1F1E6}\u{1F1FA}', key: 'aus' },
    ]},
    { letter: 'E', teams: [
      { flag: '\u{1F1E9}\u{1F1EA}', key: 'ger' },
      { flag: '\u{1F1E8}\u{1F1FC}', key: 'cuw' },
      { flag: '\u{1F1E8}\u{1F1EE}', key: 'civ' },
      { flag: '\u{1F1EA}\u{1F1E8}', key: 'ecu' },
    ]},
    { letter: 'F', teams: [
      { flag: '\u{1F1F8}\u{1F1EA}', key: 'swe' },
      { flag: '\u{1F1F3}\u{1F1F1}', key: 'ned' },
      { flag: '\u{1F1EF}\u{1F1F5}', key: 'jpn' },
      { flag: '\u{1F1F9}\u{1F1F3}', key: 'tun' },
    ]},
    { letter: 'G', teams: [
      { flag: '\u{1F1E7}\u{1F1EA}', key: 'bel' },
      { flag: '\u{1F1EA}\u{1F1EC}', key: 'egy' },
      { flag: '\u{1F1EE}\u{1F1F7}', key: 'irn' },
      { flag: '\u{1F1F3}\u{1F1FF}', key: 'nzl' },
    ]},
    { letter: 'H', teams: [
      { flag: '\u{1F1EA}\u{1F1F8}', key: 'esp' },
      { flag: '\u{1F1E8}\u{1F1FB}', key: 'cpv' },
      { flag: '\u{1F1F8}\u{1F1E6}', key: 'ksa' },
      { flag: '\u{1F1FA}\u{1F1FE}', key: 'uru' },
    ]},
    { letter: 'I', teams: [
      { flag: '\u{1F1EE}\u{1F1F6}', key: 'irq' },
      { flag: '\u{1F1EB}\u{1F1F7}', key: 'fra' },
      { flag: '\u{1F1F8}\u{1F1F3}', key: 'sen' },
      { flag: '\u{1F1F3}\u{1F1F4}', key: 'nor' },
    ]},
    { letter: 'J', teams: [
      { flag: '\u{1F1E6}\u{1F1F7}', key: 'arg' },
      { flag: '\u{1F1E9}\u{1F1FF}', key: 'alg' },
      { flag: '\u{1F1E6}\u{1F1F9}', key: 'aut' },
      { flag: '\u{1F1EF}\u{1F1F4}', key: 'jor' },
    ]},
    { letter: 'K', teams: [
      { flag: '\u{1F1E8}\u{1F1E9}', key: 'cod' },
      { flag: '\u{1F1F5}\u{1F1F9}', key: 'por' },
      { flag: '\u{1F1FA}\u{1F1FF}', key: 'uzb' },
      { flag: '\u{1F1E8}\u{1F1F4}', key: 'col' },
    ]},
    { letter: 'L', teams: [
      { flag: '\u{1F1EC}\u{1F1E7}', key: 'eng' },
      { flag: '\u{1F1ED}\u{1F1F7}', key: 'cro' },
      { flag: '\u{1F1EC}\u{1F1ED}', key: 'gha' },
      { flag: '\u{1F1F5}\u{1F1E6}', key: 'pan' },
    ]},
  ];

  public ngOnInit(): void {
    // selectTranslate (unlike the synchronous translate()) waits until the
    // active language's translations are actually loaded before it emits, and
    // re-emits on every language change. Plain translate() in ngOnInit raced
    // the loader and set the tab title to the raw key (e.g. "grupos.meta.title")
    // on a cold direct entry — which is exactly how these SEO pages are reached
    // from a search engine.
    this.metaSub = this.transloco
      .selectTranslate<string[]>(['grupos.meta.title', 'grupos.meta.description', 'grupos.meta.keywords'])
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
