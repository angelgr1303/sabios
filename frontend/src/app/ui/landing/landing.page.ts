import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { Meta, Title } from '@angular/platform-browser';

import { BasePage } from '@app/ui/shared/base/base.page';
import { SabiosLogoComponent } from '@app/ui/shared/components/sabios-logo.component';
import { VERSION } from '../../../version';

interface FeatureCard {
  icon: string;
  title: string;
  body: string;
}

interface Step {
  title: string;
  body: string;
}

interface Plan {
  name: string;
  price: string;
  tagline: string;
  features: string[];
  highlight: boolean;
}

interface Faq {
  q: string;
  /** Rendered with [innerHTML]; only <strong> markup, no links. */
  a: string;
}

interface InternalLink {
  href: string;
  icon: string;
  title: string;
  subtitle: string;
}

/**
 * SEO landing for the NATIVE app. The web (sabiosporra.com) is no longer the
 * product — it is the funnel: this page's only job is to rank on Google for
 * "porra de fútbol entre amigos" queries and send visitors to the iOS/Android
 * stores. Login/register stay available (the web product still works for
 * existing users) but visually secondary to the download badges.
 *
 * Like the sibling pages in ui/seo/, all copy is static Spanish (no i18n keys,
 * no guards around text) so the full content is in the DOM for crawlers.
 *
 * The hero stacks layered backgrounds: a radial gradient, a faint stadium
 * silhouette, low-opacity grid, and static decorative emojis. All visual
 * elements are inline (SVG + Tailwind) — no external assets, and no looping
 * animations (device-heating policy).
 */
