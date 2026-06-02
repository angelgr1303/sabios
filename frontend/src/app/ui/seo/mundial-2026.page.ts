import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { Meta, Title } from '@angular/platform-browser';

import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { ContentFooterComponent } from './content-footer.component';

interface Venue {
  flag: string;
  city: string;
  stadium: string;
}

/**
 * Public SEO/content page: "Mundial 2026: formato, sedes y fechas".
 *
 * Evergreen, factual reference content rendered statically for crawlers.
 */
@Component({
  selector: 'app-mundial-2026-page',
  standalone: true,
  imports: [CommonModule, RouterLink, IonicModule, SabiosHeaderComponent, ContentFooterComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-sabios-header title="Mundial 2026" backHref="/" [transparent]="false"></app-sabios-header>
    <ion-content class="ion-padding">
      <article class="max-w-2xl mx-auto py-6 text-sabios-primary text-sm leading-relaxed">

        <h1 class="font-display text-2xl font-extrabold mb-2">
          Mundial 2026: formato, sedes y fechas clave
        </h1>
        <p class="text-sabios-muted mb-6">
          Todo lo que tienes que saber de la Copa del Mundo más grande de la historia.
        </p>

        <p class="mb-4">
          La <strong>Copa Mundial de la FIFA 2026</strong> se celebra del
          <strong>11 de junio al 19 de julio de 2026</strong> y marca un antes y un después: por primera
          vez la organizan <strong>tres países</strong> —Estados Unidos, México y Canadá— y por primera
          vez participan <strong>48 selecciones</strong>. Será la edición con más equipos, más sedes y más
          partidos de toda la historia del torneo.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">El nuevo formato de 48 selecciones</h2>
        <p class="mb-4">
          Las 48 selecciones se reparten en <strong>12 grupos de 4 equipos</strong> (de la A a la L).
          Cada equipo juega tres partidos en la fase de grupos. Avanzan los <strong>dos primeros de cada
          grupo</strong> más los <strong>ocho mejores terceros</strong>, formando una ronda eliminatoria
          de 32 equipos. A partir de ahí, eliminación directa hasta la final.
        </p>
        <p class="mb-4">
          En total se disputan <strong>104 partidos</strong> (frente a los 64 de ediciones anteriores), lo
          que significa más fútbol, más sorpresas y muchísimas más predicciones para tu porra. Repasa los
          <a routerLink="/mundial/grupos" class="text-sabios-accent underline">12 grupos del Mundial 2026</a>
          y el <a routerLink="/mundial/calendario" class="text-sabios-accent underline">calendario completo</a>.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">Las fases del torneo</h2>
        <ul class="list-disc pl-5 space-y-2 mb-4">
          <li><strong>Fase de grupos</strong> — 11 al 27 de junio. 72 partidos en 12 grupos.</li>
          <li><strong>Ronda de 32 (dieciseisavos)</strong> — del 28 de junio. Empieza la eliminación directa.</li>
          <li><strong>Octavos de final</strong> — principios de julio.</li>
          <li><strong>Cuartos de final</strong> — 4 y 5 de julio.</li>
          <li><strong>Semifinales</strong> — 8 y 9 de julio.</li>
          <li><strong>Tercer puesto</strong> — 18 de julio.</li>
          <li><strong>Final</strong> — 19 de julio en el MetLife Stadium (Nueva York/Nueva Jersey).</li>
        </ul>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">Las 16 sedes</h2>
        <p class="mb-3">
          El torneo se reparte entre 16 ciudades de los tres países anfitriones. El partido inaugural se
          juega en el histórico Estadio Azteca de Ciudad de México y la final en el MetLife Stadium.
        </p>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4">
          <div *ngFor="let v of venues"
               class="flex items-center gap-3 rounded-xl bg-sabios-bg p-3">
            <span class="text-xl leading-none">{{ v.flag }}</span>
            <span>
              <span class="block font-bold">{{ v.city }}</span>
              <span class="block text-xs text-sabios-muted">{{ v.stadium }}</span>
            </span>
          </div>
        </div>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">Por qué este Mundial es perfecto para una porra</h2>
        <p class="mb-4">
          Con 48 selecciones y 104 partidos, hay más resultados que predecir que nunca: grupos más abiertos,
          terceros que se clasifican y eliminatorias desde la ronda de 32. Eso multiplica las oportunidades de
          acertar… y de fallar. Es el escenario ideal para una porra entre amigos que se decide hasta el último día.
        </p>
        <p class="mb-4">
          Aprende <a routerLink="/como-jugar" class="text-sabios-accent underline">cómo jugar paso a paso</a>
          y revisa el <a routerLink="/reglas-puntuacion" class="text-sabios-accent underline">sistema de puntuación</a>
          antes de hacer tus predicciones.
        </p>

        <app-content-footer current="mundial-2026"></app-content-footer>
      </article>
    </ion-content>
  `,
  styles: [`
    ion-content { --background: #fff; }
    :host-context(.dark) ion-content { --background: #0f172a; }
    :host-context(.dark) .text-sabios-primary { color: #e2e8f0; }
    :host-context(.dark) .bg-sabios-bg { background-color: #1e293b; }
  `],
})
export class Mundial2026Page implements OnInit {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);

  public readonly venues: Venue[] = [
    { flag: '🇲🇽', city: 'Ciudad de México', stadium: 'Estadio Azteca' },
    { flag: '🇲🇽', city: 'Guadalajara', stadium: 'Estadio Akron' },
    { flag: '🇲🇽', city: 'Monterrey', stadium: 'Estadio BBVA' },
    { flag: '🇨🇦', city: 'Toronto', stadium: 'BMO Field' },
    { flag: '🇨🇦', city: 'Vancouver', stadium: 'BC Place' },
    { flag: '🇺🇸', city: 'Nueva York / Nueva Jersey', stadium: 'MetLife Stadium' },
    { flag: '🇺🇸', city: 'Los Ángeles', stadium: 'SoFi Stadium' },
    { flag: '🇺🇸', city: 'Dallas', stadium: 'AT&T Stadium' },
    { flag: '🇺🇸', city: 'San Francisco', stadium: "Levi's Stadium" },
    { flag: '🇺🇸', city: 'Miami', stadium: 'Hard Rock Stadium' },
    { flag: '🇺🇸', city: 'Atlanta', stadium: 'Mercedes-Benz Stadium' },
    { flag: '🇺🇸', city: 'Seattle', stadium: 'Lumen Field' },
    { flag: '🇺🇸', city: 'Houston', stadium: 'NRG Stadium' },
    { flag: '🇺🇸', city: 'Filadelfia', stadium: 'Lincoln Financial Field' },
    { flag: '🇺🇸', city: 'Kansas City', stadium: 'Arrowhead Stadium' },
    { flag: '🇺🇸', city: 'Boston', stadium: 'Gillette Stadium' },
  ];

  public ngOnInit(): void {
    this.title.setTitle('Mundial 2026: formato, sedes, fechas y partidos | Sabios');
    this.meta.updateTag({
      name: 'description',
      content:
        'Guía del Mundial 2026: nuevo formato de 48 selecciones, 12 grupos, 104 partidos y 16 sedes en ' +
        'Estados Unidos, México y Canadá. Fases, fechas clave y la final en el MetLife Stadium.',
    });
  }
}
