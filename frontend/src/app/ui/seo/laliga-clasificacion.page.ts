import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { Meta, Title } from '@angular/platform-browser';

import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { ContentFooterComponent } from './content-footer.component';

interface LeagueTeam {
  /** Short city/club tag used as a simple crest fallback. */
  badge: string;
  name: string;
  city: string;
}

/**
 * Public SEO/content page: "Clasificación de LaLiga".
 *
 * Lists the 20 top-flight clubs in a clean standings-style layout. All content
 * is statically rendered (no @if guards, no i18n keys) so the full text is in
 * the DOM for crawlers. Mirrors the layout and meta handling of the other
 * public content pages.
 */
@Component({
  selector: 'app-laliga-clasificacion-page',
  standalone: true,
  imports: [CommonModule, RouterLink, IonicModule, SabiosHeaderComponent, ContentFooterComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-sabios-header title="Clasificación de LaLiga" backHref="/" [transparent]="false"></app-sabios-header>
    <ion-content class="ion-padding">
      <article class="max-w-2xl mx-auto py-6 text-sabios-primary text-sm leading-relaxed">

        <h1 class="font-display text-2xl font-extrabold mb-2">
          Clasificación de LaLiga: los 20 equipos
        </h1>
        <p class="text-sabios-muted mb-6">
          Todos los clubes de primera división que pelean por el título, Europa y la permanencia.
        </p>

        <p class="mb-4">
          La <strong>clasificación de LaLiga</strong> es una única tabla de <strong>20 equipos</strong> que se
          ordena por puntos a lo largo de las 38 jornadas. Arriba se decide el campeón y los puestos europeos;
          abajo, los tres últimos descienden a Segunda. Estos son los clubes que forman la máxima categoría del
          fútbol español:
        </p>

        <div class="rounded-2xl overflow-hidden ring-1 ring-black/5 mb-6">
          <div class="flex items-center gap-3 px-4 py-2 bg-sabios-bg text-xs font-bold uppercase tracking-wide text-sabios-muted">
            <span class="w-6 text-center">#</span>
            <span class="flex-1">Equipo</span>
            <span class="hidden sm:block">Ciudad</span>
          </div>
          <ul>
            <li *ngFor="let team of teams; let i = index"
                class="flex items-center gap-3 px-4 py-3 border-t border-black/5">
              <span class="w-6 text-center font-display font-extrabold text-sabios-muted">{{ i + 1 }}</span>
              <span class="shrink-0 w-8 h-8 rounded-lg bg-sabios-accent/20 text-sabios-primary
                           flex items-center justify-center font-display font-extrabold text-[11px]">
                {{ team.badge }}
              </span>
              <span class="flex-1 font-bold">{{ team.name }}</span>
              <span class="hidden sm:block text-xs text-sabios-muted">{{ team.city }}</span>
            </li>
          </ul>
        </div>

        <p class="text-[11px] text-sabios-muted mb-6">
          Listado orientativo de clubes de primera división. La composición exacta cambia cada temporada por
          el ascenso y el descenso.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">Cómo se lee la clasificación</h2>
        <p class="mb-4">
          Cada victoria suma <strong>3 puntos</strong>, el empate <strong>1</strong> y la derrota
          <strong>0</strong>. En caso de empate a puntos entre dos o más equipos, manda la diferencia de
          goles particular entre ellos y, después, la diferencia de goles general. El líder al terminar la
          jornada 38 se proclama campeón de LaLiga.
        </p>
        <p class="mb-4">
          Los puestos importan: las primeras posiciones dan acceso a las competiciones europeas, mientras que
          las tres últimas condenan al descenso. Por eso cada partido mueve la tabla… y tu porra.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">Sigue con LaLiga</h2>
        <p class="mb-4">
          Descubre el <a routerLink="/laliga" class="text-sabios-accent underline">formato y los equipos de LaLiga</a>
          o consulta el <a routerLink="/laliga/calendario" class="text-sabios-accent underline">calendario de LaLiga</a>
          jornada a jornada. Y cuando lo tengas claro,
          <a routerLink="/" class="text-sabios-accent underline">crea tu porra</a> con tu peña.
        </p>

        <app-content-footer current="laliga-clasificacion"></app-content-footer>
      </article>
    </ion-content>
  `,
  styles: [`
    ion-content { --background: #fff; }
    :host-context(.dark) ion-content { --background: #0f172a; }
    :host-context(.dark) .text-sabios-primary { color: #e2e8f0; }
    :host-context(.dark) .bg-sabios-bg { background-color: #1e293b; }
    :host-context(.dark) .border-black\\/5 { border-color: rgba(255,255,255,0.08); }
    :host-context(.dark) .ring-black\\/5 { --tw-ring-color: rgba(255,255,255,0.08); }
  `],
})
export class LaLigaClasificacionPage implements OnInit {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);

  public readonly teams: LeagueTeam[] = [
    { badge: 'RMA', name: 'Real Madrid', city: 'Madrid' },
    { badge: 'BAR', name: 'FC Barcelona', city: 'Barcelona' },
    { badge: 'ATM', name: 'Atlético de Madrid', city: 'Madrid' },
    { badge: 'ATH', name: 'Athletic Club', city: 'Bilbao' },
    { badge: 'RSO', name: 'Real Sociedad', city: 'San Sebastián' },
    { badge: 'BET', name: 'Real Betis', city: 'Sevilla' },
    { badge: 'VIL', name: 'Villarreal CF', city: 'Villarreal' },
    { badge: 'VAL', name: 'Valencia CF', city: 'Valencia' },
    { badge: 'SEV', name: 'Sevilla FC', city: 'Sevilla' },
    { badge: 'GIR', name: 'Girona FC', city: 'Girona' },
    { badge: 'OSA', name: 'CA Osasuna', city: 'Pamplona' },
    { badge: 'CEL', name: 'RC Celta', city: 'Vigo' },
    { badge: 'MLL', name: 'RCD Mallorca', city: 'Palma' },
    { badge: 'RAY', name: 'Rayo Vallecano', city: 'Madrid' },
    { badge: 'GET', name: 'Getafe CF', city: 'Getafe' },
    { badge: 'ESP', name: 'RCD Espanyol', city: 'Barcelona' },
    { badge: 'ALA', name: 'Deportivo Alavés', city: 'Vitoria-Gasteiz' },
    { badge: 'LPA', name: 'UD Las Palmas', city: 'Las Palmas' },
    { badge: 'LEG', name: 'CD Leganés', city: 'Leganés' },
    { badge: 'VLL', name: 'Real Valladolid', city: 'Valladolid' },
  ];

  public ngOnInit(): void {
    this.title.setTitle('Clasificación de LaLiga: los 20 equipos | Sabios');
    this.meta.updateTag({
      name: 'description',
      content:
        'La clasificación de LaLiga al detalle: los 20 equipos de primera división, cómo se ordena la ' +
        'tabla por puntos, las plazas europeas y el descenso. Ideal para preparar tu porra de LaLiga.',
    });
  }
}
