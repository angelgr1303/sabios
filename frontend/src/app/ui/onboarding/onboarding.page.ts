import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  inject,
  signal,
  ViewChild,
  ViewEncapsulation,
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

type SlideKey = 'welcome' | 'league' | 'predict' | 'coins';

interface Slide {
  readonly key: SlideKey;
  readonly title: string;
  readonly subtitle: string;
}

/**
 * First-class full-screen intro carousel for first-time native users.
 *
 * Four bespoke scenes (welcome / create league / predict / SabiCoins) over an
 * animated navy brand backdrop with drifting light orbs, a segmented progress
 * bar, staggered entrance motion and haptics. "Saltar" / the final "Empezar"
 * land the user on `/app-login`; "Ya tengo cuenta" links there directly. All
 * motion is token-driven and fully disabled under `prefers-reduced-motion`.
 *
 * Styles are encapsulation-free but namespaced under `.sb-onb`, so the dynamic
 * Swiper classes (`.swiper-slide-active`) and scene keyframes resolve reliably.
 */
@Component({
  selector: 'app-onboarding-page',
  standalone: true,
  imports: [CommonModule, IonicModule, SabiosLogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <ion-content class="ion-no-padding" [scrollY]="false">
      <div class="sb-onb" [class.sb-onb--rest]="resting" (pointerdown)="wakeMotion()">
        <!-- Animated ambient backdrop -->
        <div class="sb-bg" aria-hidden="true">
          <div class="sb-orb sb-orb-gold"></div>
          <div class="sb-orb sb-orb-blue"></div>
          <div class="sb-orb sb-orb-violet"></div>
          <div class="sb-grid"></div>
        </div>

        <!-- Skip -->
        <button type="button" (click)="skip()" class="sb-press sb-skip">Saltar</button>

        <div class="sb-shell">
          <!-- Segmented progress -->
          <div class="sb-progress" aria-hidden="true">
            @for (s of slides; track s.key; let i = $index) {
              <span class="sb-seg" [class.is-on]="i <= index()" [class.is-cur]="i === index()"></span>
            }
          </div>

          <swiper-container
            #swiper
            class="sb-swiper"
            pagination="false"
            parallax="true"
            speed="520"
            (swiperslidechange)="onSlideChange($event)">
            @for (slide of slides; track slide.key) {
              <swiper-slide>
                <div class="sb-scene">
                  <div class="sb-art" data-swiper-parallax="-92" data-swiper-parallax-opacity="0.4">
                    @switch (slide.key) {
                      @case ('welcome') {
                        <div class="sb-welcome">
                          <div class="sb-halo"></div>
                          <div class="sb-ring"></div>
                          <app-sabios-logo class="sb-stg" [size]="132" [priority]="true"></app-sabios-logo>
                          <span class="sb-spark sb-spark-1">✦</span>
                          <span class="sb-spark sb-spark-2">✦</span>
                          <span class="sb-spark sb-spark-3">✦</span>
                        </div>
                      }
                      @case ('league') {
                        <div class="sb-card sb-stg">
                          <div class="sb-card-head">
                            <div class="sb-crest">⚽</div>
                            <div class="sb-card-meta">
                              <span class="sb-card-name">La Peña del Barrio</span>
                              <span class="sb-card-sub">Liga privada · 6 miembros</span>
                            </div>
                          </div>
                          <div class="sb-avatars">
                            <span style="background:#f4c95d;color:#0b1d3a">A</span>
                            <span style="background:#3b82f6">M</span>
                            <span style="background:#10b981">J</span>
                            <span style="background:#ef4444">L</span>
                            <span class="sb-av-more">+2</span>
                          </div>
                          <div class="sb-code">Código <strong>7X4K2</strong></div>
                        </div>
                      }
                      @case ('predict') {
                        <div class="sb-card sb-stg">
                          <div class="sb-match-comp">Jornada 12 · Hoy 21:00</div>
                          <div class="sb-match">
                            <div class="sb-tm">
                              <span class="sb-badge sb-badge-img">
                                <img src="https://crests.football-data.org/86.png" alt="Real Madrid" /></span>
                            </div>
                            <div class="sb-score">
                              <input class="sb-num" value="1" readonly />
                              <span class="sb-dash">–</span>
                              <input class="sb-num" value="3" readonly />
                            </div>
                            <div class="sb-tm">
                              <span class="sb-badge sb-badge-img">
                                <img src="https://crests.football-data.org/81.png" alt="Barcelona" /></span>
                            </div>
                          </div>
                          <div class="sb-names">
                            <div class="sb-tm"><span class="sb-tm-name">Real Madrid</span></div>
                            <div class="sb-tm"><span class="sb-tm-name">Barcelona</span></div>
                          </div>
                          <div class="sb-pts">+3 pts</div>
                        </div>
                      }
                      @case ('coins') {
                        <div class="sb-coins">
                          <div class="sb-coin-glow"></div>
                          <img class="sb-coin" src="assets/icons/sabicoin.svg" alt=""
                               width="124" height="124" style="width:124px;height:124px;" />
                          <span class="sb-fly sb-fly-1">
                            <img src="assets/icons/sabicoin.svg" alt="" width="22" height="22" /></span>
                          <span class="sb-fly sb-fly-2">
                            <img src="assets/icons/sabicoin.svg" alt="" width="16" height="16" /></span>
                          <span class="sb-fly sb-fly-3">
                            <img src="assets/icons/sabicoin.svg" alt="" width="28" height="28" /></span>
                          <div class="sb-board sb-stg">
                            <div class="sb-row"><span>1</span><b>Miguel</b><i>+320</i></div>
                            <div class="sb-row is-you"><span>2</span><b>Tú</b><i>+250</i></div>
                            <div class="sb-row"><span>3</span><b>Carlos</b><i>+180</i></div>
                          </div>
                        </div>
                      }
                    }
                  </div>

                  <div class="sb-copy" data-swiper-parallax="-34" data-swiper-parallax-opacity="0.5">
                    <h1 class="sb-title sb-stg">{{ slide.title }}</h1>
                    <p class="sb-sub sb-stg">{{ slide.subtitle }}</p>
                  </div>
                </div>
              </swiper-slide>
            }
          </swiper-container>

          <!-- CTA -->
          <div class="sb-cta">
            <div class="sb-hint" [class.is-hidden]="index() !== 0">
              Desliza para explorar <span class="sb-chev">›</span>
            </div>
            <button type="button" (click)="next()" class="sb-press sb-btn">
              <span class="sb-btn-label">{{ isLast() ? 'Empezar' : 'Continuar' }}</span>
              <span class="sb-shine" aria-hidden="true"></span>
            </button>
            <button type="button" (click)="goLogin()" class="sb-press sb-login">
              ¿Ya tienes cuenta? <strong>Inicia sesión</strong>
            </button>
          </div>
        </div>
      </div>
    </ion-content>
  `,
  styles: [`
    app-onboarding-page { display: block; height: 100%; }
    app-onboarding-page ion-content { --background: #04102a; }

    .sb-onb {
      position: relative; width: 100%; height: 100%; overflow: hidden;
      color: #fff;
      background:
        radial-gradient(120% 80% at 50% -10%, #1a3258 0%, #0b1d3a 45%, #04102a 100%);
    }

    /* ---- Ambient backdrop ---- */
    .sb-bg { position: absolute; inset: 0; pointer-events: none; overflow: hidden; }
    .sb-orb { position: absolute; border-radius: 9999px; filter: blur(28px); opacity: .55; will-change: transform; }
    .sb-orb-gold   { width: 320px; height: 320px; top: -90px; right: -70px; background: #f4c95d; opacity: .35;
                     animation: sb-float-a 14s ease-in-out infinite; }
    .sb-orb-blue   { width: 340px; height: 340px; bottom: -120px; left: -90px; background: #2563eb; opacity: .4;
                     animation: sb-float-b 18s ease-in-out infinite; }
    .sb-orb-violet { width: 220px; height: 220px; top: 38%; left: -60px; background: #7c3aed; opacity: .28;
                     animation: sb-float-a 22s ease-in-out infinite reverse; }
    .sb-grid {
      position: absolute; inset: 0; opacity: .06;
      background-image: linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px);
      background-size: 44px 44px; mask-image: radial-gradient(70% 60% at 50% 40%, #000 0%, transparent 75%);
    }

    /* ---- Layout ---- */
    .sb-shell {
      position: relative; z-index: 10; display: flex; flex-direction: column; height: 100%;
      padding-top: calc(env(safe-area-inset-top) + 3.4rem);
      padding-bottom: calc(env(safe-area-inset-bottom) + 1.1rem);
    }
    .sb-skip {
      position: absolute; z-index: 20; right: 12px; top: calc(env(safe-area-inset-top) + 8px);
      padding: 8px 14px; border-radius: 9999px; font-size: 14px; font-weight: 600;
      color: rgba(255,255,255,.72); background: rgba(255,255,255,.08);
      backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
    }

    .sb-progress { display: flex; gap: 6px; padding: 0 24px 6px; }
    .sb-seg { flex: 1; height: 4px; border-radius: 9999px; background: rgba(255,255,255,.16); overflow: hidden;
              transition: background var(--sb-dur-base,220ms) var(--sb-ease-out,ease); }
    .sb-seg.is-on  { background: linear-gradient(135deg, #f7d57a, #d6a52e); }
    .sb-seg.is-cur { box-shadow: 0 0 14px rgba(244,201,93,.7); }

    .sb-swiper { flex: 1; width: 100%; min-height: 0; }
    swiper-slide { height: 100%; }
    .sb-scene { display: flex; flex-direction: column; align-items: center; justify-content: center;
                height: 100%; padding: 8px 28px 0; text-align: center; gap: 26px; }
    .sb-art { display: flex; align-items: center; justify-content: center; min-height: 232px; position: relative; }
    .sb-copy { display: flex; flex-direction: column; align-items: center; gap: 10px; max-width: 22rem; }
    .sb-title { font-weight: 800; font-size: 1.72rem; line-height: 1.12; letter-spacing: -.01em; }
    .sb-sub { font-size: 1rem; line-height: 1.55; color: rgba(255,255,255,.72); }

    /* ---- Scene: welcome ---- */
    .sb-welcome { position: relative; display: flex; align-items: center; justify-content: center; width: 220px; height: 220px; }
    .sb-halo { position: absolute; width: 190px; height: 190px; border-radius: 9999px;
               background: radial-gradient(closest-side, rgba(244,201,93,.45), transparent 70%); filter: blur(10px);
               animation: sb-pulse-soft 3.2s ease-in-out infinite; }
    .sb-ring { position: absolute; width: 210px; height: 210px; border-radius: 9999px;
               border: 1.5px dashed rgba(244,201,93,.4); animation: sb-spin 22s linear infinite; }
    .sb-spark { position: absolute; color: #f4c95d; font-size: 14px; opacity: .9;
                animation: sb-twinkle 2.4s ease-in-out infinite; }
    .sb-spark-1 { top: 6%; left: 24%; animation-delay: .1s; }
    .sb-spark-2 { bottom: 12%; right: 18%; font-size: 18px; animation-delay: .7s; }
    .sb-spark-3 { top: 30%; right: 6%; font-size: 11px; animation-delay: 1.3s; }

    /* ---- Shared glass card ---- */
    .sb-card {
      width: 300px; max-width: 84vw; border-radius: 22px; padding: 18px;
      background: rgba(255,255,255,.08); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px);
      border: 1px solid rgba(255,255,255,.16); box-shadow: 0 24px 60px rgba(0,0,0,.45);
      text-align: left; position: relative;
    }
    .sb-card-head { display: flex; align-items: center; gap: 12px; }
    .sb-crest { width: 46px; height: 46px; border-radius: 14px; display: grid; place-items: center; font-size: 24px;
                background: linear-gradient(135deg,#f7d57a,#d6a52e); }
    .sb-card-meta { display: flex; flex-direction: column; }
    .sb-card-name { font-weight: 800; font-size: 1rem; }
    .sb-card-sub { font-size: .72rem; color: rgba(255,255,255,.6); }
    .sb-avatars { display: flex; margin-top: 14px; }
    .sb-avatars > span { width: 32px; height: 32px; border-radius: 9999px; margin-left: -8px;
      display: grid; place-items: center; font-size: .72rem; font-weight: 800; color: #fff;
      border: 2px solid #0b1d3a; }
    .sb-avatars > span:first-child { margin-left: 0; }
    .sb-av-more { background: rgba(255,255,255,.18); }
    .sb-code { margin-top: 14px; display: inline-block; padding: 7px 12px; border-radius: 10px;
      font-size: .8rem; letter-spacing: .12em; color: rgba(255,255,255,.85);
      background: rgba(11,29,58,.5); border: 1px dashed rgba(244,201,93,.45); }
    .sb-code strong { color: #f4c95d; }

    /* ---- Scene: predict ---- */
    .sb-match-comp { font-size: .7rem; color: rgba(255,255,255,.55); margin-bottom: 12px; letter-spacing: .04em; }
    .sb-match { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .sb-names { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 8px; }
    .sb-tm { width: 80px; display: flex; align-items: center; justify-content: center; }
    .sb-badge { width: 42px; height: 42px; border-radius: 12px; display: grid; place-items: center;
      font-size: .72rem; font-weight: 800; color: #fff; }
    .sb-badge-img { background: #fff; padding: 5px; box-shadow: 0 4px 12px rgba(0,0,0,.3); }
    .sb-badge-img img { width: 100%; height: 100%; object-fit: contain; display: block; }
    .sb-tm-name { font-size: .72rem; color: rgba(255,255,255,.78); text-align: center; }
    .sb-score { display: flex; align-items: center; gap: 6px; }
    .sb-num { width: 40px; height: 46px; border-radius: 12px; text-align: center; font-weight: 800; font-size: 1.3rem;
      color: #0b1d3a; background: #fff; border: none; }
    .sb-dash { color: rgba(255,255,255,.5); font-weight: 700; }
    .sb-pts { position: absolute; top: -12px; right: -8px; padding: 5px 11px; border-radius: 9999px;
      font-size: .78rem; font-weight: 800; color: #0b1d3a; background: linear-gradient(135deg,#f7d57a,#d6a52e);
      box-shadow: 0 6px 18px rgba(214,165,46,.5); animation: sb-pop 600ms var(--sb-ease-spring,cubic-bezier(.34,1.56,.64,1)) both .5s; }

    /* ---- Scene: coins ---- */
    .sb-coins { position: relative; display: flex; flex-direction: column; align-items: center; gap: 18px; }
    .sb-coin-glow { position: absolute; top: -6px; width: 150px; height: 150px; border-radius: 9999px;
      background: radial-gradient(closest-side, rgba(244,201,93,.5), transparent 70%); filter: blur(8px);
      animation: sb-pulse-soft 2.6s ease-in-out infinite; }
    .sb-coin { position: relative; filter: drop-shadow(0 10px 26px rgba(0,0,0,.5)); animation: sb-bob 3s ease-in-out infinite; }
    .sb-fly { position: absolute; opacity: 0; }
    .sb-fly-1 { left: 8%;  top: 30%; animation: sb-coinfly 2.8s ease-in infinite .2s; }
    .sb-fly-2 { right: 12%; top: 46%; animation: sb-coinfly 3.4s ease-in infinite 1.1s; }
    .sb-fly-3 { right: 4%; top: 18%; animation: sb-coinfly 3s ease-in infinite 1.8s; }
    .sb-board { width: 256px; max-width: 78vw; border-radius: 16px; padding: 8px;
      background: rgba(255,255,255,.07); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
      border: 1px solid rgba(255,255,255,.14); }
    .sb-row { display: grid; grid-template-columns: 20px 1fr auto; align-items: center; gap: 10px;
      padding: 8px 10px; border-radius: 10px; font-size: .84rem; }
    .sb-row span { color: rgba(255,255,255,.5); font-weight: 700; }
    .sb-row b { text-align: left; font-weight: 700; }
    .sb-row i { font-style: normal; font-weight: 800; color: rgba(255,255,255,.85); }
    .sb-row.is-you { background: linear-gradient(135deg, rgba(244,201,93,.22), rgba(214,165,46,.12));
      box-shadow: inset 0 0 0 1px rgba(244,201,93,.45); }
    .sb-row.is-you b, .sb-row.is-you i { color: #f4c95d; }

    /* ---- CTA ---- */
    .sb-cta { padding: 0 24px 0; display: flex; flex-direction: column; gap: 10px; }
    .sb-hint { text-align: center; font-size: .8rem; color: rgba(255,255,255,.55); height: 1.1rem;
      transition: opacity var(--sb-dur-base,220ms) ease; animation: sb-nudge 1.9s ease-in-out infinite; }
    .sb-hint.is-hidden { opacity: 0; }
    .sb-chev { color: #f4c95d; font-weight: 800; }
    .sb-btn { position: relative; overflow: hidden; width: 100%; padding: 15px; border-radius: 16px;
      font-weight: 800; letter-spacing: .01em; color: #0b1d3a; background: linear-gradient(135deg,#f7d57a,#d6a52e);
      box-shadow: 0 12px 30px rgba(214,165,46,.45), inset 0 1px 0 rgba(255,255,255,.5); }
    .sb-btn-label { position: relative; z-index: 1; }
    .sb-shine { position: absolute; inset: 0; pointer-events: none;
      background: linear-gradient(110deg, transparent 35%, rgba(255,255,255,.6) 50%, transparent 65%);
      transform: translateX(-130%); animation: sb-shine 3.4s ease-in-out infinite 1s; }
    .sb-login { font-size: .9rem; color: rgba(255,255,255,.65); padding: 4px; }
    .sb-login strong { color: #f4c95d; }
    .sb-press { transition: transform var(--sb-dur-fast,140ms) var(--sb-ease-out,ease); }
    .sb-press:active { transform: scale(.96); }

    /* ---- Staggered entrance: re-fires on each active slide ---- */
    .sb-onb .sb-stg { opacity: 0; transform: translateY(16px); }
    swiper-slide.swiper-slide-active .sb-stg {
      animation: sb-rise var(--sb-dur-slow,320ms) var(--sb-ease-out,cubic-bezier(.22,1,.36,1)) both;
    }
    swiper-slide.swiper-slide-active .sb-art .sb-stg { animation-delay: 60ms; }
    swiper-slide.swiper-slide-active .sb-title { animation-delay: 150ms; }
    swiper-slide.swiper-slide-active .sb-sub   { animation-delay: 230ms; }

    @keyframes sb-rise { to { opacity: 1; transform: none; } }
    @keyframes sb-float-a { 0%,100% { transform: translate(0,0) scale(1); } 50% { transform: translate(24px,30px) scale(1.08); } }
    @keyframes sb-float-b { 0%,100% { transform: translate(0,0) scale(1); } 50% { transform: translate(-30px,-24px) scale(1.1); } }
    @keyframes sb-pulse-soft { 0%,100% { opacity: .45; transform: scale(1); } 50% { opacity: .75; transform: scale(1.06); } }
    @keyframes sb-spin { to { transform: rotate(360deg); } }
    @keyframes sb-twinkle { 0%,100% { opacity: .25; transform: scale(.8); } 50% { opacity: 1; transform: scale(1.15); } }
    @keyframes sb-bob { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
    @keyframes sb-pop { 0% { opacity: 0; transform: scale(.6); } 60% { opacity: 1; transform: scale(1.12); } 100% { transform: scale(1); } }
    @keyframes sb-coinfly { 0% { opacity: 0; transform: translateY(8px) scale(.8); } 30% { opacity: 1; } 100% { opacity: 0; transform: translateY(-46px) scale(1); } }
    @keyframes sb-shine { 0% { transform: translateX(-130%); } 40% { transform: translateX(130%); } 100% { transform: translateX(130%); } }
    @keyframes sb-nudge { 0%,100% { transform: translateX(0); opacity: .5; } 50% { transform: translateX(5px); opacity: .85; } }

    @media (prefers-reduced-motion: reduce) {
      .sb-onb * { animation: none !important; }
      .sb-onb .sb-stg { opacity: 1 !important; transform: none !important; }
    }
    /* Reposo térmico: tras unos segundos sin interacción el runtime añade
       .sb-onb--rest y TODO el movimiento decorativo se congela (la pantalla
       puede quedarse abierta minutos; sin esto los loops calientan el
       dispositivo — la política de tailwind.config.js aplica también aquí). */
    .sb-onb--rest * {
      animation-play-state: paused !important;
    }
  `],
})
export class OnboardingPage extends BasePage implements AfterViewInit {
  private readonly haptics = inject(HapticsService);

  @ViewChild('swiper') private swiperEl?: ElementRef<HTMLElement & { swiper: any }>;

  protected readonly slides: readonly Slide[] = [
    {
      key: 'welcome',
      title: 'Bienvenido a Sabios',
      subtitle: 'La porra de fútbol entre amigos. Predice, compite y demuestra quién manda.',
    },
    {
      key: 'league',
      title: 'Crea tu peña en segundos',
      subtitle: 'Monta tu liga privada e invita a quien quieras con un simple código.',
    },
    {
      key: 'predict',
      title: 'Predice y suma puntos',
      subtitle: 'Acierta los marcadores de cada jornada y escala posiciones semana a semana.',
    },
    {
      key: 'coins',
      title: 'Gana SabiCoins',
      subtitle: 'Convierte tus aciertos en SabiCoins y sube en la clasificación.',
    },
  ];

  protected readonly index = signal(0);

  /** Reposo térmico: true → todas las animaciones decorativas en pausa. */
  protected resting = false;
  private restTimer: ReturnType<typeof setTimeout> | null = null;
  /** Sin interacción durante este tiempo, el movimiento decorativo se pausa. */
  private static readonly REST_AFTER_MS = 20_000;

  public ngAfterViewInit(): void {
    // The Swiper web component self-initializes; nothing to do eagerly.
    this.armRestTimer();
  }

  public override ngOnDestroy(): void {
    super.ngOnDestroy();
    if (this.restTimer) clearTimeout(this.restTimer);
  }

  /** Reactiva el movimiento y re-arma el temporizador de reposo. */
  protected wakeMotion(): void {
    this.armRestTimer();
  }

  private armRestTimer(): void {
    if (this.restTimer) clearTimeout(this.restTimer);
    if (this.resting) {
      this.resting = false;
      this.cdr.markForCheck();
    }
    this.restTimer = setTimeout(() => {
      this.resting = true;
      this.cdr.markForCheck();
    }, OnboardingPage.REST_AFTER_MS);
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
    this.armRestTimer();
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

  protected goLogin(): void {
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
