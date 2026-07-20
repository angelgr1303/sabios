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
  /** Bento layout: featured cards span 2 columns on desktop. */
  featured?: boolean;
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
 * Landing pública de sabiosporra.com — desde el pivote a nativo, la web es el
 * EMBUDO de la app: una página de marketing/SEO cuyo único objetivo es
 * posicionar ("porra de fútbol entre amigos") y llevar a las stores.
 *
 * Dirección de diseño: "noche de estadio" — editorial deportivo premium sobre
 * navy profundo, tipografía display gigante, oro como único acento y un iPhone
 * real (captura de la app) como pieza central del hero. Texto estático en
 * español (sin Transloco) para que el crawler lo vea sin esperar al loader.
 *
 * Política de movimiento: SOLO entradas one-shot en el hero (forwards, cortas,
 * desactivadas con prefers-reduced-motion). Nada en bucle.
 */
@Component({
  selector: 'app-landing-page',
  standalone: true,
  imports: [IonicModule, RouterLink, SabiosLogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-content class="ld-content" [fullscreen]="true">
      <div class="ld-root">

        <!-- ====================== NAV ====================== -->
        <header class="ld-nav">
          <a class="ld-nav__brand" href="/" aria-label="Sabios, inicio">
            <app-sabios-logo [size]="34"></app-sabios-logo>
            <span class="ld-nav__word font-display">SABIOS</span>
          </a>
          <nav class="ld-nav__actions">
            <a routerLink="/auth/login" class="ld-nav__login">Entrar</a>
            <a href="#descargar" class="ld-nav__cta">Descargar gratis</a>
          </nav>
        </header>

        <!-- ====================== HERO ====================== -->
        <section class="ld-hero" id="descargar">
          <div class="ld-hero__bg" aria-hidden="true">
            <div class="ld-hero__spot ld-hero__spot--l"></div>
            <div class="ld-hero__spot ld-hero__spot--r"></div>
            <div class="ld-hero__grid"></div>
          </div>

          <div class="ld-hero__inner">
            <div class="ld-hero__copy">
              <p class="ld-overline ld-rise" style="--d: 0ms">
                LaLiga · Champions
              </p>
              <h1 class="ld-hero__title font-display ld-rise" style="--d: 60ms">
                La porra de<br />
                fútbol <span class="ld-hero__title-accent">entre<br />amigos.</span>
              </h1>
              <p class="ld-hero__sub ld-rise" style="--d: 120ms">
                Predice cada jornada con tu peña: resultados, pichichi, campeón y
                hasta los penaltis de las eliminatorias. Puntos automáticos,
                ranking en vivo y cero discusiones. Sin dinero real.
              </p>

              <div class="ld-badges ld-rise" style="--d: 180ms">
                <a
                  href="https://play.google.com/store/apps/details?id=app.sabios"
                  class="ld-badge"
                  rel="noopener"
                  aria-label="Descargar Sabios en Google Play">
                  <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
                    <path d="M4.1 2.3 13.9 12 4.1 21.7c-.4-.2-.6-.6-.6-1.2V3.5c0-.6.2-1 .6-1.2z" fill="#4ecde6"/>
                    <path d="m17 8.9-2.4 2.4-9.8-9.7c.3-.2.8-.2 1.3.1L17 8.9z" fill="#3ddc84"/>
                    <path d="M17 15.1 6.1 21.3c-.5.3-1 .3-1.3.1l9.8-9.7L17 15.1z" fill="#f4c95d"/>
                    <path d="m20.4 13-3.4 2.1-2.7-2.6 2.7-2.6L20.4 11c1 .6 1 1.4 0 2z" fill="#e8574c"/>
                  </svg>
                  <span class="ld-badge__text">
                    <small>Disponible en</small>
                    <strong>Google Play</strong>
                  </span>
                </a>
                <a
                  href="#"
                  (click)="$event.preventDefault()"
                  class="ld-badge"
                  data-pending="true"
                  aria-label="Muy pronto en el App Store">
                  <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
                    <path d="M16.365 12.79c-.024-2.44 1.994-3.61 2.085-3.668-1.136-1.662-2.903-1.89-3.53-1.915-1.503-.152-2.933.885-3.695.885-.76 0-1.938-.863-3.186-.84-1.64.024-3.152.953-3.995 2.42-1.704 2.953-.435 7.326 1.224 9.723.81 1.173 1.775 2.49 3.042 2.443 1.22-.049 1.681-.79 3.157-.79 1.475 0 1.89.79 3.185.766 1.316-.024 2.148-1.196 2.953-2.373.93-1.36 1.313-2.677 1.335-2.745-.029-.013-2.561-.983-2.575-3.906zM13.94 5.62c.672-.815 1.126-1.947 1.002-3.075-.968.04-2.14.645-2.835 1.458-.622.72-1.167 1.872-1.02 2.976 1.08.084 2.18-.548 2.853-1.36z"/>
                  </svg>
                  <span class="ld-badge__text">
                    <small>Muy pronto en el</small>
                    <strong>App Store</strong>
                  </span>
                </a>
              </div>

              <p class="ld-hero__trust ld-rise" style="--d: 240ms">
                Gratis para empezar · Sin dinero real · Tu liga lista en 5 minutos
              </p>
            </div>

            <div class="ld-hero__device ld-rise" style="--d: 200ms">
              <div class="ld-phone">
                <img
                  src="assets/img/app-home.webp"
                  width="420"
                  height="913"
                  alt="La app de Sabios mostrando tus ligas de LaLiga y Champions con la cuenta atrás de la jornada"
                  fetchpriority="high" />
              </div>
              <div class="ld-phone__chip ld-phone__chip--top">
                <img src="assets/icons/sabicoin.svg" alt="" width="15" height="15" class="ld-coin" />
                SabiCoins y power-ups
              </div>
              <div class="ld-phone__chip ld-phone__chip--bottom">📈 Ranking en vivo</div>
            </div>
          </div>
        </section>

        <!-- ====================== CLAIM BAND ====================== -->
        <div class="ld-band font-display" aria-hidden="true">
          PREDICE · COMPITE · PRESUME
        </div>

        <!-- ====================== QUÉ ES ====================== -->
        <section class="ld-section">
          <p class="ld-overline">01 · Qué es Sabios</p>
          <div class="ld-what">
            <h2 class="ld-what__title font-display">
              La quiniela de tu grupo de WhatsApp,
              <span class="ld-gold">sin el Excel</span> y sin discusiones.
            </h2>
            <div class="ld-what__body">
              <p>
                Sabios es la <strong>porra de fútbol entre amigos</strong> de toda la
                vida convertida en app. Cada uno hace sus predicciones antes de que
                empiece la jornada; la app cierra las apuestas al pitido inicial,
                puntúa con los resultados oficiales y mueve el ranking en vivo con
                cada gol.
              </p>
              <p>
                El premio lo pone tu peña — una cena, una camiseta, presumir toda la
                temporada. Aquí <strong>no se juega dinero real</strong>: solo honor.
              </p>
              <ul class="ld-what__stats">
                <li>
                  <span class="ld-what__num font-display">100+</span>
                  <span class="ld-what__lbl">predicciones distintas</span>
                </li>
                <li>
                  <span class="ld-what__num font-display">3</span>
                  <span class="ld-what__lbl">competiciones</span>
                </li>
                <li>
                  <span class="ld-what__num font-display">0 €</span>
                  <span class="ld-what__lbl">para empezar</span>
                </li>
              </ul>
            </div>
          </div>
        </section>

        <!-- ====================== FEATURES (bento) ====================== -->
        <section class="ld-section">
          <p class="ld-overline">02 · Lo que puedes hacer</p>
          <h2 class="ld-h2 font-display">Mucho más que un 1-X-2</h2>
          <div class="ld-bento">
            @for (f of features; track f.title) {
              <article class="ld-card" [class.ld-card--featured]="f.featured">
                <span class="ld-card__icon" aria-hidden="true">
                  @if (f.icon === 'sabicoin') {
                    <img src="assets/icons/sabicoin.svg" alt="" width="24" height="24" />
                  } @else {
                    {{ f.icon }}
                  }
                </span>
                <h3 class="ld-card__title font-display">{{ f.title }}</h3>
                <p class="ld-card__body">{{ f.body }}</p>
              </article>
            }
          </div>
        </section>

        <!-- ====================== CÓMO FUNCIONA ====================== -->
        <section class="ld-section">
          <p class="ld-overline">03 · Cómo funciona</p>
          <h2 class="ld-h2 font-display">De cero a porra en tres pasos</h2>
          <ol class="ld-steps">
            @for (s of steps; track s.title; let i = $index) {
              <li class="ld-step">
                <span class="ld-step__num font-display" aria-hidden="true">0{{ i + 1 }}</span>
                <h3 class="ld-step__title font-display">{{ s.title }}</h3>
                <p class="ld-step__body">{{ s.body }}</p>
              </li>
            }
          </ol>
        </section>

        <!-- ====================== PLANES ====================== -->
        <section class="ld-section" id="planes">
          <p class="ld-overline">04 · Planes</p>
          <h2 class="ld-h2 font-display">Pago único por liga y temporada. Nunca suscripción.</h2>
          <div class="ld-plans">
            @for (p of plans; track p.name) {
              <article class="ld-plan" [class.ld-plan--hot]="p.highlight">
                @if (p.highlight) {
                  <span class="ld-plan__flag">Recomendada</span>
                }
                <h3 class="ld-plan__name font-display">{{ p.name }}</h3>
                <p class="ld-plan__price font-display">{{ p.price }}</p>
                <p class="ld-plan__tag">{{ p.tagline }}</p>
                <ul class="ld-plan__list">
                  @for (item of p.features; track item) {
                    <li>{{ item }}</li>
                  }
                </ul>
              </article>
            }
          </div>
          <p class="ld-plans__note">
            El pago lo hace quien crea la liga, una sola vez por temporada, y juega
            toda la peña. Al acabar la temporada la liga queda como archivo: la
            gráfica y todas las predicciones siguen ahí para las risas.
          </p>
        </section>

        <!-- ====================== FAQ ====================== -->
        <section class="ld-section" id="faq">
          <p class="ld-overline">05 · Preguntas frecuentes</p>
          <h2 class="ld-h2 font-display">Lo que todo el mundo pregunta</h2>
          <div class="ld-faq">
            @for (f of faqs; track f.q) {
              <details class="ld-faq__item">
                <summary>
                  <span>{{ f.q }}</span>
                  <span class="ld-faq__plus" aria-hidden="true">+</span>
                </summary>
                <p [innerHTML]="f.a"></p>
              </details>
            }
          </div>
        </section>

        <!-- ====================== CTA FINAL ====================== -->
        <section class="ld-cta">
          <h2 class="ld-cta__title font-display">Tu peña ya tarda.</h2>
          <p class="ld-cta__sub">
            Descarga Sabios gratis, crea tu liga y comparte el código. La próxima
            jornada se juega con porra.
          </p>
          <div class="ld-badges ld-badges--dark">
            <a
              href="https://play.google.com/store/apps/details?id=app.sabios"
              class="ld-badge ld-badge--onGold"
              rel="noopener"
              aria-label="Descargar Sabios en Google Play">
              <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
                <path d="M4.1 2.3 13.9 12 4.1 21.7c-.4-.2-.6-.6-.6-1.2V3.5c0-.6.2-1 .6-1.2z" fill="#4ecde6"/>
                <path d="m17 8.9-2.4 2.4-9.8-9.7c.3-.2.8-.2 1.3.1L17 8.9z" fill="#3ddc84"/>
                <path d="M17 15.1 6.1 21.3c-.5.3-1 .3-1.3.1l9.8-9.7L17 15.1z" fill="#f4c95d"/>
                <path d="m20.4 13-3.4 2.1-2.7-2.6 2.7-2.6L20.4 11c1 .6 1 1.4 0 2z" fill="#e8574c"/>
              </svg>
              <span class="ld-badge__text">
                <small>Disponible en</small>
                <strong>Google Play</strong>
              </span>
            </a>
            <a
              href="#"
              (click)="$event.preventDefault()"
              class="ld-badge ld-badge--onGold"
              data-pending="true"
              aria-label="Muy pronto en el App Store">
              <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
                <path d="M16.365 12.79c-.024-2.44 1.994-3.61 2.085-3.668-1.136-1.662-2.903-1.89-3.53-1.915-1.503-.152-2.933.885-3.695.885-.76 0-1.938-.863-3.186-.84-1.64.024-3.152.953-3.995 2.42-1.704 2.953-.435 7.326 1.224 9.723.81 1.173 1.775 2.49 3.042 2.443 1.22-.049 1.681-.79 3.157-.79 1.475 0 1.89.79 3.185.766 1.316-.024 2.148-1.196 2.953-2.373.93-1.36 1.313-2.677 1.335-2.745-.029-.013-2.561-.983-2.575-3.906zM13.94 5.62c.672-.815 1.126-1.947 1.002-3.075-.968.04-2.14.645-2.835 1.458-.622.72-1.167 1.872-1.02 2.976 1.08.084 2.18-.548 2.853-1.36z"/>
              </svg>
              <span class="ld-badge__text">
                <small>Muy pronto en el</small>
                <strong>App Store</strong>
              </span>
            </a>
          </div>
          <p class="ld-cta__login">
            ¿Ya tienes cuenta? <a routerLink="/auth/login">Entra aquí</a>
          </p>
        </section>

        <!-- ====================== SEO LINKS ====================== -->
        <section class="ld-section ld-section--tight">
          <p class="ld-overline">Sigue leyendo</p>
          <div class="ld-links">
            @for (l of internalLinks; track l.href) {
              <a [routerLink]="l.href" class="ld-link">
                <span class="ld-link__icon" aria-hidden="true">{{ l.icon }}</span>
                <span class="ld-link__text">
                  <strong>{{ l.title }}</strong>
                  <small>{{ l.subtitle }}</small>
                </span>
              </a>
            }
          </div>
        </section>

        <!-- ====================== FOOTER ====================== -->
        <footer class="ld-footer">
          <div class="ld-footer__brand">
            <app-sabios-logo [size]="30"></app-sabios-logo>
            <span class="font-display">SABIOS</span>
          </div>
          <p class="ld-footer__claim">
            La porra de fútbol entre amigos. Sin dinero real, con mucho honor.
          </p>
          <nav class="ld-footer__nav">
            <a routerLink="/como-jugar">Cómo jugar</a>
            <a routerLink="/reglas-puntuacion">Reglas</a>
            <a routerLink="/laliga">LaLiga</a>
            <a routerLink="/preguntas-frecuentes">FAQ</a>
            <a routerLink="/blog">Blog</a>
            <a routerLink="/auth/register">Crear cuenta</a>
            <a routerLink="/privacy">Privacidad</a>
            <a routerLink="/terminos">Términos</a>
          </nav>
          <p class="ld-footer__meta">Sabios · v{{ version }} · hola&#64;sabiosporra.com</p>
        </footer>
      </div>
    </ion-content>
  `,
  styles: [`
    /* ============ base ============ */
    .ld-content {
      --background: #060d1c;
      /* ion-content pinta el texto con su --color (navy en tema claro) — la
         landing es navy-sobre-navy si se hereda, así que se fija en ambos. */
      --color: #f5f7fb;
      color: #f5f7fb;
    }
    .ld-root {
      color: #f5f7fb;
      min-height: 100%;
      background:
        radial-gradient(1100px 520px at 85% -140px, rgba(244, 201, 93, 0.07), transparent 62%),
        linear-gradient(180deg, #081326 0%, #060d1c 46%, #04091a 100%);
      overflow-x: hidden;
    }
    .ld-root * { box-sizing: border-box; }
    a { -webkit-tap-highlight-color: transparent; }

    .ld-overline {
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.28em;
      text-transform: uppercase;
      color: #f4c95d;
      margin: 0 0 14px;
    }
    .ld-h2 {
      font-size: clamp(1.75rem, 4.4vw, 2.9rem);
      font-weight: 800;
      letter-spacing: -0.02em;
      line-height: 1.05;
      margin: 0 0 34px;
    }
    .ld-gold { color: #f4c95d; }
    .ld-section {
      max-width: 1120px;
      margin: 0 auto;
      padding: clamp(64px, 9vw, 110px) 22px 0;
    }
    .ld-section--tight { padding-top: clamp(44px, 6vw, 70px); }

    /* one-shot: entrada del hero (forwards, nunca en bucle) */
    .ld-rise {
      opacity: 0;
      transform: translateY(14px);
      animation: ldRise 560ms cubic-bezier(0.22, 0.9, 0.3, 1) forwards;
      animation-delay: var(--d, 0ms);
    }
    @keyframes ldRise { to { opacity: 1; transform: translateY(0); } }
    @media (prefers-reduced-motion: reduce) {
      .ld-rise { animation: none; opacity: 1; transform: none; }
    }

    /* ============ nav ============ */
    .ld-nav {
      position: sticky;
      top: 0;
      z-index: 40;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px clamp(16px, 4vw, 40px);
      padding-top: calc(12px + env(safe-area-inset-top));
      background: rgba(6, 13, 28, 0.78);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      border-bottom: 1px solid rgba(255, 255, 255, 0.06);
    }
    .ld-nav__brand {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      text-decoration: none;
      color: #fff;
    }
    .ld-nav__word {
      font-weight: 800;
      letter-spacing: 0.12em;
      font-size: 15px;
    }
    .ld-nav__actions { display: flex; align-items: center; gap: 18px; }
    .ld-nav__login {
      color: rgba(255, 255, 255, 0.75);
      text-decoration: none;
      font-size: 14px;
      font-weight: 600;
    }
    .ld-nav__login:hover { color: #fff; }
    .ld-nav__cta {
      display: inline-block;
      padding: 9px 18px;
      border-radius: 9999px;
      background: linear-gradient(135deg, #f7d97c, #f4c95d 55%, #e0ab2f);
      color: #0b1d3a;
      font-size: 13px;
      font-weight: 800;
      letter-spacing: 0.02em;
      text-decoration: none;
      box-shadow: 0 6px 18px rgba(244, 201, 93, 0.28);
      transition: transform 140ms ease-out, box-shadow 140ms ease-out;
    }
    .ld-nav__cta:hover { transform: translateY(-1px); box-shadow: 0 9px 22px rgba(244, 201, 93, 0.36); }
    .ld-nav__cta:active { transform: scale(0.97); }

    /* ============ hero ============ */
    .ld-hero { position: relative; }
    .ld-hero__bg { position: absolute; inset: 0; pointer-events: none; }
    .ld-hero__spot {
      position: absolute;
      top: -220px;
      width: 560px;
      height: 560px;
      border-radius: 50%;
      filter: blur(70px);
      opacity: 0.16;
    }
    .ld-hero__spot--l { left: -180px; background: #f4c95d; opacity: 0.08; }
    .ld-hero__spot--r { right: -160px; background: #2f6fb8; }
    .ld-hero__grid {
      position: absolute;
      inset: 0;
      background-image:
        linear-gradient(rgba(255, 255, 255, 0.5) 1px, transparent 1px),
        linear-gradient(90deg, rgba(255, 255, 255, 0.5) 1px, transparent 1px);
      background-size: 34px 34px;
      opacity: 0.035;
      mask-image: linear-gradient(180deg, black 0%, transparent 78%);
      -webkit-mask-image: linear-gradient(180deg, black 0%, transparent 78%);
    }
    .ld-hero__inner {
      position: relative;
      max-width: 1120px;
      margin: 0 auto;
      padding: clamp(46px, 7vw, 96px) 22px 0;
      display: grid;
      grid-template-columns: minmax(0, 1.08fr) minmax(0, 0.92fr);
      gap: clamp(28px, 5vw, 64px);
      align-items: center;
    }
    .ld-hero__title {
      font-size: clamp(2.9rem, 8.4vw, 5.6rem);
      font-weight: 800;
      line-height: 0.98;
      letter-spacing: -0.03em;
      text-transform: uppercase;
      margin: 0 0 22px;
    }
    .ld-hero__title-accent {
      color: #f4c95d;
      text-shadow: 0 0 44px rgba(244, 201, 93, 0.28);
    }
    .ld-hero__sub {
      font-size: clamp(1rem, 1.6vw, 1.14rem);
      line-height: 1.65;
      color: rgba(255, 255, 255, 0.78);
      max-width: 34rem;
      margin: 0 0 30px;
    }
    .ld-hero__trust {
      margin: 18px 0 0;
      font-size: 12.5px;
      font-weight: 600;
      letter-spacing: 0.04em;
      color: rgba(255, 255, 255, 0.45);
    }

    /* badges de descarga */
    .ld-badges { display: flex; flex-wrap: wrap; gap: 12px; }
    .ld-badge {
      display: inline-flex;
      align-items: center;
      gap: 12px;
      padding: 11px 20px 11px 16px;
      border-radius: 14px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.16);
      color: #fff;
      text-decoration: none;
      transition: transform 140ms ease-out, background 140ms ease-out, border-color 140ms ease-out;
    }
    .ld-badge:hover {
      transform: translateY(-2px);
      background: rgba(255, 255, 255, 0.09);
      border-color: rgba(255, 255, 255, 0.28);
    }
    .ld-badge:active { transform: scale(0.98); }
    .ld-badge[data-pending='true'] { opacity: 0.62; cursor: default; }
    .ld-badge[data-pending='true']:hover { transform: none; }
    .ld-badge__text { display: flex; flex-direction: column; line-height: 1.15; text-align: left; }
    .ld-badge__text small { font-size: 10.5px; opacity: 0.66; letter-spacing: 0.02em; }
    .ld-badge__text strong { font-size: 16.5px; font-weight: 800; letter-spacing: 0.01em; }
    .ld-badge--onGold {
      background: #0b1d3a;
      border-color: rgba(11, 29, 58, 0.4);
      color: #fff;
      box-shadow: 0 10px 26px rgba(4, 9, 26, 0.35);
    }
    .ld-badge--onGold:hover { background: #10264a; border-color: rgba(11, 29, 58, 0.6); }

    /* iPhone real */
    .ld-hero__device {
      position: relative;
      display: flex;
      justify-content: center;
      padding: 12px 0 4px;
    }
    .ld-phone {
      width: min(300px, 74vw);
      border-radius: 46px;
      padding: 10px;
      background: linear-gradient(160deg, #1b2230, #0c1018 70%);
      box-shadow:
        0 40px 90px rgba(0, 0, 0, 0.55),
        0 0 0 1px rgba(255, 255, 255, 0.09),
        0 0 90px rgba(244, 201, 93, 0.13);
      transform: rotate(-3.5deg);
    }
    .ld-phone img {
      display: block;
      width: 100%;
      height: auto;
      border-radius: 37px;
    }
    .ld-phone__chip {
      position: absolute;
      padding: 9px 15px;
      border-radius: 9999px;
      background: rgba(10, 20, 40, 0.82);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      border: 1px solid rgba(255, 255, 255, 0.14);
      font-size: 12.5px;
      font-weight: 700;
      white-space: nowrap;
      box-shadow: 0 12px 30px rgba(0, 0, 0, 0.4);
    }
    .ld-phone__chip { display: inline-flex; align-items: center; gap: 7px; }
    .ld-coin { display: inline-block; width: 15px; height: 15px; }
    .ld-phone__chip--top { top: 9%; right: max(0px, calc(50% - 215px)); }
    .ld-phone__chip--bottom { bottom: 13%; left: max(0px, calc(50% - 215px)); }

    /* ============ banda claim ============ */
    .ld-band {
      margin-top: clamp(56px, 8vw, 96px);
      padding: 14px 10px;
      text-align: center;
      font-weight: 800;
      font-size: clamp(0.95rem, 2.4vw, 1.35rem);
      letter-spacing: 0.34em;
      text-transform: uppercase;
      color: #0b1d3a;
      background: linear-gradient(95deg, #f7d97c, #f4c95d 55%, #e0ab2f);
      transform: rotate(-1.2deg) scale(1.02);
    }

    /* ============ qué es ============ */
    .ld-what {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      gap: clamp(26px, 4.5vw, 60px);
      align-items: start;
    }
    .ld-what__title {
      font-size: clamp(1.7rem, 3.9vw, 2.7rem);
      font-weight: 800;
      letter-spacing: -0.02em;
      line-height: 1.12;
      margin: 0;
    }
    .ld-what__body p {
      color: rgba(255, 255, 255, 0.78);
      line-height: 1.7;
      margin: 0 0 16px;
    }
    .ld-what__body strong { color: #fff; }
    .ld-what__stats {
      list-style: none;
      display: flex;
      gap: clamp(18px, 3.5vw, 42px);
      padding: 22px 0 0;
      margin: 8px 0 0;
      border-top: 1px solid rgba(255, 255, 255, 0.09);
    }
    .ld-what__stats li { display: flex; flex-direction: column; gap: 2px; }
    .ld-what__num {
      font-size: clamp(1.9rem, 3.6vw, 2.7rem);
      font-weight: 800;
      color: #f4c95d;
      letter-spacing: -0.02em;
      line-height: 1;
    }
    .ld-what__lbl { font-size: 12px; color: rgba(255, 255, 255, 0.55); font-weight: 600; }

    /* ============ bento features ============ */
    .ld-bento {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 14px;
    }
    .ld-card {
      grid-column: span 1;
      border-radius: 20px;
      padding: 22px 20px;
      background: linear-gradient(165deg, rgba(255, 255, 255, 0.055), rgba(255, 255, 255, 0.02));
      border: 1px solid rgba(255, 255, 255, 0.08);
      transition: transform 160ms ease-out, border-color 160ms ease-out, background 160ms ease-out;
    }
    .ld-card:hover {
      transform: translateY(-3px);
      border-color: rgba(244, 201, 93, 0.35);
      background: linear-gradient(165deg, rgba(255, 255, 255, 0.08), rgba(255, 255, 255, 0.03));
    }
    .ld-card--featured { grid-column: span 2; }
    .ld-card__icon {
      display: inline-grid;
      place-items: center;
      width: 44px;
      height: 44px;
      border-radius: 13px;
      font-size: 22px;
      background: rgba(244, 201, 93, 0.12);
      margin-bottom: 14px;
    }
    .ld-card__title {
      font-size: 17px;
      font-weight: 800;
      letter-spacing: -0.01em;
      margin: 0 0 7px;
    }
    .ld-card__body {
      font-size: 13.5px;
      line-height: 1.6;
      color: rgba(255, 255, 255, 0.68);
      margin: 0;
    }

    /* ============ pasos ============ */
    .ld-steps {
      list-style: none;
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: clamp(18px, 3vw, 34px);
      padding: 0;
      margin: 0;
      counter-reset: none;
    }
    .ld-step { position: relative; padding-top: 8px; }
    .ld-step__num {
      display: block;
      font-size: clamp(3.4rem, 7vw, 5rem);
      font-weight: 800;
      line-height: 1;
      letter-spacing: -0.03em;
      color: transparent;
      -webkit-text-stroke: 1.5px rgba(244, 201, 93, 0.55);
      margin-bottom: 10px;
    }
    .ld-step__title { font-size: 19px; font-weight: 800; margin: 0 0 8px; letter-spacing: -0.01em; }
    .ld-step__body { color: rgba(255, 255, 255, 0.7); line-height: 1.65; font-size: 14.5px; margin: 0; }

    /* ============ planes ============ */
    .ld-plans {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 16px;
      align-items: stretch;
    }
    .ld-plan {
      position: relative;
      border-radius: 22px;
      padding: 26px 24px;
      background: linear-gradient(170deg, rgba(255, 255, 255, 0.05), rgba(255, 255, 255, 0.02));
      border: 1px solid rgba(255, 255, 255, 0.09);
      display: flex;
      flex-direction: column;
    }
    .ld-plan--hot {
      background: linear-gradient(170deg, rgba(244, 201, 93, 0.13), rgba(244, 201, 93, 0.04));
      border: 1px solid rgba(244, 201, 93, 0.55);
      box-shadow: 0 24px 60px rgba(244, 201, 93, 0.1);
      transform: translateY(-8px);
    }
    .ld-plan__flag {
      position: absolute;
      top: -12px;
      left: 50%;
      transform: translateX(-50%);
      padding: 5px 14px;
      border-radius: 9999px;
      background: linear-gradient(135deg, #f7d97c, #e0ab2f);
      color: #0b1d3a;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      white-space: nowrap;
    }
    .ld-plan__name {
      font-size: 13px;
      font-weight: 800;
      letter-spacing: 0.22em;
      color: rgba(255, 255, 255, 0.65);
      margin: 0 0 8px;
    }
    .ld-plan--hot .ld-plan__name { color: #f4c95d; }
    .ld-plan__price {
      font-size: clamp(2.6rem, 4.6vw, 3.4rem);
      font-weight: 800;
      letter-spacing: -0.03em;
      line-height: 1;
      margin: 0 0 6px;
    }
    .ld-plan__tag { font-size: 13px; color: rgba(255, 255, 255, 0.6); margin: 0 0 18px; }
    .ld-plan__list {
      list-style: none;
      padding: 18px 0 0;
      margin: auto 0 0;
      border-top: 1px solid rgba(255, 255, 255, 0.09);
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .ld-plan__list li {
      position: relative;
      padding-left: 22px;
      font-size: 13.5px;
      line-height: 1.5;
      color: rgba(255, 255, 255, 0.78);
    }
    .ld-plan__list li::before {
      content: '✓';
      position: absolute;
      left: 0;
      color: #f4c95d;
      font-weight: 800;
    }
    .ld-plans__note {
      margin: 22px 0 0;
      text-align: center;
      font-size: 13px;
      color: rgba(255, 255, 255, 0.5);
    }

    /* ============ FAQ ============ */
    .ld-faq { max-width: 780px; }
    .ld-faq__item {
      border-bottom: 1px solid rgba(255, 255, 255, 0.09);
    }
    .ld-faq__item summary {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 18px;
      list-style: none;
      cursor: pointer;
      padding: 19px 2px;
      font-weight: 700;
      font-size: 15.5px;
      letter-spacing: -0.01em;
    }
    .ld-faq__item summary::-webkit-details-marker { display: none; }
    .ld-faq__plus {
      flex-shrink: 0;
      display: inline-grid;
      place-items: center;
      width: 26px;
      height: 26px;
      border-radius: 9999px;
      border: 1px solid rgba(244, 201, 93, 0.5);
      color: #f4c95d;
      font-weight: 700;
      transition: transform 180ms ease-out;
    }
    .ld-faq__item[open] .ld-faq__plus { transform: rotate(45deg); }
    .ld-faq__item p {
      margin: 0;
      padding: 0 34px 20px 2px;
      color: rgba(255, 255, 255, 0.72);
      line-height: 1.7;
      font-size: 14.5px;
    }
    .ld-faq__item p strong { color: #fff; }

    /* ============ CTA final ============ */
    .ld-cta {
      margin-top: clamp(70px, 10vw, 120px);
      padding: clamp(56px, 8vw, 92px) 22px;
      text-align: center;
      background:
        radial-gradient(720px 300px at 50% -80px, rgba(255, 255, 255, 0.22), transparent 65%),
        linear-gradient(140deg, #f7d97c, #f4c95d 48%, #dfa92c);
      color: #0b1d3a;
    }
    .ld-cta__title {
      font-size: clamp(2.3rem, 6.4vw, 4.2rem);
      font-weight: 800;
      letter-spacing: -0.03em;
      line-height: 1;
      margin: 0 0 14px;
      text-transform: uppercase;
    }
    .ld-cta__sub {
      max-width: 34rem;
      margin: 0 auto 30px;
      font-size: 15.5px;
      line-height: 1.6;
      font-weight: 600;
      color: rgba(11, 29, 58, 0.82);
    }
    .ld-badges--dark { justify-content: center; }
    .ld-cta__login { margin: 26px 0 0; font-size: 13.5px; font-weight: 600; color: rgba(11, 29, 58, 0.72); }
    .ld-cta__login a { color: #0b1d3a; font-weight: 800; text-decoration: underline; }

    /* ============ enlaces SEO ============ */
    .ld-links {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
    }
    .ld-link {
      display: flex;
      align-items: center;
      gap: 13px;
      padding: 15px 16px;
      border-radius: 16px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.07);
      text-decoration: none;
      color: #fff;
      transition: border-color 150ms ease-out, background 150ms ease-out, transform 150ms ease-out;
    }
    .ld-link:hover {
      border-color: rgba(244, 201, 93, 0.4);
      background: rgba(255, 255, 255, 0.06);
      transform: translateY(-2px);
    }
    .ld-link__icon { font-size: 21px; }
    .ld-link__text { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
    .ld-link__text strong { font-size: 13.5px; font-weight: 700; letter-spacing: -0.01em; }
    .ld-link__text small { font-size: 11.5px; color: rgba(255, 255, 255, 0.52); }

    /* ============ footer ============ */
    .ld-footer {
      margin-top: clamp(56px, 8vw, 90px);
      padding: 40px 22px calc(46px + env(safe-area-inset-bottom));
      border-top: 1px solid rgba(255, 255, 255, 0.07);
      text-align: center;
    }
    .ld-footer__brand {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      font-weight: 800;
      letter-spacing: 0.12em;
      margin-bottom: 10px;
    }
    .ld-footer__claim { color: rgba(255, 255, 255, 0.55); font-size: 13.5px; margin: 0 0 22px; }
    .ld-footer__nav {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 8px 22px;
      margin-bottom: 22px;
    }
    .ld-footer__nav a {
      color: rgba(255, 255, 255, 0.66);
      text-decoration: none;
      font-size: 13px;
      font-weight: 600;
    }
    .ld-footer__nav a:hover { color: #f4c95d; }
    .ld-footer__meta { color: rgba(255, 255, 255, 0.3); font-size: 11.5px; margin: 0; }

    /* ============ responsive ============ */
    @media (max-width: 900px) {
      .ld-hero__inner { grid-template-columns: 1fr; text-align: center; }
      .ld-hero__sub { margin-left: auto; margin-right: auto; }
      .ld-badges { justify-content: center; }
      .ld-hero__device { order: 2; padding-top: 30px; }
      .ld-phone { transform: rotate(0deg); }
      .ld-what { grid-template-columns: 1fr; }
      .ld-bento { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .ld-card--featured { grid-column: span 2; }
      .ld-steps { grid-template-columns: 1fr; }
      .ld-plans { grid-template-columns: 1fr; }
      .ld-plan--hot { transform: none; }
      .ld-links { grid-template-columns: 1fr; }
    }
    @media (max-width: 480px) {
      .ld-bento { grid-template-columns: 1fr; }
      .ld-card--featured { grid-column: span 1; }
      .ld-nav__login { display: none; }
      .ld-phone__chip--top { right: 2px; }
      .ld-phone__chip--bottom { left: 2px; }
    }
  `],
})
export class LandingPage extends BasePage implements OnInit {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);

  /** Semver from package.json — shown in the footer as "Sabios · vX.Y.Z". */
  public readonly version = VERSION;

  /** Feature cards — the app's selling points, keyword-rich. The first two are
   *  "featured" (double width in the bento): the differentiators. */
  public readonly features: FeatureCard[] = [
    {
      icon: '⏱️',
      title: 'Prórroga y penaltis',
      body: 'En las eliminatorias de la Champions también predices cómo se decide el cruce: prórroga o penaltis. En LaLiga, nunca.',
      featured: true,
    },
    {
      icon: 'sabicoin',
      title: 'SabiCoins y potenciadores',
      body: 'Gana monedas y gástalas en sabotaje, escudo o espía para picarte con tu peña.',
      featured: true,
    },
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
      icon: '🃏',
      title: 'Joker x2',
      body: 'Duplica los puntos de tu predicción estrella. Uno por jornada en PRO y dos en PLATINUM.',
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
        'Marcador exacto de cada partido',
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
        '1 joker x2 por jornada',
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
        '2 jokers x2 por jornada',
        'MVP, goleador, asistente y tarjetas de cada partido',
        'Prórroga y penaltis en eliminatorias',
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
      q: '¿Puedo hacer predicciones de la Champions además de LaLiga?',
      a:
        'Sí. Cada liga de amigos se crea para una competición: LaLiga o <strong>Champions</strong>. En las ' +
        'eliminatorias europeas también predices si el cruce se decide en la prórroga o en los penaltis — algo ' +
        'que en LaLiga no existe. Puedes tener las dos porras a la vez con la misma peña.',
    },
    {
      q: '¿Cuánto cuesta? ¿Es una suscripción?',
      a:
        'Empezar es gratis: una liga FREE admite hasta 5 miembros. Si tu peña es mayor, la liga PRO (10 €) sube ' +
        'el aforo a 10 miembros y quita los anuncios, y la PLATINUM (15 €) lo deja ilimitado con todos los ' +
        'extras. Es un <strong>pago único por liga y temporada</strong>, no por persona, y <strong>no es una suscripción</strong>: al terminar la temporada la liga se queda en modo consulta con todo tu histórico.',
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
        'La tienes en Google Play para Android y muy pronto en el App Store para iPhone. Descárgala gratis, ' +
        'crea tu liga y comparte el código con tu peña: en cinco minutos estáis compitiendo.',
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
        'Descarga Sabios, la app de la porra de fútbol entre amigos: predice LaLiga 2026/27 y la Champions ' +
        'con tu peña. Puntos automáticos, ranking en vivo y sin dinero real. Gratis en Google Play y App Store.',
    });
    this.meta.updateTag({
      name: 'keywords',
      content:
        'porra de fútbol, porra entre amigos, app porra LaLiga, porra LaLiga 2026 2027, ' +
        'predicciones Champions, quiniela entre amigos, app porra fútbol',
    });
  }
}
