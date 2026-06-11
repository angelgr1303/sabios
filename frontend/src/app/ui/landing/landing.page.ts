import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { Meta, Title } from '@angular/platform-browser';

import { BasePage } from '@app/ui/shared/base/base.page';
import { SabiosLogoComponent } from '@app/ui/shared/components/sabios-logo.component';
import { TranslocoModule, TranslocoService } from '@ngneat/transloco';
import { Subscription } from 'rxjs';
import { VERSION } from '../../../version';

/** Chromium's beforeinstallprompt event isn't typed in lib.dom yet. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * Anonymous splash. Two CTAs route to login / register; everything else lives
 * behind authentication.
 *
 * The hero stacks layered backgrounds: a radial gradient, a faint stadium
 * silhouette, low-opacity grid, and floating decorative emojis. All visual
 * elements are inline (SVG + Tailwind) — no external assets.
 */
@Component({
  selector: 'app-landing-page',
  standalone: true,
  imports: [CommonModule, RouterLink, IonicModule, SabiosLogoComponent, TranslocoModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
    <ion-content class="ion-no-padding" [scrollY]="true">
      <!-- No height constraints on the wrapper — let it grow with content
           so ion-content can measure the full scroll height. Both axes
           overflow handling: only x clamped (decorative emojis), y
           free so ion-content owns the scroll. -->
      <div class="relative w-full overflow-x-hidden text-white bg-sabios-hero">

        <!-- Layered background: subtle grid + spotlight -->
        <div class="absolute inset-0 pointer-events-none opacity-[0.07]"
             style="background-image:
               linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px),
               linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px);
               background-size: 32px 32px;">
        </div>

        <!-- Gold spotlight glow top-right -->
        <div class="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-sabios-accent/20 blur-[60px] pointer-events-none"></div>
        <!-- Cool spotlight bottom-left -->
        <div class="absolute -bottom-32 -left-32 w-96 h-96 rounded-full bg-blue-500/20 blur-[60px] pointer-events-none"></div>

        <!-- Stadium silhouette (inline SVG, very subtle) -->
        <svg class="absolute bottom-32 left-1/2 -translate-x-1/2 w-[140%] max-w-none opacity-[0.06] pointer-events-none"
             viewBox="0 0 800 200" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <ellipse cx="400" cy="160" rx="380" ry="40" fill="white"/>
          <path d="M40 160 Q400 60 760 160 L760 200 L40 200 Z" fill="white"/>
          <rect x="180" y="120" width="6" height="30" fill="white"/>
          <rect x="240" y="110" width="6" height="40" fill="white"/>
          <rect x="300" y="105" width="6" height="45" fill="white"/>
          <rect x="500" y="105" width="6" height="45" fill="white"/>
          <rect x="560" y="110" width="6" height="40" fill="white"/>
          <rect x="620" y="120" width="6" height="30" fill="white"/>
        </svg>

        <!-- Static decorative emojis. We dropped the float animations
             because they kept the GPU compositor busy across the entire
             landing (phone heating reported by user). Same vibe, zero
             cost per frame after first paint. -->
        <div class="absolute top-20 left-8 text-3xl opacity-20" aria-hidden="true">⚽</div>
        <div class="absolute top-40 right-10 text-2xl opacity-25" aria-hidden="true">🏆</div>
        <div class="absolute bottom-56 left-12 text-2xl opacity-20" aria-hidden="true">🥅</div>
        <div class="absolute top-72 right-6 text-xl opacity-20" aria-hidden="true">⭐</div>

        <!-- Language selector (top-left, mirrors the in-app one) -->
        <div class="absolute left-6 z-20" style="top: calc(env(safe-area-inset-top, 0px) + 0.75rem);">
          <div class="inline-flex items-center gap-1 p-1 rounded-full bg-sabios-glass backdrop-blur-md ring-1 ring-white/15">
            <button type="button" (click)="setLang('es')" aria-label="Español"
                    [class.bg-sabios-gold]="currentLang === 'es'"
                    [class.text-sabios-primary]="currentLang === 'es'"
                    [class.text-white]="currentLang !== 'es'"
                    class="px-2.5 py-1 rounded-full text-xs font-bold transition-all active:scale-95">ES</button>
            <button type="button" (click)="setLang('en')" aria-label="English"
                    [class.bg-sabios-gold]="currentLang === 'en'"
                    [class.text-sabios-primary]="currentLang === 'en'"
                    [class.text-white]="currentLang !== 'en'"
                    class="px-2.5 py-1 rounded-full text-xs font-bold transition-all active:scale-95">EN</button>
          </div>
        </div>

        <!-- Floating Mundial 2026 sticker -->
        <div class="absolute top-8 right-6 z-10">
          <div class="relative w-20 h-20 rounded-full bg-sabios-gold text-sabios-primary
                      flex flex-col items-center justify-center font-extrabold
                      shadow-sabios-glow ring-4 ring-white/20 animate-float">
            <span class="text-[10px] tracking-[0.18em] opacity-80">FIFA</span>
            <span class="text-xl leading-none">2026</span>
            <span class="text-[9px] tracking-[0.18em] opacity-80 mt-0.5">MUNDIAL</span>
          </div>
        </div>

        <!-- Hero content. No min-h or fixed h here — content height drives
             the scrollable area inside ion-content. -->
        <div class="relative z-10 flex flex-col px-7 pt-20"
             style="padding-bottom: calc(2rem + env(safe-area-inset-bottom));">
          <div class="flex-1 flex flex-col items-center justify-center text-center gap-6">
            <app-sabios-logo [size]="140" [priority]="true"></app-sabios-logo>

            <div class="space-y-2">
              <!-- SEO: the H1 now carries the "Porra del Mundial 2026" keyword,
                   but the "SABIOS" wordmark stays the largest text (text-7xl,
                   4.5rem) so it remains below the 5rem #_boot splash wordmark and
                   the LCP trick still holds. The keyword line is small (text-base). -->
              <h1 class="font-display tracking-tight leading-none">
                <span class="block text-7xl font-extrabold
                             bg-gradient-to-b from-white to-white/60 bg-clip-text text-transparent">SABIOS</span>
                <span class="block text-base font-semibold tracking-wide text-white/70 mt-1">
                  {{ t('landing.hero.h1Keyword') }}
                </span>
              </h1>
              <p class="sr-only">{{ t('landing.hero.srDescription') }}</p>
              <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full
                          bg-sabios-glass backdrop-blur-md ring-1 ring-white/15
                          text-[11px] font-semibold tracking-[0.2em] uppercase text-sabios-accent">
                <span class="w-1.5 h-1.5 rounded-full bg-sabios-accent"></span>
                {{ t('landing.hero.badge') }}
                <span class="w-1.5 h-1.5 rounded-full bg-sabios-accent"></span>
              </div>
            </div>

            <p class="text-xl font-medium max-w-xs text-white/90 leading-snug" [innerHTML]="t('landing.hero.tagline')">
            </p>
            <p class="text-sm text-white/60 max-w-xs">
              {{ t('landing.hero.subtitle') }}
            </p>
            <!-- SEO: real, crawlable body copy with the target keyword so /landing
                 is the strongest answer for "porra mundial 2026" (was thin/JS-only). -->
            <p class="text-sm text-white/55 max-w-sm leading-relaxed">
              {{ t('landing.hero.seoIntro') }}
            </p>

            <!-- Mini feature row -->
            <div class="flex items-center gap-5 mt-4">
              <div class="flex flex-col items-center gap-1">
                <div class="w-11 h-11 rounded-2xl bg-white/10 backdrop-blur-md ring-1 ring-white/15 flex items-center justify-center text-xl">🎯</div>
                <span class="text-[10px] uppercase tracking-wider text-white/70">{{ t('landing.miniFeatures.predict') }}</span>
              </div>
              <div class="flex flex-col items-center gap-1">
                <div class="w-11 h-11 rounded-2xl bg-white/10 backdrop-blur-md ring-1 ring-white/15 flex items-center justify-center text-xl">⚽</div>
                <span class="text-[10px] uppercase tracking-wider text-white/70">{{ t('landing.miniFeatures.compete') }}</span>
              </div>
              <div class="flex flex-col items-center gap-1">
                <div class="w-11 h-11 rounded-2xl bg-white/10 backdrop-blur-md ring-1 ring-white/15 flex items-center justify-center text-xl">🏆</div>
                <span class="text-[10px] uppercase tracking-wider text-white/70">{{ t('landing.miniFeatures.win') }}</span>
              </div>
            </div>
          </div>

          <!-- CTAs -->
          <div class="flex flex-col gap-3 mt-8">
            <button
              type="button"
              (click)="goRegister()"
              class="w-full py-4 rounded-2xl bg-sabios-gold text-sabios-primary
                     font-bold text-base tracking-wide shadow-sabios-glow
                     hover:brightness-105 active:scale-[0.98] transition-all">
              {{ t('landing.cta.register') }}
            </button>
            <button
              type="button"
              (click)="goLogin()"
              class="w-full py-4 rounded-2xl bg-sabios-glass backdrop-blur-md
                     ring-1 ring-white/20 text-white font-semibold text-base
                     hover:bg-white/15 active:scale-[0.98] transition-all">
              {{ t('landing.cta.login') }}
            </button>
            <p class="text-center text-[11px] text-white/40 tracking-wide mt-2">
              {{ t('landing.cta.disclaimer') }}
            </p>
          </div>

          <!-- "Instálala como app" — solo cuando NO estamos ya en modo
               standalone (tras "Añadir a inicio"). Distinto layout por
               plataforma + navegador detectado. -->
          @if (!isStandalone) {
            <!-- iOS Chrome / Firefox / otros: hay que migrar a Safari -->
            @if (isIos && !isIosSafari) {
              <div class="mt-8 rounded-3xl bg-amber-500/15 ring-1 ring-amber-400/30 p-5">
                <div class="flex items-center gap-3 mb-2">
                  <div class="w-10 h-10 rounded-xl bg-amber-400/25 flex items-center justify-center text-xl">⚠️</div>
                  <h3 class="font-display text-base font-extrabold tracking-tight text-amber-200">
                    {{ t('landing.installIosOther.title') }}
                  </h3>
                </div>
                <p class="text-sm text-amber-100/85" [innerHTML]="t('landing.installIosOther.body')">
                </p>
                <button type="button" (click)="copyUrl()"
                  class="mt-3 w-full py-2.5 rounded-xl bg-white/15 ring-1 ring-white/25
                         text-white text-sm font-semibold hover:bg-white/25 active:scale-95 transition-all">
                  {{ urlCopied ? t('landing.installIosOther.copied') : t('landing.installIosOther.copyBtn') }}
                </button>
              </div>
            }

            <!-- iOS Safari: pasos manuales (no hay API de install prompt en iOS) -->
            @else if (isIosSafari) {
              <div class="mt-8 rounded-3xl bg-white/8 backdrop-blur-md ring-1 ring-white/15 p-5">
                <div class="flex items-center gap-3 mb-3">
                  <div class="w-10 h-10 rounded-xl bg-sabios-accent/25 flex items-center justify-center text-xl">📲</div>
                  <div>
                    <h3 class="font-display text-base font-extrabold tracking-tight">{{ t('landing.installIosSafari.title') }}</h3>
                    <p class="text-[11px] text-white/55 mt-0.5">{{ t('landing.installIosSafari.subtitle') }}</p>
                  </div>
                </div>
                <ol class="space-y-2.5 text-sm text-white/85">
                  <li class="flex gap-3">
                    <span class="shrink-0 w-6 h-6 rounded-full bg-sabios-accent text-sabios-primary text-xs font-bold flex items-center justify-center">1</span>
                    <span [innerHTML]="t('landing.installIosSafari.step1Pre')"></span>
                      <ion-icon name="share-outline" class="align-middle text-base mx-0.5"></ion-icon>
                      <span [innerHTML]="t('landing.installIosSafari.step1Post')"></span>
                  </li>
                  <li class="flex gap-3">
                    <span class="shrink-0 w-6 h-6 rounded-full bg-sabios-accent text-sabios-primary text-xs font-bold flex items-center justify-center">2</span>
                    <span [innerHTML]="t('landing.installIosSafari.step2')"></span>
                  </li>
                  <li class="flex gap-3">
                    <span class="shrink-0 w-6 h-6 rounded-full bg-sabios-accent text-sabios-primary text-xs font-bold flex items-center justify-center">3</span>
                    <span>{{ t('landing.installIosSafari.step3') }}</span>
                  </li>
                </ol>
              </div>
            }

            <!-- Android: el evento beforeinstallprompt nos da botón de un solo tap -->
            @else if (isAndroid) {
              <div class="mt-8 rounded-3xl bg-white/8 backdrop-blur-md ring-1 ring-white/15 p-5">
                <div class="flex items-center gap-3 mb-3">
                  <div class="w-10 h-10 rounded-xl bg-sabios-accent/25 flex items-center justify-center text-xl">📲</div>
                  <div>
                    <h3 class="font-display text-base font-extrabold tracking-tight">{{ t('landing.installAndroid.title') }}</h3>
                    <p class="text-[11px] text-white/55 mt-0.5">{{ t('landing.installAndroid.subtitle') }}</p>
                  </div>
                </div>

                @if (installPromptAvailable) {
                  <button type="button" (click)="installApp()"
                    class="w-full py-3.5 rounded-2xl bg-sabios-gold text-sabios-primary
                           font-extrabold tracking-wide shadow-sabios-glow
                           hover:brightness-105 active:scale-[0.98] transition-all
                           inline-flex items-center justify-center gap-2">
                    <ion-icon name="download-outline" class="text-lg"></ion-icon>
                    {{ t('landing.installAndroid.installBtn') }}
                  </button>
                  <p class="mt-2 text-center text-[11px] text-white/55">
                    {{ t('landing.installAndroid.installHint') }}
                  </p>
                } @else {
                  <ol class="space-y-2.5 text-sm text-white/85">
                    <li class="flex gap-3">
                      <span class="shrink-0 w-6 h-6 rounded-full bg-sabios-accent text-sabios-primary text-xs font-bold flex items-center justify-center">1</span>
                      <span [innerHTML]="t('landing.installAndroid.step1Pre')"></span>
                        <ion-icon name="ellipsis-vertical" class="align-middle text-base mx-0.5"></ion-icon>
                        <span [innerHTML]="t('landing.installAndroid.step1Post')"></span>
                    </li>
                    <li class="flex gap-3">
                      <span class="shrink-0 w-6 h-6 rounded-full bg-sabios-accent text-sabios-primary text-xs font-bold flex items-center justify-center">2</span>
                      <span [innerHTML]="t('landing.installAndroid.step2')"></span>
                    </li>
                    <li class="flex gap-3">
                      <span class="shrink-0 w-6 h-6 rounded-full bg-sabios-accent text-sabios-primary text-xs font-bold flex items-center justify-center">3</span>
                      <span>{{ t('landing.installAndroid.step3') }}</span>
                    </li>
                  </ol>
                }
              </div>
            }

            <!-- Desktop / unknown: invitación a abrir en móvil -->
            @else {
              <div class="mt-8 rounded-3xl bg-white/8 backdrop-blur-md ring-1 ring-white/15 p-5">
                <div class="flex items-center gap-3 mb-2">
                  <div class="w-10 h-10 rounded-xl bg-sabios-accent/25 flex items-center justify-center text-xl">📱</div>
                  <h3 class="font-display text-base font-extrabold tracking-tight">{{ t('landing.installDesktop.title') }}</h3>
                </div>
                <p class="text-sm text-white/80">
                  {{ t('landing.installDesktop.body') }}
                </p>
                <button type="button" (click)="copyUrl()"
                  class="mt-3 w-full py-2.5 rounded-xl bg-white/15 ring-1 ring-white/25
                         text-white text-sm font-semibold hover:bg-white/25 active:scale-95 transition-all">
                  {{ urlCopied ? t('landing.installDesktop.copied') : t('landing.installDesktop.copyBtn') }}
                </button>
              </div>
            }
          }

          <!-- Cómo funciona (estilo "value props") -->
          <div class="mt-6 grid gap-3">
            <div class="flex items-start gap-3 rounded-2xl bg-white/6 ring-1 ring-white/10 p-4">
              <div class="text-2xl">🥇</div>
              <div>
                <h4 class="font-bold text-white">{{ t('landing.valueProps.create.title') }}</h4>
                <p class="text-xs text-white/65 leading-snug mt-0.5">
                  {{ t('landing.valueProps.create.body') }}
                </p>
              </div>
            </div>
            <div class="flex items-start gap-3 rounded-2xl bg-white/6 ring-1 ring-white/10 p-4">
              <div class="text-2xl">🎯</div>
              <div>
                <h4 class="font-bold text-white">{{ t('landing.valueProps.predictions.title') }}</h4>
                <p class="text-xs text-white/65 leading-snug mt-0.5">
                  {{ t('landing.valueProps.predictions.body') }}
                </p>
              </div>
            </div>
            <div class="flex items-start gap-3 rounded-2xl bg-white/6 ring-1 ring-white/10 p-4">
              <div class="text-2xl">🏆</div>
              <div>
                <h4 class="font-bold text-white">{{ t('landing.valueProps.ranking.title') }}</h4>
                <p class="text-xs text-white/65 leading-snug mt-0.5">
                  {{ t('landing.valueProps.ranking.body') }}
                </p>
              </div>
            </div>
            <div class="flex items-start gap-3 rounded-2xl bg-white/6 ring-1 ring-white/10 p-4">
              <div class="text-2xl">🚫💰</div>
              <div>
                <h4 class="font-bold text-white">{{ t('landing.valueProps.noGambling.title') }}</h4>
                <p class="text-xs text-white/65 leading-snug mt-0.5">
                  {{ t('landing.valueProps.noGambling.body') }}
                </p>
              </div>
            </div>
          </div>

          <!-- Pricing teaser — 3 cards en columna 1fr cada una. Tracking 0
               y font-size adaptativo para que "PLATINUM" (8 chars) no
               se parta a 2 líneas en iPhone (393px viewport ÷ 3 ≈ 120px).
               Cada columna también gap-1.5 para respiraciones. -->
          <div class="mt-6 mb-3 rounded-3xl bg-sabios-glass backdrop-blur-md ring-1 ring-white/15 p-5">
            <p class="text-[11px] uppercase tracking-[0.18em] text-sabios-accent font-bold mb-3">
              {{ t('landing.tiers.label') }}
            </p>
            <div class="grid grid-cols-3 gap-1.5 text-center">
              <div class="rounded-xl py-3 px-1 ring-1 ring-white/10 bg-white/5">
                <div class="font-display text-[15px] font-extrabold text-white tracking-tight">FREE</div>
                <div class="text-[10px] text-white/60 mt-1 leading-tight" [innerHTML]="t('landing.tiers.free')"></div>
                <div class="font-display text-base font-extrabold text-white mt-2">0€</div>
              </div>
              <div class="rounded-xl py-3 px-1 ring-1 ring-white/10 bg-white/5">
                <div class="font-display text-[15px] font-extrabold text-white tracking-tight">PRO</div>
                <div class="text-[10px] text-white/60 mt-1 leading-tight" [innerHTML]="t('landing.tiers.pro')"></div>
                <div class="font-display text-base font-extrabold text-white mt-2">10€</div>
              </div>
              <div class="rounded-xl py-3 px-1 ring-1 ring-white/10 bg-white/5">
                <div class="font-display text-[13px] font-extrabold text-white tracking-tight whitespace-nowrap">PLATINUM</div>
                <div class="text-[10px] text-white/60 mt-1 leading-tight" [innerHTML]="t('landing.tiers.platinum')"></div>
                <div class="font-display text-base font-extrabold text-white mt-2">15€</div>
              </div>
            </div>
          </div>

          <!-- Social proof — stats -->
          <div class="mt-6 grid grid-cols-3 gap-2 text-center">
            <div class="rounded-2xl bg-white/6 ring-1 ring-white/10 py-3 px-2">
              <div class="font-display text-2xl font-extrabold text-sabios-accent">30s</div>
              <p class="text-[10px] text-white/60 mt-1 uppercase tracking-wider">{{ t('landing.stats.createLeague') }}</p>
            </div>
            <div class="rounded-2xl bg-white/6 ring-1 ring-white/10 py-3 px-2">
              <div class="font-display text-2xl font-extrabold text-sabios-accent">16</div>
              <p class="text-[10px] text-white/60 mt-1 uppercase tracking-wider">{{ t('landing.stats.predictions') }}</p>
            </div>
            <div class="rounded-2xl bg-white/6 ring-1 ring-white/10 py-3 px-2">
              <div class="font-display text-2xl font-extrabold text-sabios-accent">0€</div>
              <p class="text-[10px] text-white/60 mt-1 uppercase tracking-wider">{{ t('landing.stats.toStart') }}</p>
            </div>
          </div>

          <!-- Cómo funciona — step-by-step SEO section -->
          <section class="mt-8">
            <h2 class="font-display text-lg font-extrabold tracking-tight text-white mb-1">
              {{ t('landing.howItWorks.heading') }}
            </h2>
            <p class="text-xs text-white/55 mb-4">
              {{ t('landing.howItWorks.intro') }}
            </p>

            <div class="space-y-3">
              <div class="flex items-start gap-4 rounded-2xl bg-white/6 ring-1 ring-white/10 p-4">
                <div class="shrink-0 w-10 h-10 rounded-full bg-sabios-accent text-sabios-primary text-lg font-extrabold flex items-center justify-center">1</div>
                <div>
                  <h3 class="font-bold text-white text-sm">{{ t('landing.howItWorks.step1.title') }}</h3>
                  <p class="text-xs text-white/65 leading-snug mt-0.5">
                    {{ t('landing.howItWorks.step1.body') }}
                  </p>
                </div>
              </div>
              <div class="flex items-start gap-4 rounded-2xl bg-white/6 ring-1 ring-white/10 p-4">
                <div class="shrink-0 w-10 h-10 rounded-full bg-sabios-accent text-sabios-primary text-lg font-extrabold flex items-center justify-center">2</div>
                <div>
                  <h3 class="font-bold text-white text-sm">{{ t('landing.howItWorks.step2.title') }}</h3>
                  <p class="text-xs text-white/65 leading-snug mt-0.5">
                    {{ t('landing.howItWorks.step2.body') }}
                  </p>
                </div>
              </div>
              <div class="flex items-start gap-4 rounded-2xl bg-white/6 ring-1 ring-white/10 p-4">
                <div class="shrink-0 w-10 h-10 rounded-full bg-sabios-accent text-sabios-primary text-lg font-extrabold flex items-center justify-center">3</div>
                <div>
                  <h3 class="font-bold text-white text-sm">{{ t('landing.howItWorks.step3.title') }}</h3>
                  <p class="text-xs text-white/65 leading-snug mt-0.5">
                    {{ t('landing.howItWorks.step3.body') }}
                  </p>
                </div>
              </div>
              <div class="flex items-start gap-4 rounded-2xl bg-white/6 ring-1 ring-white/10 p-4">
                <div class="shrink-0 w-10 h-10 rounded-full bg-sabios-accent text-sabios-primary text-lg font-extrabold flex items-center justify-center">4</div>
                <div>
                  <h3 class="font-bold text-white text-sm">{{ t('landing.howItWorks.step4.title') }}</h3>
                  <p class="text-xs text-white/65 leading-snug mt-0.5">
                    {{ t('landing.howItWorks.step4.body') }}
                  </p>
                </div>
              </div>
            </div>
          </section>

          <!-- Más de 100 predicciones — keyword-rich feature list -->
          <section class="mt-8">
            <h2 class="font-display text-lg font-extrabold tracking-tight text-white mb-1">
              {{ t('landing.predictions.heading') }}
            </h2>
            <p class="text-xs text-white/55 mb-4">
              {{ t('landing.predictions.intro') }}
            </p>

            <div class="grid grid-cols-2 gap-2">
              <div class="rounded-xl bg-white/6 ring-1 ring-white/10 p-3">
                <div class="flex items-center gap-2 mb-1">
                  <span class="text-base">🎯</span>
                  <h3 class="font-bold text-white text-xs">{{ t('landing.predictions.exactScore.title') }}</h3>
                </div>
                <p class="text-[10px] text-white/55 leading-snug">{{ t('landing.predictions.exactScore.body') }}</p>
              </div>
              <div class="rounded-xl bg-white/6 ring-1 ring-white/10 p-3">
                <div class="flex items-center gap-2 mb-1">
                  <span class="text-base">✅</span>
                  <h3 class="font-bold text-white text-xs">{{ t('landing.predictions.matchWinner.title') }}</h3>
                </div>
                <p class="text-[10px] text-white/55 leading-snug">{{ t('landing.predictions.matchWinner.body') }}</p>
              </div>
              <div class="rounded-xl bg-white/6 ring-1 ring-white/10 p-3">
                <div class="flex items-center gap-2 mb-1">
                  <span class="text-base">🏅</span>
                  <h3 class="font-bold text-white text-xs">{{ t('landing.predictions.groupWinner.title') }}</h3>
                </div>
                <p class="text-[10px] text-white/55 leading-snug">{{ t('landing.predictions.groupWinner.body') }}</p>
              </div>
              <div class="rounded-xl bg-white/6 ring-1 ring-white/10 p-3">
                <div class="flex items-center gap-2 mb-1">
                  <span class="text-base">🏆</span>
                  <h3 class="font-bold text-white text-xs">{{ t('landing.predictions.champion.title') }}</h3>
                </div>
                <p class="text-[10px] text-white/55 leading-snug">{{ t('landing.predictions.champion.body') }}</p>
              </div>
              <div class="rounded-xl bg-white/6 ring-1 ring-white/10 p-3">
                <div class="flex items-center gap-2 mb-1">
                  <span class="text-base">👟</span>
                  <h3 class="font-bold text-white text-xs">{{ t('landing.predictions.topScorer.title') }}</h3>
                </div>
                <p class="text-[10px] text-white/55 leading-snug">{{ t('landing.predictions.topScorer.body') }}</p>
              </div>
              <div class="rounded-xl bg-white/6 ring-1 ring-white/10 p-3">
                <div class="flex items-center gap-2 mb-1">
                  <span class="text-base">⭐</span>
                  <h3 class="font-bold text-white text-xs">{{ t('landing.predictions.goldenBall.title') }}</h3>
                </div>
                <p class="text-[10px] text-white/55 leading-snug">{{ t('landing.predictions.goldenBall.body') }}</p>
              </div>
              <div class="rounded-xl bg-white/6 ring-1 ring-white/10 p-3">
                <div class="flex items-center gap-2 mb-1">
                  <span class="text-base">🥈</span>
                  <h3 class="font-bold text-white text-xs">{{ t('landing.predictions.runnerUp.title') }}</h3>
                </div>
                <p class="text-[10px] text-white/55 leading-snug">{{ t('landing.predictions.runnerUp.body') }}</p>
              </div>
              <div class="rounded-xl bg-white/6 ring-1 ring-white/10 p-3">
                <div class="flex items-center gap-2 mb-1">
                  <span class="text-base">📊</span>
                  <h3 class="font-bold text-white text-xs">{{ t('landing.predictions.finalScore.title') }}</h3>
                </div>
                <p class="text-[10px] text-white/55 leading-snug">{{ t('landing.predictions.finalScore.body') }}</p>
              </div>
            </div>
            <p class="text-[10px] text-white/40 mt-3 text-center">
              {{ t('landing.predictions.more') }}
            </p>
          </section>

          <!-- ¿Por qué Sabios? — trust / differentiator section -->
          <section class="mt-8">
            <h2 class="font-display text-lg font-extrabold tracking-tight text-white mb-1">
              {{ t('landing.whySabios.heading') }}
            </h2>
            <p class="text-xs text-white/55 mb-4">
              {{ t('landing.whySabios.intro') }}
            </p>

            <div class="grid grid-cols-2 gap-2">
              <div class="rounded-2xl bg-white/6 ring-1 ring-white/10 p-4">
                <div class="text-2xl mb-2">🚫</div>
                <h3 class="font-bold text-white text-sm">{{ t('landing.whySabios.noGambling.title') }}</h3>
                <p class="text-xs text-white/65 leading-snug mt-1">
                  {{ t('landing.whySabios.noGambling.body') }}
                </p>
              </div>
              <div class="rounded-2xl bg-white/6 ring-1 ring-white/10 p-4">
                <div class="text-2xl mb-2">📡</div>
                <h3 class="font-bold text-white text-sm">{{ t('landing.whySabios.realtime.title') }}</h3>
                <p class="text-xs text-white/65 leading-snug mt-1">
                  {{ t('landing.whySabios.realtime.body') }}
                </p>
              </div>
              <div class="rounded-2xl bg-white/6 ring-1 ring-white/10 p-4">
                <div class="text-2xl mb-2">⚙️</div>
                <h3 class="font-bold text-white text-sm">{{ t('landing.whySabios.customRules.title') }}</h3>
                <p class="text-xs text-white/65 leading-snug mt-1">
                  {{ t('landing.whySabios.customRules.body') }}
                </p>
              </div>
              <div class="rounded-2xl bg-white/6 ring-1 ring-white/10 p-4">
                <div class="text-2xl mb-2">💚</div>
                <h3 class="font-bold text-white text-sm">{{ t('landing.whySabios.freeForever.title') }}</h3>
                <p class="text-xs text-white/65 leading-snug mt-1">
                  {{ t('landing.whySabios.freeForever.body') }}
                </p>
              </div>
            </div>
          </section>

          <!-- Internal links — SEO crawlable anchors -->
          <section class="mt-8">
            <h2 class="font-display text-lg font-extrabold tracking-tight text-white mb-3">
              {{ t('landing.internalLinks.heading') }}
            </h2>
            <div class="space-y-2">
              <a routerLink="/mundial/grupos"
                 class="flex items-center gap-3 rounded-2xl bg-white/6 ring-1 ring-white/10 p-4 hover:bg-white/10 transition-colors">
                <div class="shrink-0 w-9 h-9 rounded-xl bg-sabios-accent/20 flex items-center justify-center text-lg">🌍</div>
                <div>
                  <h3 class="font-bold text-white text-sm">{{ t('landing.internalLinks.groups.title') }}</h3>
                  <p class="text-[10px] text-white/50 mt-0.5">{{ t('landing.internalLinks.groups.subtitle') }}</p>
                </div>
                <ion-icon name="chevron-forward-outline" class="text-white/30 ml-auto text-lg"></ion-icon>
              </a>
              <a routerLink="/mundial/calendario"
                 class="flex items-center gap-3 rounded-2xl bg-white/6 ring-1 ring-white/10 p-4 hover:bg-white/10 transition-colors">
                <div class="shrink-0 w-9 h-9 rounded-xl bg-sabios-accent/20 flex items-center justify-center text-lg">📅</div>
                <div>
                  <h3 class="font-bold text-white text-sm">{{ t('landing.internalLinks.calendar.title') }}</h3>
                  <p class="text-[10px] text-white/50 mt-0.5">{{ t('landing.internalLinks.calendar.subtitle') }}</p>
                </div>
                <ion-icon name="chevron-forward-outline" class="text-white/30 ml-auto text-lg"></ion-icon>
              </a>
              <a routerLink="/como-jugar"
                 class="flex items-center gap-3 rounded-2xl bg-white/6 ring-1 ring-white/10 p-4 hover:bg-white/10 transition-colors">
                <div class="shrink-0 w-9 h-9 rounded-xl bg-sabios-accent/20 flex items-center justify-center text-lg">🎯</div>
                <div>
                  <h3 class="font-bold text-white text-sm">Cómo jugar a la porra del Mundial</h3>
                  <p class="text-[10px] text-white/50 mt-0.5">Guía paso a paso: crear liga, invitar y predecir</p>
                </div>
                <ion-icon name="chevron-forward-outline" class="text-white/30 ml-auto text-lg"></ion-icon>
              </a>
              <a routerLink="/reglas-puntuacion"
                 class="flex items-center gap-3 rounded-2xl bg-white/6 ring-1 ring-white/10 p-4 hover:bg-white/10 transition-colors">
                <div class="shrink-0 w-9 h-9 rounded-xl bg-sabios-accent/20 flex items-center justify-center text-lg">🏆</div>
                <div>
                  <h3 class="font-bold text-white text-sm">Reglas y sistema de puntuación</h3>
                  <p class="text-[10px] text-white/50 mt-0.5">Cuántos puntos vale cada acierto, joker y bonus</p>
                </div>
                <ion-icon name="chevron-forward-outline" class="text-white/30 ml-auto text-lg"></ion-icon>
              </a>
              <a routerLink="/mundial-2026"
                 class="flex items-center gap-3 rounded-2xl bg-white/6 ring-1 ring-white/10 p-4 hover:bg-white/10 transition-colors">
                <div class="shrink-0 w-9 h-9 rounded-xl bg-sabios-accent/20 flex items-center justify-center text-lg">🌎</div>
                <div>
                  <h3 class="font-bold text-white text-sm">Mundial 2026: formato, sedes y fechas</h3>
                  <p class="text-[10px] text-white/50 mt-0.5">48 selecciones, 12 grupos, 104 partidos</p>
                </div>
                <ion-icon name="chevron-forward-outline" class="text-white/30 ml-auto text-lg"></ion-icon>
              </a>
              <a routerLink="/preguntas-frecuentes"
                 class="flex items-center gap-3 rounded-2xl bg-white/6 ring-1 ring-white/10 p-4 hover:bg-white/10 transition-colors">
                <div class="shrink-0 w-9 h-9 rounded-xl bg-sabios-accent/20 flex items-center justify-center text-lg">❓</div>
                <div>
                  <h3 class="font-bold text-white text-sm">Preguntas frecuentes</h3>
                  <p class="text-[10px] text-white/50 mt-0.5">Pagos, niveles, privacidad y juego limpio</p>
                </div>
                <ion-icon name="chevron-forward-outline" class="text-white/30 ml-auto text-lg"></ion-icon>
              </a>
              <a routerLink="/blog"
                 class="flex items-center gap-3 rounded-2xl bg-white/6 ring-1 ring-white/10 p-4 hover:bg-white/10 transition-colors">
                <div class="shrink-0 w-9 h-9 rounded-xl bg-sabios-accent/20 flex items-center justify-center text-lg">📰</div>
                <div>
                  <h3 class="font-bold text-white text-sm">Blog del Mundial 2026</h3>
                  <p class="text-[10px] text-white/50 mt-0.5">Guías, análisis de favoritos y estrategia</p>
                </div>
                <ion-icon name="chevron-forward-outline" class="text-white/30 ml-auto text-lg"></ion-icon>
              </a>
            </div>
          </section>

          <!-- FAQ section — keyword-rich, crawlable -->
          <section class="mt-8">
            <h2 class="font-display text-lg font-extrabold tracking-tight text-white mb-4">
              {{ t('landing.faq.heading') }}
            </h2>

            <div class="space-y-3">
              <details class="rounded-2xl bg-white/6 ring-1 ring-white/10 overflow-hidden group">
                <summary class="flex items-center justify-between p-4 cursor-pointer text-sm font-semibold text-white/90 select-none">
                  <span>{{ t('landing.faq.q1.question') }}</span>
                  <ion-icon name="chevron-down-outline" class="text-white/40 transition-transform group-open:rotate-180"></ion-icon>
                </summary>
                <div class="px-4 pb-4 text-xs text-white/65 leading-relaxed">
                  {{ t('landing.faq.q1.answerPre') }}
                  <a routerLink="/mundial/grupos" class="text-sabios-accent underline">{{ t('landing.faq.q1.linkGroups') }}</a>
                  {{ t('landing.faq.q1.answerMid') }}
                  <a routerLink="/mundial/calendario" class="text-sabios-accent underline">{{ t('landing.faq.q1.linkCalendar') }}</a>{{ t('landing.faq.q1.answerPost') }}
                </div>
              </details>

              <details class="rounded-2xl bg-white/6 ring-1 ring-white/10 overflow-hidden group">
                <summary class="flex items-center justify-between p-4 cursor-pointer text-sm font-semibold text-white/90 select-none">
                  <span>{{ t('landing.faq.q2.question') }}</span>
                  <ion-icon name="chevron-down-outline" class="text-white/40 transition-transform group-open:rotate-180"></ion-icon>
                </summary>
                <div class="px-4 pb-4 text-xs text-white/65 leading-relaxed">
                  {{ t('landing.faq.q2.answer') }}
                </div>
              </details>

              <details class="rounded-2xl bg-white/6 ring-1 ring-white/10 overflow-hidden group">
                <summary class="flex items-center justify-between p-4 cursor-pointer text-sm font-semibold text-white/90 select-none">
                  <span>{{ t('landing.faq.q3.question') }}</span>
                  <ion-icon name="chevron-down-outline" class="text-white/40 transition-transform group-open:rotate-180"></ion-icon>
                </summary>
                <div class="px-4 pb-4 text-xs text-white/65 leading-relaxed">
                  {{ t('landing.faq.q3.answer') }}
                </div>
              </details>

              <details class="rounded-2xl bg-white/6 ring-1 ring-white/10 overflow-hidden group">
                <summary class="flex items-center justify-between p-4 cursor-pointer text-sm font-semibold text-white/90 select-none">
                  <span>{{ t('landing.faq.q4.question') }}</span>
                  <ion-icon name="chevron-down-outline" class="text-white/40 transition-transform group-open:rotate-180"></ion-icon>
                </summary>
                <div class="px-4 pb-4 text-xs text-white/65 leading-relaxed">
                  {{ t('landing.faq.q4.answer') }}
                </div>
              </details>

              <details class="rounded-2xl bg-white/6 ring-1 ring-white/10 overflow-hidden group">
                <summary class="flex items-center justify-between p-4 cursor-pointer text-sm font-semibold text-white/90 select-none">
                  <span>{{ t('landing.faq.q5.question') }}</span>
                  <ion-icon name="chevron-down-outline" class="text-white/40 transition-transform group-open:rotate-180"></ion-icon>
                </summary>
                <div class="px-4 pb-4 text-xs text-white/65 leading-relaxed">
                  {{ t('landing.faq.q5.answer') }}
                </div>
              </details>
            </div>
          </section>

          <!-- Footer -->
          <div class="mt-6 text-center text-[10px] text-white/30 select-none space-y-2">
            <div class="flex items-center justify-center gap-4 pb-1">
              <a href="https://www.tiktok.com/@sabiosporra.com" target="_blank" rel="noopener"
                 aria-label="Sabios Porra en TikTok"
                 class="w-9 h-9 inline-flex items-center justify-center rounded-full ring-1 ring-white/20
                        text-white/70 hover:text-white hover:ring-white/40 active:scale-95 transition-all">
                <ion-icon name="logo-tiktok" class="text-lg"></ion-icon>
              </a>
              <a href="https://www.instagram.com/sabiosporra" target="_blank" rel="noopener"
                 aria-label="Sabios Porra en Instagram"
                 class="w-9 h-9 inline-flex items-center justify-center rounded-full ring-1 ring-white/20
                        text-white/70 hover:text-white hover:ring-white/40 active:scale-95 transition-all">
                <ion-icon name="logo-instagram" class="text-lg"></ion-icon>
              </a>
            </div>
            <p class="uppercase tracking-[0.22em]">{{ t('landing.footer.version', { version: version }) }}</p>
            <div class="flex items-center justify-center gap-3 flex-wrap">
              <a routerLink="/como-jugar" class="text-white/40 hover:text-white/60 underline cursor-pointer">Cómo jugar</a>
              <span class="text-white/20">·</span>
              <a routerLink="/reglas-puntuacion" class="text-white/40 hover:text-white/60 underline cursor-pointer">Reglas y puntuación</a>
              <span class="text-white/20">·</span>
              <a routerLink="/preguntas-frecuentes" class="text-white/40 hover:text-white/60 underline cursor-pointer">FAQ</a>
              <span class="text-white/20">·</span>
              <a routerLink="/blog" class="text-white/40 hover:text-white/60 underline cursor-pointer">Blog</a>
              <span class="text-white/20">·</span>
              <a routerLink="/about" class="text-white/40 hover:text-white/60 underline cursor-pointer">{{ t('landing.footer.about') }}</a>
              <span class="text-white/20">·</span>
              <a routerLink="/contact" class="text-white/40 hover:text-white/60 underline cursor-pointer">{{ t('landing.footer.contact') }}</a>
              <span class="text-white/20">·</span>
              <a routerLink="/privacy" class="text-white/40 hover:text-white/60 underline cursor-pointer">{{ t('landing.footer.privacy') }}</a>
            </div>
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
export class LandingPage extends BasePage implements OnInit, OnDestroy {
  private readonly transloco = inject(TranslocoService);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private metaSub?: Subscription;
  /** Bound to the landing language toggle; seeded from the active lang
   *  (restored from localStorage at boot). */
  public currentLang = this.transloco.getActiveLang();

  /** Semver from package.json — shown in the bottom-of-landing footer
   *  as "Sabios · v0.0.1". Bumped manually before each release. */
  public readonly version = VERSION;

  /** True once Safari has launched us from the home-screen icon. The
   *  "Cómo instalar" block self-hides in that case. */
  public readonly isStandalone =
    (typeof window !== 'undefined' &&
      ((window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
        // iOS Safari uses a non-standard navigator.standalone flag.
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (navigator as any).standalone === true)) || false;

  /** OS detection via UA. */
  public readonly isIos =
    typeof navigator !== 'undefined' && /iPhone|iPad|iPod/i.test(navigator.userAgent);
  public readonly isAndroid =
    typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);

  /** Safari on iOS specifically. The PWA install flow only works in Safari
   *  on iPhone — Chrome/Firefox/etc. on iOS share the WebKit engine but
   *  don't expose "Add to Home Screen". We sniff via UA: iOS Safari has
   *  "Version/..." and "Safari" but NO "CriOS" / "FxiOS" / "EdgiOS". */
  public readonly isIosSafari =
    this.isIos &&
    typeof navigator !== 'undefined' &&
    /Safari/i.test(navigator.userAgent) &&
    !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(navigator.userAgent);

  /** Set to true when Chromium (Android Chrome / Edge / Samsung Internet)
   *  fires `beforeinstallprompt`, which means we can offer a one-tap install. */
  public installPromptAvailable = false;

  /** URL-copy affordance: small "URL copiada" feedback flag. */
  public urlCopied = false;

  /** Captured install prompt — fired once, retained until consumed. */
  private deferredPrompt: BeforeInstallPromptEvent | null = null;
  private beforeInstallHandler = (e: Event) => {
    // Prevent Chrome's automatic mini-infobar so we can render our own UI.
    e.preventDefault();
    this.deferredPrompt = e as BeforeInstallPromptEvent;
    this.installPromptAvailable = true;
    this.cdr.markForCheck();
  };

  public ngOnInit(): void {
    this.applyMeta();
    window.addEventListener('beforeinstallprompt', this.beforeInstallHandler);
    // If the user installs from somewhere else, clear our state.
    window.addEventListener('appinstalled', () => {
      this.deferredPrompt = null;
      this.installPromptAvailable = false;
      this.cdr.markForCheck();
    });
  }

  public override ngOnDestroy(): void {
    super.ngOnDestroy();
    this.metaSub?.unsubscribe();
    window.removeEventListener('beforeinstallprompt', this.beforeInstallHandler);
  }

  /**
   * Landing-specific SEO. Without it, /landing inherited the global index.html
   * title/description it shared with "/", so Google folded the two and ranked
   * /mundial/grupos for "porra mundial 2026" instead. Mirrors the /mundial/*
   * SEO pages. Canonical is set per-route by the Cloudflare Worker
   * (src/index.ts), so it is intentionally NOT set here.
   */
  private applyMeta(): void {
    // selectTranslate (unlike the synchronous translate()) waits until the
    // active language's translations are actually loaded before it emits, and
    // re-emits on every language change. Plain translate() in ngOnInit raced
    // the loader and set the tab title to the raw key (e.g. "landing.meta.title")
    // on a cold direct entry — which is exactly how this page is reached from
    // a search engine.
    this.metaSub = this.transloco
      .selectTranslate<string[]>(['landing.meta.title', 'landing.meta.description', 'landing.meta.keywords'])
      .subscribe(([title, description, keywords]) => {
        this.title.setTitle(title);
        this.meta.updateTag({ name: 'description', content: description });
        this.meta.updateTag({ name: 'keywords', content: keywords });
      });
  }

  protected async installApp(): Promise<void> {
    if (!this.deferredPrompt) return;
    await this.deferredPrompt.prompt();
    const choice = await this.deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      this.installPromptAvailable = false;
      this.deferredPrompt = null;
      this.cdr.markForCheck();
    }
  }

  protected async copyUrl(): Promise<void> {
    try {
      await navigator.clipboard.writeText(window.location.origin || window.location.href);
      this.urlCopied = true;
      this.cdr.markForCheck();
      setTimeout(() => {
        this.urlCopied = false;
        this.cdr.markForCheck();
      }, 2000);
    } catch {
      /* clipboard blocked — silently ignore */
    }
  }

  protected async goLogin(): Promise<void> {
    await this.router.navigate(['/auth/login']);
  }

  protected async goRegister(): Promise<void> {
    await this.router.navigate(['/auth/register']);
  }

  /** Landing language toggle — same mechanism as the in-app selector:
   *  switch Transloco + persist to localStorage so the choice sticks. */
  protected setLang(lang: string): void {
    this.currentLang = lang;
    this.transloco.setActiveLang(lang);
    localStorage.setItem('__sabios_lang__', lang);
    this.cdr.markForCheck();
  }
}
