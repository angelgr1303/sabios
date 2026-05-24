import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { Meta, Title } from '@angular/platform-browser';

import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';

interface Phase {
  name: string;
  dates: string;
  detail: string;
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
  imports: [CommonModule, RouterLink, IonicModule, SabiosHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-sabios-header title="Calendario Mundial 2026" backHref="/landing" [transparent]="true"></app-sabios-header>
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
            Calendario del Mundial 2026 &mdash; Fechas, Horarios y Partidos
          </h1>

          <!-- Intro -->
          <div class="max-w-xl mx-auto space-y-4 text-sm text-white/80 leading-relaxed mb-8">
            <p>
              El Mundial 2026 se disputara del <strong class="text-white">11 de junio al 19 de julio</strong>
              en <strong class="text-white">16 sedes</strong> repartidas entre Estados Unidos, Mexico y Canada.
              Con 48 selecciones y un total de <strong class="text-white">104 partidos</strong>, sera la edicion
              mas grande de la historia de la Copa del Mundo.
            </p>
            <p>
              A continuacion encontraras el calendario oficial por fases, desde la jornada inaugural
              en el Estadio Azteca hasta la gran final en el MetLife Stadium de Nueva York/Nueva Jersey.
              Consulta tambien los
              <a routerLink="/mundial/grupos" class="text-sabios-accent underline font-semibold">grupos del Mundial 2026</a>
              con todas las selecciones clasificadas.
            </p>
          </div>

          <!-- Phases timeline -->
          <div class="max-w-xl mx-auto mb-10">
            <h2 class="font-display text-lg font-extrabold tracking-tight mb-4">
              Fases del torneo
            </h2>
            <div class="space-y-3">
              <div *ngFor="let phase of phases"
                   class="flex gap-4 rounded-2xl bg-white/[0.06] backdrop-blur-md ring-1 ring-white/10 p-4">
                <div class="shrink-0 w-2 rounded-full bg-sabios-gold"></div>
                <div class="flex-1">
                  <h3 class="font-display text-base font-extrabold tracking-tight">{{ phase.name }}</h3>
                  <p class="text-sm text-sabios-accent font-semibold mt-0.5">{{ phase.dates }}</p>
                  <p class="text-xs text-white/65 mt-1">{{ phase.detail }}</p>
                </div>
              </div>
            </div>
          </div>

          <!-- Venues / Sedes -->
          <div class="max-w-xl mx-auto mb-10">
            <h2 class="font-display text-lg font-extrabold tracking-tight mb-4">
              Las 16 sedes del Mundial 2026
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
              <h3 class="font-display text-base font-extrabold tracking-tight mb-3">Fechas clave</h3>
              <ul class="space-y-2 text-sm text-white/80">
                <li class="flex justify-between">
                  <span>Partido inaugural</span>
                  <span class="text-sabios-accent font-semibold">11 jun 2026</span>
                </li>
                <li class="flex justify-between">
                  <span>Fin de fase de grupos</span>
                  <span class="text-sabios-accent font-semibold">27 jun 2026</span>
                </li>
                <li class="flex justify-between">
                  <span>Inicio de eliminatorias</span>
                  <span class="text-sabios-accent font-semibold">29 jun 2026</span>
                </li>
                <li class="flex justify-between">
                  <span>Semifinales</span>
                  <span class="text-sabios-accent font-semibold">8-9 jul 2026</span>
                </li>
                <li class="flex justify-between">
                  <span>Tercer puesto</span>
                  <span class="text-sabios-accent font-semibold">18 jul 2026</span>
                </li>
                <li class="flex justify-between border-t border-white/10 pt-2">
                  <span class="font-bold text-white">Final</span>
                  <span class="text-sabios-accent font-bold">19 jul 2026</span>
                </li>
              </ul>
            </div>
          </div>

          <!-- Internal links -->
          <div class="max-w-xl mx-auto mb-8">
            <div class="rounded-2xl bg-white/[0.06] ring-1 ring-white/10 p-4">
              <h3 class="font-display text-sm font-extrabold mb-2">Mas sobre el Mundial 2026</h3>
              <ul class="space-y-2 text-sm">
                <li>
                  <a routerLink="/mundial/grupos" class="text-sabios-accent underline">
                    Grupos del Mundial 2026 &mdash; Equipos y clasificaciones
                  </a>
                </li>
                <li>
                  <a routerLink="/landing" class="text-sabios-accent underline">
                    Volver a la pagina principal de Sabios
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <!-- CTA -->
          <div class="max-w-md mx-auto text-center">
            <div class="rounded-3xl bg-white/[0.08] backdrop-blur-md ring-1 ring-white/15 p-6">
              <h2 class="font-display text-xl font-extrabold tracking-tight mb-2">
                Predice todos los partidos con tu pena
              </h2>
              <p class="text-sm text-white/70 mb-4">
                Crea tu porra gratis en Sabios, invita a tus amigos y compite prediciendo los
                104 partidos del Mundial 2026. Ranking en vivo, 16 tipos de predicciones.
              </p>
              <a routerLink="/auth/register"
                 class="inline-block w-full py-4 rounded-2xl bg-sabios-gold text-sabios-primary
                        font-bold text-base tracking-wide shadow-sabios-glow text-center
                        hover:brightness-105 active:scale-[0.98] transition-all">
                Crear cuenta gratis
              </a>
              <p class="text-[11px] text-white/40 mt-3">
                Sin apuestas con dinero real &middot; Pago unico solo para liga PRO
              </p>
            </div>
          </div>

          <!-- Footer -->
          <div class="mt-8 text-center text-[10px] text-white/30 select-none space-y-1">
            <p class="uppercase tracking-[0.22em]">Sabios &middot; Porra del Mundial 2026</p>
            <a routerLink="/privacy" class="text-white/40 hover:text-white/60 underline cursor-pointer">
              Politica de privacidad
            </a>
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
export class CalendarioMundialPage implements OnInit {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);

  public readonly phases: Phase[] = [
    {
      name: 'Fase de grupos',
      dates: '11 junio – 27 junio 2026',
      detail: '48 partidos en 12 grupos de 4 equipos. Los dos primeros y los 8 mejores terceros avanzan a la ronda de 32.',
    },
    {
      name: 'Ronda de 32 (Dieciseisavos)',
      dates: '28 junio – 30 junio 2026',
      detail: '16 partidos. Los 32 clasificados se enfrentan en eliminatorias directas.',
    },
    {
      name: 'Octavos de final',
      dates: '1 julio – 2 julio 2026',
      detail: '8 partidos eliminatorios. Los 16 supervivientes luchan por un puesto en cuartos.',
    },
    {
      name: 'Cuartos de final',
      dates: '4 – 5 julio 2026',
      detail: '4 partidos. Las 8 mejores selecciones del mundo buscan las semifinales.',
    },
    {
      name: 'Semifinales',
      dates: '8 – 9 julio 2026',
      detail: '2 partidos en estadios de Estados Unidos. Los ganadores juegan la final.',
    },
    {
      name: 'Partido por el tercer puesto',
      dates: '18 julio 2026',
      detail: 'Los perdedores de semifinales compiten por la medalla de bronce.',
    },
    {
      name: 'Final',
      dates: '19 julio 2026',
      detail: 'MetLife Stadium, East Rutherford (Nueva York/Nueva Jersey). La definicion del campeon del mundo.',
    },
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
    this.title.setTitle('Calendario Mundial 2026 — Fechas, Horarios, Sedes y Partidos | Sabios');
    this.meta.updateTag({
      name: 'description',
      content:
        'Calendario completo del Mundial 2026: fechas de fase de grupos, octavos, cuartos, ' +
        'semifinales y final. Las 16 sedes en USA, Mexico y Canada. Crea tu porra gratis en Sabios.',
    });
    this.meta.updateTag({
      name: 'keywords',
      content:
        'calendario mundial 2026, fechas mundial 2026, horarios mundial 2026, ' +
        'sedes mundial 2026, partidos mundial 2026, copa del mundo 2026, porra mundial',
    });
  }
}
