import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  inject,
  signal,
  ViewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { register } from 'swiper/element/bundle';

import { BasePage } from '@app/ui/shared/base/base.page';
import { SabiosLogoComponent } from '@app/ui/shared/components/sabios-logo.component';
import { HapticsService } from '@domain/service/haptics/haptics.service';

// Register the Swiper web components once, at module load. Idempotent.
register();

/** localStorage flag persisted once the user finishes (or skips) onboarding. */
const ONBOARDED_FLAG = '__sabios_onboarded__';

interface Slide {
  readonly emoji: string;
  readonly title: string;
  readonly subtitle: string;
  /** When true, render the brand logo instead of the emoji. */
  readonly logo?: boolean;
  /** When set, render this brand asset (e.g. the SabiCoin) instead of the emoji. */
  readonly image?: string;
}

/**
 * Premium full-screen intro carousel shown to first-time native users.
 *
 * Three slides over the navy brand gradient. A "Saltar" affordance and a
 * primary CTA both land the user on `/app-login`; the CTA advances the
 * carousel until the last slide, where it reads "Empezar". All motion is
 * token-driven and disabled under `prefers-reduced-motion`.
 */
@Component({
  selector: 'app-onboarding-page',
  standalone: true,
  imports: [CommonModule, IonicModule, SabiosLogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <ion-content class="ion-no-padding" [scrollY]="false">
      <div class="relative w-full h-full overflow-hidden bg-sabios-hero text-white">
        <!-- decorative spotlights -->
        <div class="absolute -top-24 -right-20 w-80 h-80 rounded-full bg-sabios-accent/20 blur-[60px] pointer-events-none"></div>
        <div class="absolute -bottom-28 -left-20 w-80 h-80 rounded-full bg-blue-500/20 blur-[65px] pointer-events-none"></div>

        <!-- Skip -->
        <button
          type="button"
          (click)="skip()"
          class="sb-skip absolute z-20 right-4 text-sm font-semibold text-white/70
                 hover:text-sabios-accent active:scale-95 transition-all px-3 py-2 rounded-full"
          style="top: calc(env(safe-area-inset-top) + 0.5rem);">
          Saltar
        </button>

        <div
          class="relative z-10 flex flex-col h-full"
          style="padding-top: calc(env(safe-area-inset-top) + 3.5rem);
                 padding-bottom: calc(env(safe-area-inset-bottom) + 1.25rem);">

          <swiper-container
            #swiper
            class="flex-1 w-full"
            pagination="true"
            pagination-clickable="true"
            speed="450"
            (swiperslidechange)="onSlideChange($event)">
            @for (slide of slides; track slide.title) {
              <swiper-slide class="h-full">
                <div class="sb-slide flex flex-col items-center justify-center h-full px-8 text-center gap-6">
                  <div class="sb-art flex items-center justify-center">
                    @if (slide.logo) {
                      <app-sabios-logo [size]="128" [priority]="true"></app-sabios-logo>
                    } @else if (slide.image) {
                      <img [src]="slide.image" alt="" width="120" height="120"
                           class="drop-shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
                           style="width:120px;height:120px;" />
                    } @else {
                      <span
                        class="text-[88px] leading-none drop-shadow-[0_8px_24px_rgba(0,0,0,0.35)]"
                        aria-hidden="true">{{ slide.emoji }}</span>
                    }
                  </div>
                  <div class="flex flex-col items-center gap-3 max-w-sm">
                    <h1 class="sb-title font-display text-3xl font-extrabold tracking-tight">
                      {{ slide.title }}
                    </h1>
                    <p class="sb-sub text-base text-white/70 leading-relaxed">
                      {{ slide.subtitle }}
                    </p>
                  </div>
                </div>
              </swiper-slide>
            }
          </swiper-container>

          <!-- CTA -->
          <div class="px-6 pt-2">
            <button
              type="button"
              (click)="next()"
              class="w-full py-3.5 rounded-xl bg-sabios-gold text-sabios-primary
                     font-bold tracking-wide shadow-sabios-glow
                     hover:brightness-105 active:scale-[0.98] transition-all">
              {{ isLast() ? 'Empezar' : 'Continuar' }}
            </button>
          </div>
        </div>
      </div>
    </ion-content>
  `,
  styles: [`
    :host { --ion-background-color: #04102a; }
    ion-content { --background: #04102a; }

    swiper-container {
      --swiper-pagination-color: var(--sabios-gold, #f4c95d);
      --swiper-pagination-bullet-inactive-color: #ffffff;
      --swiper-pagination-bullet-inactive-opacity: 0.3;
      --swiper-pagination-bullet-size: 8px;
    }

    .sb-skip { backdrop-filter: blur(6px); }

    /* Entrance motion — token-driven, compositor-only. */
    .sb-art,
    .sb-title,
    .sb-sub {
      opacity: 0;
      transform: translateY(14px);
      animation: sb-rise var(--sb-dur-slow, 320ms) var(--sb-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) forwards;
    }
    .sb-art   { animation-delay: 40ms; }
    .sb-title { animation-delay: 120ms; }
    .sb-sub   { animation-delay: 200ms; }

    /* Re-trigger entrance for the active slide. */
    swiper-slide:not(.swiper-slide-active) .sb-art,
    swiper-slide:not(.swiper-slide-active) .sb-title,
    swiper-slide:not(.swiper-slide-active) .sb-sub {
      opacity: 1;
      transform: none;
      animation: none;
    }

    @keyframes sb-rise {
      to { opacity: 1; transform: none; }
    }

    @media (prefers-reduced-motion: reduce) {
      .sb-art, .sb-title, .sb-sub {
        opacity: 1 !important;
        transform: none !important;
        animation: none !important;
      }
    }
  `],
})
export class OnboardingPage extends BasePage implements AfterViewInit {
  private readonly haptics = inject(HapticsService);

  @ViewChild('swiper') private swiperEl?: ElementRef<HTMLElement & { swiper: any }>;

  protected readonly slides: readonly Slide[] = [
    {
      emoji: '🏟️',
      title: 'Crea tu peña y reta a tus amigos',
      subtitle: 'Monta tu liga privada en segundos e invita a quien quieras con un código.',
      logo: true,
    },
    {
      emoji: '🎯',
      title: 'Predice resultados y suma puntos',
      subtitle: 'Acierta los marcadores de cada jornada y escala posiciones semana a semana.',
    },
    {
      emoji: '🪙',
      image: 'assets/icons/sabicoin.svg',
      title: 'Gana SabiCoins y sube en la clasificación',
      subtitle: 'Convierte tus aciertos en SabiCoins y demuestra quién es el más sabio.',
    },
  ];

  protected readonly index = signal(0);

  public ngAfterViewInit(): void {
    // Nothing to initialize eagerly — the web component self-initializes.
  }

  protected isLast(): boolean {
    return this.index() >= this.slides.length - 1;
  }

  protected onSlideChange(event: Event): void {
    const swiper = (event as CustomEvent).detail?.[0];
    if (swiper && typeof swiper.activeIndex === 'number') {
      this.index.set(swiper.activeIndex);
      this.cdr.markForCheck();
    }
    this.haptics.select();
  }

  protected next(): void {
    this.haptics.tap();
    if (this.isLast()) {
      void this.finish();
      return;
    }
    this.swiperEl?.nativeElement.swiper?.slideNext();
  }

  protected skip(): void {
    this.haptics.tap();
    void this.finish();
  }

  private async finish(): Promise<void> {
    try {
      localStorage.setItem(ONBOARDED_FLAG, '1');
    } catch {
      /* storage unavailable — proceed anyway. */
    }
    await this.router.navigate(['/app-login']);
  }
}