@Component({
  selector: 'app-landing-page',
  standalone: true,
  imports: [RouterLink, IonicModule, SabiosLogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-content class="ion-no-padding" [scrollY]="true">
      <!-- No height constraints on the wrapper — let it grow with content
           so ion-content can measure the full scroll height. Only x is
           clamped (decorative emojis); y free so ion-content owns scroll. -->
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

        <!-- Static decorative emojis. Float animations stay disabled: they
             kept the GPU compositor busy across the whole landing (phone
             heating). Same vibe, zero cost per frame after first paint. -->
        <div class="absolute top-20 left-8 text-3xl opacity-20" aria-hidden="true">⚽</div>
        <div class="absolute top-40 right-10 text-2xl opacity-25" aria-hidden="true">🏆</div>
        <div class="absolute bottom-56 left-12 text-2xl opacity-20" aria-hidden="true">🥅</div>
        <div class="absolute top-72 right-6 text-xl opacity-20" aria-hidden="true">⭐</div>

        <!-- Hero content. No min-h or fixed h here — content height drives
             the scrollable area inside ion-content. -->
        <div class="relative z-10 flex flex-col px-7 pt-16 max-w-2xl mx-auto"
             style="padding-bottom: calc(2rem + env(safe-area-inset-bottom));">

          <!-- ============================= HERO ============================= -->
          <header class="flex flex-col items-center justify-center text-center gap-6">
            <app-sabios-logo [size]="140" [priority]="true"></app-sabios-logo>

            <div class="space-y-2">
              <!-- SEO: the H1 carries the brand + "porra de fútbol entre amigos"
                   keyword. The "SABIOS" wordmark stays the largest text
                   (text-7xl, 4.5rem) so it remains below the 5rem #_boot splash
                   wordmark and the LCP trick still holds. -->
              <h1 class="font-display tracking-tight leading-none">
                <span class="block text-7xl font-extrabold
                             bg-gradient-to-b from-white to-white/60 bg-clip-text text-transparent">SABIOS</span>
                <span class="block text-base font-semibold tracking-wide text-white/80 mt-2">
                  La porra de fútbol entre amigos
                </span>
              </h1>
              <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full
                          bg-sabios-glass backdrop-blur-md ring-1 ring-white/15
                          text-[11px] font-semibold tracking-[0.2em] uppercase text-sabios-accent">
                <span class="w-1.5 h-1.5 rounded-full bg-sabios-accent"></span>
                LaLiga · Champions · Mundial
                <span class="w-1.5 h-1.5 rounded-full bg-sabios-accent"></span>
              </div>
            </div>

            <p class="text-xl font-medium max-w-xs text-white/90 leading-snug">
              Predice LaLiga, la Champions y el Mundial con tu peña y demuestra quién sabe más de fútbol.
            </p>
            <p class="text-sm text-white/60 max-w-sm leading-relaxed">
              La app de la porra de toda la vida, sin papeles ni hojas de cálculo: puntos automáticos
              con cada gol, ranking en vivo y cero discusiones. Sin apuestas de dinero real.
            </p>

            <!-- Download badges — the primary CTA of the whole page -->
            <div class="w-full flex flex-col sm:flex-row items-stretch sm:justify-center gap-3 mt-2">
              <a href="https://play.google.com/store/apps/details?id=app.sabios"
                 target="_blank" rel="noopener"
                 aria-label="Descargar Sabios en Google Play"
                 class="flex items-center justify-center gap-3 px-6 py-3.5 rounded-2xl
                        bg-black/80 ring-1 ring-white/25 shadow-sabios-glow no-underline
                        hover:bg-black active:scale-[0.98] transition-all sm:min-w-[200px]">
                <svg viewBox="0 0 24 24" class="w-7 h-7 shrink-0 text-white" fill="currentColor"
                     xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                  <path d="M22.018 13.298l-3.919 2.218-3.515-3.493 3.543-3.521 3.891 2.202a1.49 1.49 0 0 1 0 2.594zM1.337.924a1.486 1.486 0 0 0-.112.568v21.017c0 .217.045.419.124.6l11.155-11.087L1.337.924zm12.207 10.065l3.258-3.238L3.45.195a1.466 1.466 0 0 0-.946-.179l11.04 10.973zm0 2.067l-11 10.933c.298.036.612-.016.906-.183l13.324-7.54-3.23-3.21z"/>
                </svg>
                <span class="text-left leading-tight">
                  <span class="block text-[10px] uppercase tracking-wider text-white/70">Disponible en</span>
                  <span class="block text-base font-bold text-white">Google Play</span>
                </span>
              </a>

              <!-- App Store: pending publication. Real URL replaces "#" when
                   the iOS app is live — do NOT invent an App Store id. -->
              <a href="#" data-pending="true"
                 (click)="$event.preventDefault()"
                 aria-label="Descargar Sabios en el App Store"
                 class="flex items-center justify-center gap-3 px-6 py-3.5 rounded-2xl
                        bg-black/80 ring-1 ring-white/25 shadow-sabios-glow no-underline
                        hover:bg-black active:scale-[0.98] transition-all sm:min-w-[200px]">
                <svg viewBox="0 0 24 24" class="w-7 h-7 shrink-0 text-white" fill="currentColor"
                     xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                  <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"/>
                </svg>
                <span class="text-left leading-tight">
                  <span class="block text-[10px] uppercase tracking-wider text-white/70">Descárgala en el</span>
                  <span class="block text-base font-bold text-white">App Store</span>
                </span>
              </a>
            </div>

            <!-- Secondary: web product still works for existing users -->
            <p class="text-xs text-white/50">
              ¿Ya tienes cuenta en la web?
              <a routerLink="/auth/login" class="text-white/80 font-semibold underline">Entrar</a>
              <span class="text-white/30 mx-1">·</span>
              <a routerLink="/auth/register" class="text-white/80 font-semibold underline">Crear cuenta</a>
            </p>

            <!-- Mini stats row -->
            <div class="w-full grid grid-cols-3 gap-2 text-center mt-2">
              <div class="rounded-2xl bg-white/6 ring-1 ring-white/10 py-3 px-2">
                <div class="font-display text-2xl font-extrabold text-sabios-accent">30s</div>
                <p class="text-[10px] text-white/60 mt-1 uppercase tracking-wider">Crear tu liga</p>
              </div>
              <div class="rounded-2xl bg-white/6 ring-1 ring-white/10 py-3 px-2">
                <div class="font-display text-2xl font-extrabold text-sabios-accent">3</div>
                <p class="text-[10px] text-white/60 mt-1 uppercase tracking-wider">Competiciones</p>
              </div>
              <div class="rounded-2xl bg-white/6 ring-1 ring-white/10 py-3 px-2">
                <div class="font-display text-2xl font-extrabold text-sabios-accent">0€</div>
                <p class="text-[10px] text-white/60 mt-1 uppercase tracking-wider">Para empezar</p>
              </div>
            </div>
          </header>

          <!-- ========================= QUÉ ES SABIOS ======================== -->
          <section class="mt-10">
            <h2 class="font-display text-lg font-extrabold tracking-tight text-white mb-2">
              Qué es Sabios
            </h2>
            <p class="text-sm text-white/70 leading-relaxed mb-3">
              Sabios es la <strong class="text-white">porra de fútbol</strong> de siempre convertida en app:
              tú y tus amigos predecís los resultados de cada jornada, los goleadores y la clasificación,
              y quien más acierta gana. Los <strong class="text-white">puntos se calculan automáticamente</strong>
              con los resultados oficiales y el <strong class="text-white">ranking se actualiza en vivo</strong>
              con cada gol, sin apuntar nada a mano.
            </p>
            <p class="text-sm text-white/70 leading-relaxed">
              Funciona con <strong class="text-white">LaLiga</strong>, la
              <strong class="text-white">Champions League</strong> y el
              <strong class="text-white">Mundial</strong>. Y aquí no se apuesta dinero real:
              el premio —una cena, una camiseta, presumir hasta la próxima temporada— lo decide tu peña.
            </p>
          </section>

          <!-- =========================== FEATURES =========================== -->
          <section class="mt-10">
            <h2 class="font-display text-lg font-extrabold tracking-tight text-white mb-1">
              Todo lo que trae la app
            </h2>
            <p class="text-xs text-white/55 mb-4">
              Pensada para picarte con tu peña de la primera a la última jornada.
            </p>

            <div class="grid grid-cols-2 gap-2">
              @for (f of features; track f.title) {
                <div class="rounded-2xl bg-white/6 ring-1 ring-white/10 p-4">
                  <div class="text-2xl mb-2" aria-hidden="true">{{ f.icon }}</div>
                  <h3 class="font-bold text-white text-sm">{{ f.title }}</h3>
                  <p class="text-xs text-white/65 leading-snug mt-1">{{ f.body }}</p>
                </div>
              }
            </div>
          </section>

          <!-- ========================= CÓMO FUNCIONA ======================== -->
          <section class="mt-10">
            <h2 class="font-display text-lg font-extrabold tracking-tight text-white mb-1">
              Cómo funciona
            </h2>
            <p class="text-xs text-white/55 mb-4">
              De cero a competir con tu peña en menos de cinco minutos.
            </p>

            <div class="space-y-3">
              @for (s of steps; track s.title; let i = $index) {
                <div class="flex items-start gap-4 rounded-2xl bg-white/6 ring-1 ring-white/10 p-4">
                  <div class="shrink-0 w-10 h-10 rounded-full bg-sabios-accent text-sabios-primary text-lg font-extrabold flex items-center justify-center">{{ i + 1 }}</div>
                  <div>
                    <h3 class="font-bold text-white text-sm">{{ s.title }}</h3>
                    <p class="text-xs text-white/65 leading-snug mt-0.5">{{ s.body }}</p>
                  </div>
                </div>
              }
            </div>
          </section>

          <!-- ========================= PLANES / PRECIOS ===================== -->
          <section class="mt-10">
            <h2 class="font-display text-lg font-extrabold tracking-tight text-white mb-1">
              Planes y precios
            </h2>
            <p class="text-xs text-white/55 mb-4">
              Pago único por liga (no por persona) y sin suscripciones: pagas una vez y juega toda tu peña.
            </p>

            <div class="grid gap-3">
              @for (p of plans; track p.name) {
                <!-- Tailwind JIT picks both class sets up from this literal ternary. -->
                <div [class]="p.highlight
                       ? 'rounded-3xl p-5 ring-1 ring-sabios-accent/60 bg-sabios-glass backdrop-blur-md'
                       : 'rounded-3xl p-5 ring-1 ring-white/10 bg-white/6'">
                  <div class="flex items-baseline justify-between mb-1">
                    <h3 class="font-display text-base font-extrabold tracking-tight text-white">
                      {{ p.name }}
                      @if (p.highlight) {
                        <span class="ml-2 align-middle text-[9px] uppercase tracking-[0.18em] font-bold
                                     px-2 py-0.5 rounded-full bg-sabios-accent text-sabios-primary">Recomendada</span>
                      }
                    </h3>
                    <div class="font-display text-2xl font-extrabold text-sabios-accent">{{ p.price }}</div>
                  </div>
                  <p class="text-xs text-white/55 mb-3">{{ p.tagline }}</p>
                  <ul class="space-y-1.5">
                    @for (feat of p.features; track feat) {
                      <li class="flex items-start gap-2 text-xs text-white/75">
                        <ion-icon name="checkmark-circle-outline" class="shrink-0 text-sabios-accent text-sm mt-0.5" aria-hidden="true"></ion-icon>
                        <span>{{ feat }}</span>
                      </li>
                    }
                  </ul>
                </div>
              }
            </div>
          </section>

          <!-- ============================== FAQ ============================= -->
          <section class="mt-10">
            <h2 class="font-display text-lg font-extrabold tracking-tight text-white mb-4">
              Preguntas frecuentes
            </h2>

            <div class="space-y-3">
              @for (f of faqs; track f.q) {
                <details class="rounded-2xl bg-white/6 ring-1 ring-white/10 overflow-hidden group">
                  <summary class="flex items-center justify-between gap-3 p-4 cursor-pointer select-none">
                    <h3 class="text-sm font-semibold text-white/90">{{ f.q }}</h3>
                    <ion-icon name="chevron-down-outline" class="shrink-0 text-white/40 transition-transform group-open:rotate-180" aria-hidden="true"></ion-icon>
                  </summary>
                  <div class="px-4 pb-4 text-xs text-white/65 leading-relaxed" [innerHTML]="f.a"></div>
                </details>
              }
            </div>
          </section>

          <!-- =========================== CTA FINAL ========================== -->
          <section class="mt-10 rounded-3xl bg-sabios-glass backdrop-blur-md ring-1 ring-white/15 p-6 text-center">
            <h2 class="font-display text-xl font-extrabold tracking-tight text-white mb-2">
              Descarga Sabios y monta tu porra
            </h2>
            <p class="text-sm text-white/70 mb-5 max-w-sm mx-auto">
              Gratis para empezar. Crea tu liga, comparte el código con tu peña
              y que empiece la porra de LaLiga, la Champions y el Mundial.
            </p>

            <div class="flex flex-col sm:flex-row items-stretch sm:justify-center gap-3">
              <a href="https://play.google.com/store/apps/details?id=app.sabios"
                 target="_blank" rel="noopener"
                 aria-label="Descargar Sabios en Google Play"
                 class="flex items-center justify-center gap-3 px-6 py-3.5 rounded-2xl
                        bg-black/80 ring-1 ring-white/25 no-underline
                        hover:bg-black active:scale-[0.98] transition-all sm:min-w-[200px]">
                <svg viewBox="0 0 24 24" class="w-7 h-7 shrink-0 text-white" fill="currentColor"
                     xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                  <path d="M22.018 13.298l-3.919 2.218-3.515-3.493 3.543-3.521 3.891 2.202a1.49 1.49 0 0 1 0 2.594zM1.337.924a1.486 1.486 0 0 0-.112.568v21.017c0 .217.045.419.124.6l11.155-11.087L1.337.924zm12.207 10.065l3.258-3.238L3.45.195a1.466 1.466 0 0 0-.946-.179l11.04 10.973zm0 2.067l-11 10.933c.298.036.612-.016.906-.183l13.324-7.54-3.23-3.21z"/>
                </svg>
                <span class="text-left leading-tight">
                  <span class="block text-[10px] uppercase tracking-wider text-white/70">Disponible en</span>
                  <span class="block text-base font-bold text-white">Google Play</span>
                </span>
              </a>

              <a href="#" data-pending="true"
                 (click)="$event.preventDefault()"
                 aria-label="Descargar Sabios en el App Store"
                 class="flex items-center justify-center gap-3 px-6 py-3.5 rounded-2xl
                        bg-black/80 ring-1 ring-white/25 no-underline
                        hover:bg-black active:scale-[0.98] transition-all sm:min-w-[200px]">
                <svg viewBox="0 0 24 24" class="w-7 h-7 shrink-0 text-white" fill="currentColor"
                     xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                  <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"/>
                </svg>
                <span class="text-left leading-tight">
                  <span class="block text-[10px] uppercase tracking-wider text-white/70">Descárgala en el</span>
                  <span class="block text-base font-bold text-white">App Store</span>
                </span>
              </a>
            </div>

            <p class="text-[11px] text-white/40 tracking-wide mt-4">
              Sin apuestas de dinero real. Solo el orgullo de ganar a tus amigos.
            </p>
            <p class="text-xs text-white/50 mt-2">
              ¿Prefieres la web?
              <a routerLink="/auth/login" class="text-white/80 font-semibold underline">Entrar</a>
              <span class="text-white/30 mx-1">·</span>
              <a routerLink="/auth/register" class="text-white/80 font-semibold underline">Crear cuenta</a>
            </p>
          </section>

          <!-- ===================== INTERNAL LINKS (SEO) ===================== -->
          <section class="mt-10">
            <h2 class="font-display text-lg font-extrabold tracking-tight text-white mb-3">
              Aprende más sobre la porra
            </h2>
            <div class="space-y-2">
              @for (l of internalLinks; track l.href) {
                <a [routerLink]="l.href"
                   class="flex items-center gap-3 rounded-2xl bg-white/6 ring-1 ring-white/10 p-4 hover:bg-white/10 transition-colors no-underline">
                  <div class="shrink-0 w-9 h-9 rounded-xl bg-sabios-accent/20 flex items-center justify-center text-lg" aria-hidden="true">{{ l.icon }}</div>
                  <div>
                    <h3 class="font-bold text-white text-sm">{{ l.title }}</h3>
                    <p class="text-[10px] text-white/50 mt-0.5">{{ l.subtitle }}</p>
                  </div>
                  <ion-icon name="chevron-forward-outline" class="text-white/30 ml-auto text-lg" aria-hidden="true"></ion-icon>
                </a>
              }
            </div>
          </section>

          <!-- ============================ FOOTER ============================ -->
          <footer class="mt-8 text-center text-[10px] text-white/30 select-none space-y-2">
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
            <p class="uppercase tracking-[0.22em]">Sabios · v{{ version }}</p>
            <div class="flex items-center justify-center gap-3 flex-wrap">
              <a routerLink="/como-jugar" class="text-white/40 hover:text-white/60 underline cursor-pointer">Cómo jugar</a>
              <span class="text-white/20">·</span>
              <a routerLink="/reglas-puntuacion" class="text-white/40 hover:text-white/60 underline cursor-pointer">Reglas y puntuación</a>
              <span class="text-white/20">·</span>
              <a routerLink="/preguntas-frecuentes" class="text-white/40 hover:text-white/60 underline cursor-pointer">FAQ</a>
              <span class="text-white/20">·</span>
              <a routerLink="/blog" class="text-white/40 hover:text-white/60 underline cursor-pointer">Blog</a>
              <span class="text-white/20">·</span>
              <a routerLink="/about" class="text-white/40 hover:text-white/60 underline cursor-pointer">Sobre nosotros</a>
              <span class="text-white/20">·</span>
              <a routerLink="/contact" class="text-white/40 hover:text-white/60 underline cursor-pointer">Contacto</a>
              <span class="text-white/20">·</span>
              <a routerLink="/privacy" class="text-white/40 hover:text-white/60 underline cursor-pointer">Privacidad</a>
            </div>
          </footer>
        </div>
      </div>
    </ion-content>
  `,
  styles: [`
    :host { --ion-background-color: #04102a; }
    ion-content { --background: #04102a; }
  `],
})
export class LandingPage extends BasePage implements OnInit {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);

  /** Semver from package.json — shown in the bottom-of-landing footer
   *  as "Sabios · v0.0.1". Bumped by scripts/write-version.js. */
  public readonly version = VERSION;

  /** Feature cards — the app's selling points, keyword-rich. */
  public readonly features: FeatureCard[] = [
    {
      icon: '🔒',
      title: 'Ligas privadas',
      body: 'Crea tu liga y comparte el código de invitación de 6 caracteres por WhatsApp. Solo entra tu peña.',
    },
    {
      icon: '🎯',
      title: 'Predicciones por jornada',
      body: 'Marcador y 1-X-2 de cada partido. Se bloquean solas al pitido inicial: nadie predice con el partido empezado.',
    },
    {
      icon: '⏱️',
      title: 'Prórroga y penaltis',
      body: 'En las eliminatorias de Champions y Mundial también predices cómo se decide el cruce. En LaLiga, nunca.',
    },
    {
      icon: '🪙',
      title: 'SabiCoins y potenciadores',
      body: 'Gana monedas y gástalas en sabotaje, escudo o espía para picarte con tu peña.',
    },
    {
      icon: '🃏',
      title: 'Joker x2',
      body: 'Duplica los puntos de tu predicción estrella de la jornada. Elige bien cuándo jugarlo.',
    },
    {
      icon: '⭐',
      title: 'MVP del mes',
      body: 'Predice el mejor jugador del mes antes del primer partido y suma puntos extra.',
    },
    {
      icon: '📸',
      title: 'Comparte tu predicción',
      body: 'Genera una imagen con tu porra de la jornada y presume (o sufre) en el grupo.',
    },
    {
      icon: '🏆',
      title: 'Ranking doble',
      body: 'Clasificación por jornada y general de la temporada, actualizadas en vivo con cada gol.',
    },
  ];

  /** Three-step onboarding — download-first, per the funnel strategy. */
  public readonly steps: Step[] = [
    {
      title: 'Descarga la app',
      body: 'Gratis en Google Play y App Store. Crea tu cuenta en menos de un minuto, sin tarjeta.',
    },
    {
      title: 'Crea tu liga y comparte el código',
      body: 'Ponle nombre a tu peña y pasa el código de invitación por WhatsApp. Quien lo tenga entra al instante.',
    },
    {
      title: 'Predice y compite',
      body: 'Haz tu porra cada jornada. Los puntos se calculan solos y el ranking se mueve en vivo con cada gol.',
    },
  ];

  /** Pricing — one-time payment per league (never a subscription). */
  public readonly plans: Plan[] = [
    {
      name: 'FREE',
      price: '0 €',
      tagline: 'Para empezar con tu peña',
      highlight: false,
      features: [
        'Hasta 5 miembros por liga',
        'Predicciones de cada jornada (1-X-2)',
        'Puntos automáticos y ranking en vivo',
      ],
    },
    {
      name: 'PRO',
      price: '10 €',
      tagline: 'La porra completa, sin anuncios',
      highlight: true,
      features: [
        'Hasta 10 miembros por liga',
        'Sin anuncios',
        'Joker x2 por jornada',
        'Predicciones avanzadas (campeón, pichichi y más)',
      ],
    },
    {
      name: 'PLATINUM',
      price: '15 €',
      tagline: 'Para las peñas grandes',
      highlight: false,
      features: [
        'Miembros ilimitados',
        'Todo lo de PRO',
        'Marcador exacto',
        'Prórroga y penaltis en eliminatorias',
        'Y más extras para tu liga',
      ],
    },
  ];

  /** FAQ — keyword-rich, crawlable (answers are in the DOM inside <details>). */
  public readonly faqs: Faq[] = [
    {
      q: '¿Qué es una porra de fútbol entre amigos?',
      a:
        'Una <strong>porra de fútbol</strong> es un juego en el que cada participante predice los resultados ' +
        'de los partidos y de la competición, y quien más acierta gana. Sabios convierte la ' +
        '<strong>porra entre amigos</strong> de toda la vida en una app: las predicciones se bloquean solas, ' +
        'los puntos se calculan automáticamente y el ranking se actualiza en vivo.',
    },
    {
      q: '¿Sabios es una casa de apuestas? ¿Se juega con dinero real?',
      a:
        'No. Sabios <strong>no es una casa de apuestas</strong> y <strong>no se juega con dinero real</strong>. ' +
        'Es entretenimiento entre amigos: el premio de tu porra —una cena, una camiseta, presumir toda la ' +
        'temporada— lo decide tu peña fuera de la app. Nosotros no gestionamos apuestas ni premios.',
    },
    {
      q: '¿Cómo funciona la porra de LaLiga en la app?',
      a:
        'Sabios es la <strong>app de porra de LaLiga</strong> para tu peña: cada jornada predices el resultado ' +
        'de los partidos, y a nivel de temporada el campeón, el pichichi y la clasificación. Los resultados ' +
        'oficiales llegan solos a la app y el ranking de tu liga se mueve con cada gol.',
    },
    {
      q: '¿Puedo hacer predicciones de la Champions y del Mundial?',
      a:
        'Sí. Además de LaLiga, Sabios incluye <strong>predicciones de Champions</strong> y del Mundial. ' +
        'En sus eliminatorias también predices si el cruce se decide en la prórroga o en los penaltis — algo ' +
        'que en LaLiga no existe. Cada competición tiene su propia porra con tu misma peña.',
    },
    {
      q: '¿Cuánto cuesta? ¿Es una suscripción?',
      a:
        'Empezar es gratis: una liga FREE admite hasta 5 miembros. Si tu peña es mayor, la liga PRO (10 €) sube ' +
        'el aforo a 10 miembros y quita los anuncios, y la PLATINUM (15 €) lo deja ilimitado con todos los ' +
        'extras. Es un <strong>pago único por liga</strong>, no por persona, y <strong>no es una suscripción</strong>.',
    },
    {
      q: '¿En qué se diferencia de una quiniela entre amigos de toda la vida?',
      a:
        'La <strong>quiniela entre amigos</strong> clásica necesita a alguien apuntando resultados y sumando ' +
        'puntos a mano. En Sabios todo es automático: horas de cierre, puntuación con los resultados oficiales ' +
        'y ranking en vivo. Cero discusiones sobre quién dijo qué.',
    },
    {
      q: '¿Dónde descargo la app de Sabios?',
      a:
        'La tienes en Google Play para Android y en el App Store para iPhone. Descárgala gratis, crea tu liga ' +
        'y comparte el código con tu peña: en cinco minutos estáis compitiendo.',
    },
  ];

  /** Internal links — titles aligned with the ui/seo content pages. */
  public readonly internalLinks: InternalLink[] = [
    {
      href: '/como-jugar',
      icon: '🎯',
      title: 'Cómo jugar a la porra de fútbol',
      subtitle: 'Guía paso a paso: crear liga, invitar y predecir',
    },
    {
      href: '/reglas-puntuacion',
      icon: '🏆',
      title: 'Reglas y sistema de puntuación',
      subtitle: 'Cuántos puntos vale cada acierto, joker y bonus',
    },
    {
      href: '/laliga',
      icon: '🏟️',
      title: 'LaLiga: equipos, formato y calendario',
      subtitle: '20 equipos, 38 jornadas a ida y vuelta',
    },
    {
      href: '/laliga/clasificacion',
      icon: '📊',
      title: 'Clasificación de LaLiga',
      subtitle: 'Los 20 equipos de primera división',
    },
    {
      href: '/laliga/calendario',
      icon: '📅',
      title: 'Calendario de LaLiga',
      subtitle: '38 jornadas, de agosto a mayo',
    },
    {
      href: '/preguntas-frecuentes',
      icon: '❓',
      title: 'Preguntas frecuentes',
      subtitle: 'Pagos, niveles, privacidad y juego limpio',
    },
    {
      href: '/blog',
      icon: '📰',
      title: 'Blog de Sabios',
      subtitle: 'Guías, análisis y estrategia para tu porra',
    },
  ];

  /**
   * Landing-specific SEO, set statically (like the ui/seo pages) so the tab
   * title never races the i18n loader. Canonical is set per-route by the
   * Cloudflare Worker (src/index.ts), so it is intentionally NOT set here.
   * JSON-LD lives in index.html and is managed there — do not add it here.
   */
  public ngOnInit(): void {
    this.title.setTitle('Sabios — La porra de fútbol entre amigos | App para iOS y Android');
    this.meta.updateTag({
      name: 'description',
      content:
        'Descarga Sabios, la app de la porra de fútbol entre amigos: predice LaLiga, la Champions y el ' +
        'Mundial con tu peña. Puntos automáticos, ranking en vivo y sin dinero real. Gratis en Google Play y App Store.',
    });
    this.meta.updateTag({
      name: 'keywords',
      content:
        'porra de fútbol, porra entre amigos, app porra LaLiga, predicciones Champions, ' +
        'quiniela entre amigos, porra Mundial, app porra fútbol',
    });
  }
}
