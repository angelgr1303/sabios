import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { Meta, Title } from '@angular/platform-browser';

import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { ContentFooterComponent } from './content-footer.component';

/**
 * Public SEO/content page: "LaLiga: equipos, formato y calendario".
 *
 * Evergreen, factual reference content rendered statically (no @if guards, no
 * i18n keys) so the full text is in the DOM for crawlers and the AdSense
 * reviewer. Mirrors the layout, classes and meta handling of the other public
 * content pages.
 */
@Component({
  selector: 'app-laliga-page',
  standalone: true,
  imports: [CommonModule, RouterLink, IonicModule, SabiosHeaderComponent, ContentFooterComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-sabios-header title="LaLiga" backHref="/" [transparent]="false"></app-sabios-header>
    <ion-content class="ion-padding">
      <article class="max-w-2xl mx-auto py-6 text-sabios-primary text-sm leading-relaxed">

        <h1 class="font-display text-2xl font-extrabold mb-2">
          LaLiga: equipos, formato y calendario
        </h1>
        <p class="text-sabios-muted mb-6">
          Todo lo que necesitas saber de la primera división del fútbol español para tu porra.
        </p>

        <p class="mb-4">
          <strong>LaLiga</strong> es la máxima categoría del fútbol español: <strong>20 equipos</strong>
          que compiten durante toda la temporada por el título de campeón de Liga, las plazas europeas
          y, en el otro extremo de la tabla, por evitar el descenso. Es una de las ligas más igualadas
          y seguidas del mundo, con un calendario largo que da para muchísimas jornadas… y muchísimas
          predicciones.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">20 equipos, una sola tabla</h2>
        <p class="mb-4">
          La competición la disputan <strong>20 clubes</strong> en una única clasificación. No hay grupos
          ni conferencias: todos juegan contra todos, y la suma de puntos a lo largo del curso decide quién
          levanta el trofeo. Cada victoria vale <strong>3 puntos</strong>, el empate <strong>1</strong> y la
          derrota <strong>0</strong>. Repasa quién es quién en la
          <a routerLink="/laliga/clasificacion" class="text-sabios-accent underline">clasificación de LaLiga</a>.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">El formato: 38 jornadas a ida y vuelta</h2>
        <p class="mb-4">
          Con 20 equipos, cada club se enfrenta a los otros 19 <strong>dos veces</strong>: una en casa y
          otra a domicilio. Eso son <strong>38 jornadas</strong> en total y <strong>380 partidos</strong>
          por temporada. La primera vuelta (jornadas 1 a 19) y la segunda vuelta (20 a 38) reparten los
          enfrentamientos de forma espejada, así que todo el mundo visita y recibe a todo el mundo. Consulta
          el <a routerLink="/laliga/calendario" class="text-sabios-accent underline">calendario de LaLiga</a>
          jornada a jornada.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">Ascenso y descenso</h2>
        <p class="mb-4">
          LaLiga no es un compartimento cerrado: está conectada con la categoría de plata mediante el
          <strong>ascenso y descenso</strong>. Al final de cada temporada, los <strong>tres últimos
          clasificados</strong> bajan a Segunda División, y en su lugar suben tres equipos desde la
          categoría inferior (dos por clasificación directa y uno a través de la promoción o
          <em>playoff</em> de ascenso).
        </p>
        <p class="mb-4">
          Esto mantiene la emoción hasta el final: mientras arriba se decide el título y los puestos de
          Champions, Europa League y Conference, abajo varios equipos pelean cada punto para no caer. Es
          una liga que se juega de la jornada 1 a la 38.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">Por qué LaLiga es perfecta para una porra</h2>
        <p class="mb-4">
          Con 38 jornadas y 380 partidos, hay resultados que predecir cada fin de semana durante casi todo
          el año. Derbis, partidazos de arriba, sorpresas de los equipos que pelean por no descender… cada
          jornada cambia la clasificación y reordena tu porra. Es el escenario ideal para una competición
          entre amigos que se decide hasta el último partido de mayo.
        </p>
        <p class="mb-4">
          Aprende <a routerLink="/como-jugar" class="text-sabios-accent underline">cómo jugar paso a paso</a>
          y revisa el <a routerLink="/reglas-puntuacion" class="text-sabios-accent underline">sistema de puntuación</a>,
          o <a routerLink="/" class="text-sabios-accent underline">crea tu porra</a> y empieza a competir.
        </p>

        <app-content-footer current="laliga"></app-content-footer>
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
export class LaLigaPage implements OnInit {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);

  public ngOnInit(): void {
    this.title.setTitle('LaLiga: equipos, formato y calendario | Sabios');
    this.meta.updateTag({
      name: 'description',
      content:
        'Guía de LaLiga: los 20 equipos de primera división, formato de 38 jornadas a ida y vuelta, ' +
        'cómo funciona el ascenso y el descenso y por qué es perfecta para una porra entre amigos.',
    });
  }
}
