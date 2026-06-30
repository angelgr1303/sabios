import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { Meta, Title } from '@angular/platform-browser';

import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { ContentFooterComponent } from './content-footer.component';

interface Phase {
  icon: string;
  title: string;
  detail: string;
}

/**
 * Public SEO/content page: "Calendario de LaLiga".
 *
 * Explains the shape of a LaLiga season (38 jornadas, agosto–mayo) in generic,
 * evergreen terms. All content is statically rendered (no @if guards, no i18n
 * keys) so the full text is in the DOM for crawlers. Mirrors the layout and
 * meta handling of the other public content pages.
 */
@Component({
  selector: 'app-laliga-calendario-page',
  standalone: true,
  imports: [CommonModule, RouterLink, IonicModule, SabiosHeaderComponent, ContentFooterComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-sabios-header title="Calendario de LaLiga" backHref="/" [transparent]="false"></app-sabios-header>
    <ion-content class="ion-padding">
      <article class="max-w-2xl mx-auto py-6 text-sabios-primary text-sm leading-relaxed">

        <h1 class="font-display text-2xl font-extrabold mb-2">
          Calendario de LaLiga: 38 jornadas de agosto a mayo
        </h1>
        <p class="text-sabios-muted mb-6">
          Cómo se reparte la temporada y qué se juega en cada tramo del campeonato.
        </p>

        <p class="mb-4">
          El <strong>calendario de LaLiga</strong> reparte <strong>38 jornadas</strong> a lo largo de casi
          todo el año: la temporada arranca a mediados de <strong>agosto</strong> y se cierra a finales de
          <strong>mayo</strong>. Cada jornada agrupa los 10 partidos de la categoría, normalmente repartidos
          entre el viernes y el lunes para que no se solapen.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">Ida y vuelta: dos vueltas espejadas</h2>
        <p class="mb-4">
          Las 38 jornadas se dividen en dos mitades. La <strong>primera vuelta</strong> (jornadas 1 a 19)
          recoge un enfrentamiento entre cada par de equipos; la <strong>segunda vuelta</strong> (jornadas
          20 a 38) repite esos mismos cruces con los campos invertidos: quien jugó en casa ahora visita, y
          al revés. Así, al terminar el curso, todos se han medido dos veces.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">Las fases de la temporada</h2>
        <div class="space-y-2 mb-4">
          <div *ngFor="let p of phases"
               class="flex items-center gap-3 rounded-xl bg-sabios-bg p-3">
            <span class="shrink-0 w-9 h-9 rounded-xl bg-sabios-accent/20 flex items-center justify-center text-lg">{{ p.icon }}</span>
            <span>
              <span class="block font-bold">{{ p.title }}</span>
              <span class="block text-xs text-sabios-muted">{{ p.detail }}</span>
            </span>
          </div>
        </div>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">Parones y jornadas entre semana</h2>
        <p class="mb-4">
          El calendario respeta los <strong>parones por selecciones</strong>, en los que la Liga se detiene
          para dar paso a los partidos internacionales. Además, en las semanas más cargadas pueden aparecer
          <strong>jornadas entre semana</strong> (martes a jueves) para encajar todos los partidos antes de
          mayo. Las últimas jornadas suelen jugarse a la misma hora para garantizar la igualdad cuando hay
          algo en juego.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">Por qué el calendario importa para tu porra</h2>
        <p class="mb-4">
          Saber cuándo llegan los derbis, los partidos de arriba o los duelos por la permanencia te ayuda a
          planificar tus predicciones. Cada jornada reordena la
          <a routerLink="/laliga/clasificacion" class="text-sabios-accent underline">clasificación de LaLiga</a>
          y, con ella, tu porra. Repasa también el
          <a routerLink="/laliga" class="text-sabios-accent underline">formato y los equipos de LaLiga</a>
          y <a routerLink="/" class="text-sabios-accent underline">crea tu porra</a> para no perderte ninguna jornada.
        </p>

        <app-content-footer current="laliga-calendario"></app-content-footer>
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
export class LaLigaCalendarioPage implements OnInit {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);

  public readonly phases: Phase[] = [
    { icon: '🟢', title: 'Arranque (agosto–septiembre)', detail: 'Primeras jornadas, equipos rodándose y primeras sorpresas.' },
    { icon: '🍂', title: 'Tramo de otoño (octubre–diciembre)', detail: 'Se define la primera vuelta y aparecen los primeros derbis.' },
    { icon: '🔁', title: 'Ecuador y segunda vuelta (enero–marzo)', detail: 'Empieza la vuelta con los campos invertidos; la tabla se aprieta.' },
    { icon: '🏆', title: 'Recta final (abril–mayo)', detail: 'Se decide el título, las plazas europeas y el descenso.' },
  ];

  public ngOnInit(): void {
    this.title.setTitle('Calendario de LaLiga: 38 jornadas, fases y fechas | Sabios');
    this.meta.updateTag({
      name: 'description',
      content:
        'El calendario de LaLiga explicado: 38 jornadas de agosto a mayo, ida y vuelta, parones por ' +
        'selecciones, jornadas entre semana y las fases de la temporada. Prepara tu porra de LaLiga.',
    });
  }
}
