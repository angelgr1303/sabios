import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { IonicModule } from '@ionic/angular';

import { BasePage } from '@app/ui/shared/base/base.page';
import { SabiosLogoComponent } from '@app/ui/shared/components/sabios-logo.component';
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
  imports: [CommonModule, RouterLink, IonicModule, SabiosLogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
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
            <app-sabios-logo [size]="140"></app-sabios-logo>

            <div class="space-y-2">
              <h1 class="font-display text-7xl font-extrabold tracking-tight leading-none
                         bg-gradient-to-b from-white to-white/60 bg-clip-text text-transparent">
                SABIOS
              </h1>
              <p class="sr-only">Sabios: la app para crear tu porra del Mundial 2026 entre amigos. Predicciones de resultados, quiniela de grupos y ranking en vivo.</p>
              <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full
                          bg-sabios-glass backdrop-blur-md ring-1 ring-white/15
                          text-[11px] font-semibold tracking-[0.2em] uppercase text-sabios-accent">
                <span class="w-1.5 h-1.5 rounded-full bg-sabios-accent"></span>
                Porra del Mundial 2026
                <span class="w-1.5 h-1.5 rounded-full bg-sabios-accent"></span>
              </div>
            </div>

            <p class="text-xl font-medium max-w-xs text-white/90 leading-snug">
              Demuestra quién es el <span class="text-sabios-accent font-bold">sabio</span> del fútbol.
            </p>
            <p class="text-sm text-white/60 max-w-xs">
              Crea tu peña, predice resultados y reta a tus amigos durante todo el Mundial.
            </p>

            <!-- Mini feature row -->
            <div class="flex items-center gap-5 mt-4">
              <div class="flex flex-col items-center gap-1">
                <div class="w-11 h-11 rounded-2xl bg-white/10 backdrop-blur-md ring-1 ring-white/15 flex items-center justify-center text-xl">🎯</div>
                <span class="text-[10px] uppercase tracking-wider text-white/70">Predice</span>
              </div>
              <div class="flex flex-col items-center gap-1">
                <div class="w-11 h-11 rounded-2xl bg-white/10 backdrop-blur-md ring-1 ring-white/15 flex items-center justify-center text-xl">⚽</div>
                <span class="text-[10px] uppercase tracking-wider text-white/70">Compite</span>
              </div>
              <div class="flex flex-col items-center gap-1">
                <div class="w-11 h-11 rounded-2xl bg-white/10 backdrop-blur-md ring-1 ring-white/15 flex items-center justify-center text-xl">🏆</div>
                <span class="text-[10px] uppercase tracking-wider text-white/70">Gana</span>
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
              Crear cuenta
            </button>
            <button
              type="button"
              (click)="goLogin()"
              class="w-full py-4 rounded-2xl bg-sabios-glass backdrop-blur-md
                     ring-1 ring-white/20 text-white font-semibold text-base
                     hover:bg-white/15 active:scale-[0.98] transition-all">
              Iniciar sesión
            </button>
            <p class="text-center text-[11px] text-white/40 tracking-wide mt-2">
              Pago único por liga PRO · Sin apuestas con dinero real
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
                    Abre Sabios en Safari
                  </h3>
                </div>
                <p class="text-sm text-amber-100/85">
                  En iPhone solo puedes instalar la app desde <strong>Safari</strong>.
                  Copia la URL y pégala en Safari para continuar.
                </p>
                <button type="button" (click)="copyUrl()"
                  class="mt-3 w-full py-2.5 rounded-xl bg-white/15 ring-1 ring-white/25
                         text-white text-sm font-semibold hover:bg-white/25 active:scale-95 transition-all">
                  {{ urlCopied ? '✓ URL copiada' : 'Copiar URL para Safari' }}
                </button>
              </div>
            }

            <!-- iOS Safari: pasos manuales (no hay API de install prompt en iOS) -->
            @else if (isIosSafari) {
              <div class="mt-8 rounded-3xl bg-white/8 backdrop-blur-md ring-1 ring-white/15 p-5">
                <div class="flex items-center gap-3 mb-3">
                  <div class="w-10 h-10 rounded-xl bg-sabios-accent/25 flex items-center justify-center text-xl">📲</div>
                  <div>
                    <h3 class="font-display text-base font-extrabold tracking-tight">Instala Sabios como app</h3>
                    <p class="text-[11px] text-white/55 mt-0.5">Detectamos iPhone con Safari · 3 toques</p>
                  </div>
                </div>
                <ol class="space-y-2.5 text-sm text-white/85">
                  <li class="flex gap-3">
                    <span class="shrink-0 w-6 h-6 rounded-full bg-sabios-accent text-sabios-primary text-xs font-bold flex items-center justify-center">1</span>
                    <span>Pulsa el botón <strong>Compartir</strong>
                      <ion-icon name="share-outline" class="align-middle text-base mx-0.5"></ion-icon>
                      en la barra de Safari (abajo en iOS).</span>
                  </li>
                  <li class="flex gap-3">
                    <span class="shrink-0 w-6 h-6 rounded-full bg-sabios-accent text-sabios-primary text-xs font-bold flex items-center justify-center">2</span>
                    <span>Selecciona <strong>"Añadir a pantalla de inicio"</strong>.</span>
                  </li>
                  <li class="flex gap-3">
                    <span class="shrink-0 w-6 h-6 rounded-full bg-sabios-accent text-sabios-primary text-xs font-bold flex items-center justify-center">3</span>
                    <span>Ábrela desde el icono dorado en tu home — funciona como app real.</span>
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
                    <h3 class="font-display text-base font-extrabold tracking-tight">Instala Sabios como app</h3>
                    <p class="text-[11px] text-white/55 mt-0.5">Detectamos Android</p>
                  </div>
                </div>

                @if (installPromptAvailable) {
                  <button type="button" (click)="installApp()"
                    class="w-full py-3.5 rounded-2xl bg-sabios-gold text-sabios-primary
                           font-extrabold tracking-wide shadow-sabios-glow
                           hover:brightness-105 active:scale-[0.98] transition-all
                           inline-flex items-center justify-center gap-2">
                    <ion-icon name="download-outline" class="text-lg"></ion-icon>
                    Instalar app
                  </button>
                  <p class="mt-2 text-center text-[11px] text-white/55">
                    Un solo tap. Aparecerá en tu pantalla de inicio.
                  </p>
                } @else {
                  <ol class="space-y-2.5 text-sm text-white/85">
                    <li class="flex gap-3">
                      <span class="shrink-0 w-6 h-6 rounded-full bg-sabios-accent text-sabios-primary text-xs font-bold flex items-center justify-center">1</span>
                      <span>Pulsa los tres puntos
                        <ion-icon name="ellipsis-vertical" class="align-middle text-base mx-0.5"></ion-icon>
                        arriba a la derecha en Chrome.</span>
                    </li>
                    <li class="flex gap-3">
                      <span class="shrink-0 w-6 h-6 rounded-full bg-sabios-accent text-sabios-primary text-xs font-bold flex items-center justify-center">2</span>
                      <span>Toca <strong>"Añadir a pantalla principal"</strong>
                        o <strong>"Instalar aplicación"</strong>.</span>
                    </li>
                    <li class="flex gap-3">
                      <span class="shrink-0 w-6 h-6 rounded-full bg-sabios-accent text-sabios-primary text-xs font-bold flex items-center justify-center">3</span>
                      <span>Ábrela desde el icono — se abre en pantalla completa.</span>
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
                  <h3 class="font-display text-base font-extrabold tracking-tight">Para instalar como app</h3>
                </div>
                <p class="text-sm text-white/80">
                  Abre esta URL en tu móvil (iPhone con Safari o Android con Chrome) y podrás
                  añadir Sabios a tu pantalla de inicio en 3 toques.
                </p>
                <button type="button" (click)="copyUrl()"
                  class="mt-3 w-full py-2.5 rounded-xl bg-white/15 ring-1 ring-white/25
                         text-white text-sm font-semibold hover:bg-white/25 active:scale-95 transition-all">
                  {{ urlCopied ? '✓ URL copiada' : 'Copiar URL' }}
                </button>
              </div>
            }
          }

          <!-- Cómo funciona (estilo "value props") -->
          <div class="mt-6 grid gap-3">
            <div class="flex items-start gap-3 rounded-2xl bg-white/6 ring-1 ring-white/10 p-4">
              <div class="text-2xl">🥇</div>
              <div>
                <h4 class="font-bold text-white">Crea tu peña</h4>
                <p class="text-xs text-white/65 leading-snug mt-0.5">
                  Una porra privada con tu peña. Comparte el código y se suman al instante.
                </p>
              </div>
            </div>
            <div class="flex items-start gap-3 rounded-2xl bg-white/6 ring-1 ring-white/10 p-4">
              <div class="text-2xl">🎯</div>
              <div>
                <h4 class="font-bold text-white">Más de 100 predicciones</h4>
                <p class="text-xs text-white/65 leading-snug mt-0.5">
                  Marcadores, ganadores de grupo, Pichichi, Balón de Oro, marcador exacto de la final…
                </p>
              </div>
            </div>
            <div class="flex items-start gap-3 rounded-2xl bg-white/6 ring-1 ring-white/10 p-4">
              <div class="text-2xl">🏆</div>
              <div>
                <h4 class="font-bold text-white">Ranking en vivo</h4>
                <p class="text-xs text-white/65 leading-snug mt-0.5">
                  Cada gol cuenta. Sigue tu posición y el resto de sabios en tu liga.
                </p>
              </div>
            </div>
            <div class="flex items-start gap-3 rounded-2xl bg-white/6 ring-1 ring-white/10 p-4">
              <div class="text-2xl">🚫💰</div>
              <div>
                <h4 class="font-bold text-white">Sin dinero real en apuestas</h4>
                <p class="text-xs text-white/65 leading-snug mt-0.5">
                  Pagas una vez por la liga PRO (funciones extra). El premio lo decide tu peña.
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
              Tiers
            </p>
            <div class="grid grid-cols-3 gap-1.5 text-center">
              <div class="rounded-xl py-3 px-1 ring-1 ring-white/10 bg-white/5">
                <div class="font-display text-[15px] font-extrabold text-white tracking-tight">FREE</div>
                <div class="text-[10px] text-white/60 mt-1 leading-tight">5 miembros<br>2 ligas</div>
                <div class="font-display text-base font-extrabold text-white mt-2">0€</div>
              </div>
              <div class="rounded-xl py-3 px-1 ring-1 ring-white/10 bg-white/5">
                <div class="font-display text-[15px] font-extrabold text-white tracking-tight">PRO</div>
                <div class="text-[10px] text-white/60 mt-1 leading-tight">10 miembros<br>sin ads</div>
                <div class="font-display text-base font-extrabold text-white mt-2">10€</div>
              </div>
              <div class="rounded-xl py-3 px-1 ring-1 ring-white/10 bg-white/5">
                <div class="font-display text-[13px] font-extrabold text-white tracking-tight whitespace-nowrap">PLATINUM</div>
                <div class="text-[10px] text-white/60 mt-1 leading-tight">Ilimitado<br>reglas custom</div>
                <div class="font-display text-base font-extrabold text-white mt-2">15€</div>
              </div>
            </div>
          </div>

          <!-- Social proof — stats -->
          <div class="mt-6 grid grid-cols-3 gap-2 text-center">
            <div class="rounded-2xl bg-white/6 ring-1 ring-white/10 py-3 px-2">
              <div class="font-display text-2xl font-extrabold text-sabios-accent">30s</div>
              <p class="text-[10px] text-white/60 mt-1 uppercase tracking-wider">Crear tu liga</p>
            </div>
            <div class="rounded-2xl bg-white/6 ring-1 ring-white/10 py-3 px-2">
              <div class="font-display text-2xl font-extrabold text-sabios-accent">16</div>
              <p class="text-[10px] text-white/60 mt-1 uppercase tracking-wider">Predicciones</p>
            </div>
            <div class="rounded-2xl bg-white/6 ring-1 ring-white/10 py-3 px-2">
              <div class="font-display text-2xl font-extrabold text-sabios-accent">0€</div>
              <p class="text-[10px] text-white/60 mt-1 uppercase tracking-wider">Para empezar</p>
            </div>
          </div>

          <!-- Cómo funciona — step-by-step SEO section -->
          <section class="mt-8">
            <h2 class="font-display text-lg font-extrabold tracking-tight text-white mb-1">
              Cómo funciona Sabios: tu porra del Mundial 2026 en 4 pasos
            </h2>
            <p class="text-xs text-white/55 mb-4">
              Crear una porra entre amigos para el Mundial nunca fue tan fácil. Sigue estos pasos y empieza a competir hoy.
            </p>

            <div class="space-y-3">
              <div class="flex items-start gap-4 rounded-2xl bg-white/6 ring-1 ring-white/10 p-4">
                <div class="shrink-0 w-10 h-10 rounded-full bg-sabios-accent text-sabios-primary text-lg font-extrabold flex items-center justify-center">1</div>
                <div>
                  <h3 class="font-bold text-white text-sm">Crea tu liga</h3>
                  <p class="text-xs text-white/65 leading-snug mt-0.5">
                    Regístrate gratis y abre una liga privada en 30 segundos. Elige entre FREE, PRO o PLATINUM según el tamaño de tu grupo.
                  </p>
                </div>
              </div>
              <div class="flex items-start gap-4 rounded-2xl bg-white/6 ring-1 ring-white/10 p-4">
                <div class="shrink-0 w-10 h-10 rounded-full bg-sabios-accent text-sabios-primary text-lg font-extrabold flex items-center justify-center">2</div>
                <div>
                  <h3 class="font-bold text-white text-sm">Invita a tu peña</h3>
                  <p class="text-xs text-white/65 leading-snug mt-0.5">
                    Comparte el código de invitación con tus amigos por WhatsApp, Telegram o donde quieras. Se unen en un toque.
                  </p>
                </div>
              </div>
              <div class="flex items-start gap-4 rounded-2xl bg-white/6 ring-1 ring-white/10 p-4">
                <div class="shrink-0 w-10 h-10 rounded-full bg-sabios-accent text-sabios-primary text-lg font-extrabold flex items-center justify-center">3</div>
                <div>
                  <h3 class="font-bold text-white text-sm">Haz tus predicciones</h3>
                  <p class="text-xs text-white/65 leading-snug mt-0.5">
                    Predice marcadores exactos, ganadores de grupo, Pichichi, Balón de Oro y mucho más antes de cada partido del Mundial 2026.
                  </p>
                </div>
              </div>
              <div class="flex items-start gap-4 rounded-2xl bg-white/6 ring-1 ring-white/10 p-4">
                <div class="shrink-0 w-10 h-10 rounded-full bg-sabios-accent text-sabios-primary text-lg font-extrabold flex items-center justify-center">4</div>
                <div>
                  <h3 class="font-bold text-white text-sm">Sigue el ranking en vivo</h3>
                  <p class="text-xs text-white/65 leading-snug mt-0.5">
                    Los puntos se calculan automáticamente con cada gol. Sigue tu posición en tiempo real y descubre quién es el verdadero sabio de tu peña.
                  </p>
                </div>
              </div>
            </div>
          </section>

          <!-- Más de 100 predicciones — keyword-rich feature list -->
          <section class="mt-8">
            <h2 class="font-display text-lg font-extrabold tracking-tight text-white mb-1">
              Más de 100 predicciones del Mundial 2026
            </h2>
            <p class="text-xs text-white/55 mb-4">
              Sabios no es una quiniela simple. Ofrecemos la porra más completa del Mundial con 16 categorías de pronóstico diferentes.
            </p>

            <div class="grid grid-cols-2 gap-2">
              <div class="rounded-xl bg-white/6 ring-1 ring-white/10 p-3">
                <div class="flex items-center gap-2 mb-1">
                  <span class="text-base">🎯</span>
                  <h3 class="font-bold text-white text-xs">Marcador exacto</h3>
                </div>
                <p class="text-[10px] text-white/55 leading-snug">Acierta el resultado exacto del partido. La predicción que más puntos da: 5 pts.</p>
              </div>
              <div class="rounded-xl bg-white/6 ring-1 ring-white/10 p-3">
                <div class="flex items-center gap-2 mb-1">
                  <span class="text-base">✅</span>
                  <h3 class="font-bold text-white text-xs">Ganador del partido</h3>
                </div>
                <p class="text-[10px] text-white/55 leading-snug">Predice quién gana o si empatan. Puntos seguros si conoces el fútbol: 2 pts.</p>
              </div>
              <div class="rounded-xl bg-white/6 ring-1 ring-white/10 p-3">
                <div class="flex items-center gap-2 mb-1">
                  <span class="text-base">🏅</span>
                  <h3 class="font-bold text-white text-xs">Ganador del grupo</h3>
                </div>
                <p class="text-[10px] text-white/55 leading-snug">Elige qué selección terminará primera en cada uno de los 12 grupos del Mundial.</p>
              </div>
              <div class="rounded-xl bg-white/6 ring-1 ring-white/10 p-3">
                <div class="flex items-center gap-2 mb-1">
                  <span class="text-base">🏆</span>
                  <h3 class="font-bold text-white text-xs">Campeón del torneo</h3>
                </div>
                <p class="text-[10px] text-white/55 leading-snug">La apuesta reina: elige qué selección levantará la copa del Mundial 2026.</p>
              </div>
              <div class="rounded-xl bg-white/6 ring-1 ring-white/10 p-3">
                <div class="flex items-center gap-2 mb-1">
                  <span class="text-base">👟</span>
                  <h3 class="font-bold text-white text-xs">Pichichi</h3>
                </div>
                <p class="text-[10px] text-white/55 leading-snug">Predice quién será el máximo goleador del Mundial 2026. Haaland, Mbappé, Vini Jr...</p>
              </div>
              <div class="rounded-xl bg-white/6 ring-1 ring-white/10 p-3">
                <div class="flex items-center gap-2 mb-1">
                  <span class="text-base">⭐</span>
                  <h3 class="font-bold text-white text-xs">Balón de Oro</h3>
                </div>
                <p class="text-[10px] text-white/55 leading-snug">El mejor jugador del torneo. No siempre coincide con el Pichichi.</p>
              </div>
              <div class="rounded-xl bg-white/6 ring-1 ring-white/10 p-3">
                <div class="flex items-center gap-2 mb-1">
                  <span class="text-base">🥈</span>
                  <h3 class="font-bold text-white text-xs">Subcampeón</h3>
                </div>
                <p class="text-[10px] text-white/55 leading-snug">Adivina qué selección llegará a la final pero se quedará sin el título.</p>
              </div>
              <div class="rounded-xl bg-white/6 ring-1 ring-white/10 p-3">
                <div class="flex items-center gap-2 mb-1">
                  <span class="text-base">📊</span>
                  <h3 class="font-bold text-white text-xs">Marcador de la final</h3>
                </div>
                <p class="text-[10px] text-white/55 leading-snug">Predice el resultado exacto de la gran final del Mundial. Máxima puntuación.</p>
              </div>
            </div>
            <p class="text-[10px] text-white/40 mt-3 text-center">
              Y más: clasificados de octavos, cuartos, semifinales, tercer puesto, selección revelación, fase de grupos con más goles...
            </p>
          </section>

          <!-- ¿Por qué Sabios? — trust / differentiator section -->
          <section class="mt-8">
            <h2 class="font-display text-lg font-extrabold tracking-tight text-white mb-1">
              ¿Por qué elegir Sabios para tu porra del Mundial?
            </h2>
            <p class="text-xs text-white/55 mb-4">
              Sabios es la app de porras del Mundial 2026 diseñada para grupos de amigos, peñas y compañeros de trabajo.
            </p>

            <div class="grid grid-cols-2 gap-2">
              <div class="rounded-2xl bg-white/6 ring-1 ring-white/10 p-4">
                <div class="text-2xl mb-2">🚫</div>
                <h3 class="font-bold text-white text-sm">Sin apuestas</h3>
                <p class="text-xs text-white/65 leading-snug mt-1">
                  No es una casa de apuestas. Es una porra entre amigos para el Mundial 2026. El premio lo decide tu peña: una cena, una camiseta o simplemente el honor.
                </p>
              </div>
              <div class="rounded-2xl bg-white/6 ring-1 ring-white/10 p-4">
                <div class="text-2xl mb-2">📡</div>
                <h3 class="font-bold text-white text-sm">Datos en tiempo real</h3>
                <p class="text-xs text-white/65 leading-snug mt-1">
                  Los resultados se actualizan automáticamente cada 5 minutos con datos oficiales. Los puntos y el ranking de tu liga se recalculan con cada gol.
                </p>
              </div>
              <div class="rounded-2xl bg-white/6 ring-1 ring-white/10 p-4">
                <div class="text-2xl mb-2">⚙️</div>
                <h3 class="font-bold text-white text-sm">Tu peña, tus reglas</h3>
                <p class="text-xs text-white/65 leading-snug mt-1">
                  Con la liga PLATINUM puedes personalizar las puntuaciones de cada tipo de predicción. Crea el sistema de puntos perfecto para tu grupo.
                </p>
              </div>
              <div class="rounded-2xl bg-white/6 ring-1 ring-white/10 p-4">
                <div class="text-2xl mb-2">💚</div>
                <h3 class="font-bold text-white text-sm">Gratis para siempre</h3>
                <p class="text-xs text-white/65 leading-snug mt-1">
                  La liga FREE no caduca ni tiene límite de tiempo. Hasta 5 miembros y 2 ligas sin pagar nada. Ideal para probar Sabios con tu grupo más cercano.
                </p>
              </div>
            </div>
          </section>

          <!-- Internal links — SEO crawlable anchors -->
          <section class="mt-8">
            <h2 class="font-display text-lg font-extrabold tracking-tight text-white mb-3">
              Información del Mundial 2026
            </h2>
            <div class="space-y-2">
              <a routerLink="/mundial/grupos"
                 class="flex items-center gap-3 rounded-2xl bg-white/6 ring-1 ring-white/10 p-4 hover:bg-white/10 transition-colors">
                <div class="shrink-0 w-9 h-9 rounded-xl bg-sabios-accent/20 flex items-center justify-center text-lg">🌍</div>
                <div>
                  <h3 class="font-bold text-white text-sm">Ver los grupos del Mundial 2026</h3>
                  <p class="text-[10px] text-white/50 mt-0.5">Las 48 selecciones clasificadas, repartidas en 12 grupos.</p>
                </div>
                <ion-icon name="chevron-forward-outline" class="text-white/30 ml-auto text-lg"></ion-icon>
              </a>
              <a routerLink="/mundial/calendario"
                 class="flex items-center gap-3 rounded-2xl bg-white/6 ring-1 ring-white/10 p-4 hover:bg-white/10 transition-colors">
                <div class="shrink-0 w-9 h-9 rounded-xl bg-sabios-accent/20 flex items-center justify-center text-lg">📅</div>
                <div>
                  <h3 class="font-bold text-white text-sm">Consulta el calendario completo</h3>
                  <p class="text-[10px] text-white/50 mt-0.5">Fechas, horarios y sedes de los 104 partidos del Mundial.</p>
                </div>
                <ion-icon name="chevron-forward-outline" class="text-white/30 ml-auto text-lg"></ion-icon>
              </a>
            </div>
          </section>

          <!-- FAQ section — keyword-rich, crawlable -->
          <section class="mt-8">
            <h2 class="font-display text-lg font-extrabold tracking-tight text-white mb-4">
              Preguntas frecuentes sobre la porra del Mundial 2026
            </h2>

            <div class="space-y-3">
              <details class="rounded-2xl bg-white/6 ring-1 ring-white/10 overflow-hidden group">
                <summary class="flex items-center justify-between p-4 cursor-pointer text-sm font-semibold text-white/90 select-none">
                  <span>¿Qué es una porra del Mundial?</span>
                  <ion-icon name="chevron-down-outline" class="text-white/40 transition-transform group-open:rotate-180"></ion-icon>
                </summary>
                <div class="px-4 pb-4 text-xs text-white/65 leading-relaxed">
                  Una porra del Mundial es un juego de predicciones entre amigos donde cada participante
                  pronostica resultados de partidos, ganadores de grupo, el Pichichi y más. Con Sabios
                  puedes crear tu porra del Mundial 2026 gratis y competir en ligas privadas con tu peña.
                  Consulta los <a routerLink="/mundial/grupos" class="text-sabios-accent underline">grupos del Mundial 2026</a>
                  y el <a routerLink="/mundial/calendario" class="text-sabios-accent underline">calendario completo</a>.
                </div>
              </details>

              <details class="rounded-2xl bg-white/6 ring-1 ring-white/10 overflow-hidden group">
                <summary class="flex items-center justify-between p-4 cursor-pointer text-sm font-semibold text-white/90 select-none">
                  <span>¿Cómo funciona Sabios?</span>
                  <ion-icon name="chevron-down-outline" class="text-white/40 transition-transform group-open:rotate-180"></ion-icon>
                </summary>
                <div class="px-4 pb-4 text-xs text-white/65 leading-relaxed">
                  Creas una cuenta gratuita, abres una liga privada y compartes el código de invitación con tus amigos.
                  Cada miembro hace sus predicciones antes de que empiece cada partido del Mundial 2026.
                  Los puntos se calculan automáticamente y el ranking se actualiza en vivo con cada gol.
                </div>
              </details>

              <details class="rounded-2xl bg-white/6 ring-1 ring-white/10 overflow-hidden group">
                <summary class="flex items-center justify-between p-4 cursor-pointer text-sm font-semibold text-white/90 select-none">
                  <span>¿Es gratis crear una porra entre amigos?</span>
                  <ion-icon name="chevron-down-outline" class="text-white/40 transition-transform group-open:rotate-180"></ion-icon>
                </summary>
                <div class="px-4 pb-4 text-xs text-white/65 leading-relaxed">
                  Sí. La liga FREE permite hasta 5 miembros y 2 ligas sin coste alguno. Para grupos más grandes
                  existen los planes PRO (10 miembros, 10 €) y Platinum (ilimitado, 15 €). Es un pago único por liga,
                  no una suscripción.
                </div>
              </details>

              <details class="rounded-2xl bg-white/6 ring-1 ring-white/10 overflow-hidden group">
                <summary class="flex items-center justify-between p-4 cursor-pointer text-sm font-semibold text-white/90 select-none">
                  <span>¿Cuántos tipos de predicciones hay?</span>
                  <ion-icon name="chevron-down-outline" class="text-white/40 transition-transform group-open:rotate-180"></ion-icon>
                </summary>
                <div class="px-4 pb-4 text-xs text-white/65 leading-relaxed">
                  Sabios ofrece Más de 100 predicciones: marcadores de partidos, ganadores de grupo,
                  clasificados de octavos a la final, Pichichi, Balón de Oro, marcador exacto de la final y más.
                  No es solo una quiniela: es la porra más completa del Mundial 2026.
                </div>
              </details>

              <details class="rounded-2xl bg-white/6 ring-1 ring-white/10 overflow-hidden group">
                <summary class="flex items-center justify-between p-4 cursor-pointer text-sm font-semibold text-white/90 select-none">
                  <span>¿Se apuesta dinero real?</span>
                  <ion-icon name="chevron-down-outline" class="text-white/40 transition-transform group-open:rotate-180"></ion-icon>
                </summary>
                <div class="px-4 pb-4 text-xs text-white/65 leading-relaxed">
                  No. Sabios no es una casa de apuestas. Es una porra entre amigos para el Mundial 2026.
                  El premio (si lo hay) lo decide tu peña: una cena, una camiseta, derechos de presumir...
                  lo que queráis.
                </div>
              </details>
            </div>
          </section>

          <!-- Footer -->
          <div class="mt-6 text-center text-[10px] text-white/30 select-none space-y-2">
            <p class="uppercase tracking-[0.22em]">Sabios · v{{ version }}</p>
            <div class="flex items-center justify-center gap-3 flex-wrap">
              <a routerLink="/about" class="text-white/40 hover:text-white/60 underline cursor-pointer">Sobre nosotros</a>
              <span class="text-white/20">·</span>
              <a routerLink="/contact" class="text-white/40 hover:text-white/60 underline cursor-pointer">Contacto</a>
              <span class="text-white/20">·</span>
              <a routerLink="/privacy" class="text-white/40 hover:text-white/60 underline cursor-pointer">Privacidad</a>
            </div>
          </div>
        </div>
      </div>
    </ion-content>
  `,
  styles: [`
    :host { --ion-background-color: #04102a; }
    ion-content { --background: #04102a; }
  `],
})
export class LandingPage extends BasePage implements OnInit, OnDestroy {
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
    window.removeEventListener('beforeinstallprompt', this.beforeInstallHandler);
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
}
