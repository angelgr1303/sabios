import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { Meta, Title } from '@angular/platform-browser';

import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { ContentFooterComponent } from './content-footer.component';

interface ScoreRow {
  what: string;
  points: string;
  tier?: string;
}

/**
 * Public SEO/content page: "Reglas y sistema de puntuación".
 *
 * Original content unique to Sabios — the full weighted scoring table. Values
 * mirror SABIOS.md (the source of truth) and the tier caps from the product
 * (FREE 5 / PRO 10 / PLATINUM ilimitado). Rendered statically for crawlers.
 */
@Component({
  selector: 'app-reglas-puntuacion-page',
  standalone: true,
  imports: [CommonModule, RouterLink, IonicModule, SabiosHeaderComponent, ContentFooterComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-sabios-header title="Reglas y puntuación" backHref="/" [transparent]="false"></app-sabios-header>
    <ion-content class="ion-padding">
      <article class="max-w-2xl mx-auto py-6 text-sabios-primary text-sm leading-relaxed">

        <h1 class="font-display text-2xl font-extrabold mb-2">
          Reglas y sistema de puntuación de la porra
        </h1>
        <p class="text-sabios-muted mb-6">
          Cuántos puntos vale cada acierto en tu porra del Mundial 2026.
        </p>

        <p class="mb-4">
          En Sabios cada predicción suma puntos según lo difícil que sea acertarla. El sistema está
          <strong>ponderado</strong>: clavar el marcador exacto de un partido vale más que acertar solo
          quién gana, y las grandes predicciones del torneo —campeón, Pichichi— pueden decidir la liga
          en el último día. Aquí tienes el desglose completo.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">Puntos por partido</h2>
        <p class="mb-3">Para cada partido de la fase de grupos predices el marcador exacto:</p>
        <div class="overflow-hidden rounded-2xl ring-1 ring-slate-200 mb-4">
          <table class="w-full text-left">
            <tbody>
              <tr *ngFor="let r of matchRows; let i = index"
                  [class.bg-sabios-bg]="i % 2 === 1">
                <td class="p-3">{{ r.what }}</td>
                <td class="p-3 text-right font-bold whitespace-nowrap">{{ r.points }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="mb-4 text-sabios-muted">
          Es decir: aciertas el marcador justo → máximo; aciertas solo el ganador (o que era empate)
          pero no el resultado → puntos parciales; fallas → cero.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">Tarjetas del partido <span class="text-xs align-middle font-bold text-amber-600">PLATINUM</span></h2>
        <p class="mb-4">
          En las ligas PLATINUM puedes predecir el rango de tarjetas de cada partido: <strong>menos de 3</strong>,
          <strong>entre 3 y 5</strong> o <strong>más de 5</strong>. A efectos de este recuento, una
          <strong>tarjeta roja cuenta como dos tarjetas</strong>.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">Clasificación de los grupos</h2>
        <p class="mb-3">Predice el primero y el segundo de cada uno de los 12 grupos:</p>
        <div class="overflow-hidden rounded-2xl ring-1 ring-slate-200 mb-4">
          <table class="w-full text-left">
            <tbody>
              <tr *ngFor="let r of groupRows; let i = index"
                  [class.bg-sabios-bg]="i % 2 === 1">
                <td class="p-3">
                  {{ r.what }}
                  <span *ngIf="r.tier" class="inline-block ml-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-sabios-accent/20 text-sabios-gold-dk align-middle">{{ r.tier }}</span>
                </td>
                <td class="p-3 text-right font-bold whitespace-nowrap">{{ r.points }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">Predicciones de torneo</h2>
        <p class="mb-3">Se cierran al arrancar el Mundial y reparten los puntos más altos:</p>
        <div class="overflow-hidden rounded-2xl ring-1 ring-slate-200 mb-4">
          <table class="w-full text-left">
            <tbody>
              <tr *ngFor="let r of tourneyRows; let i = index"
                  [class.bg-sabios-bg]="i % 2 === 1">
                <td class="p-3">
                  {{ r.what }}
                  <span *ngIf="r.tier" class="inline-block ml-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-sabios-accent/20 text-sabios-gold-dk align-middle">{{ r.tier }}</span>
                </td>
                <td class="p-3 text-right font-bold whitespace-nowrap">{{ r.points }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">El joker (comodín ×2)</h2>
        <p class="mb-4">
          En PRO cada jornada dispone de un <strong>joker</strong> y en PLATINUM de <strong>dos</strong>:
          eliges una de tus predicciones y, si aciertas, sus puntos se multiplican por dos. Es la
          herramienta para dar la vuelta a un ranking ajustado, así que guárdalo para el partido en el
          que más confíes.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">Niveles de liga</h2>
        <p class="mb-3">
          El pago es <strong>único y por liga</strong> (nunca por persona ni una suscripción), y solo
          desbloquea funciones de la app — nunca premios en dinero.
        </p>
        <ul class="list-disc pl-5 space-y-2 mb-4">
          <li><strong>FREE</strong> — gratis, hasta 5 miembros. Marcador exacto, ganadores de grupo,
              campeón y Pichichi. Con anuncios.</li>
          <li><strong>PRO (€4,99)</strong> — hasta 10 miembros, sin anuncios, joker, predicciones avanzadas
              (semifinalistas, MVP, equipo revelación…) y personalización de la liga.</li>
          <li><strong>PLATINUM (€8,99)</strong> — miembros ilimitados, todo lo de PRO más el marcador exacto
              de la final y el total de goles del torneo.</li>
        </ul>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">Empates en el ranking</h2>
        <p class="mb-4">
          Si dos participantes acaban con los mismos puntos, desempata quien haya acertado más marcadores
          exactos. El ranking se recalcula automáticamente cada vez que finaliza un partido, así que la
          clasificación siempre refleja lo que ha pasado sobre el césped.
        </p>

        <p class="mb-4">
          ¿Aún no sabes por dónde empezar? Lee
          <a routerLink="/como-jugar" class="text-sabios-accent underline">cómo jugar paso a paso</a>
          o repasa los
          <a routerLink="/mundial/grupos" class="text-sabios-accent underline">grupos del Mundial 2026</a>.
        </p>

        <app-content-footer current="reglas-puntuacion"></app-content-footer>
      </article>
    </ion-content>
  `,
  styles: [`
    ion-content { --background: #fff; }
    :host-context(.dark) ion-content { --background: #0f172a; }
    :host-context(.dark) .text-sabios-primary { color: #e2e8f0; }
    :host-context(.dark) .bg-sabios-bg { background-color: #1e293b; }
    :host-context(.dark) .ring-slate-200 { --tw-ring-color: #334155; }
  `],
})
export class ReglasPuntuacionPage implements OnInit {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);

  public readonly matchRows: ScoreRow[] = [
    { what: 'Marcador exacto del partido', points: '5 pts' },
    { what: 'Ganador correcto (marcador fallado)', points: '2 pts' },
    { what: 'Empate acertado (marcador fallado)', points: '2 pts' },
  ];

  public readonly groupRows: ScoreRow[] = [
    { what: 'Primero de grupo acertado', points: '4 pts' },
    { what: 'Segundo de grupo acertado', points: '3 pts' },
    { what: 'Acertar primero y segundo (bonus)', points: '+3 pts' },
    { what: 'Tercero de grupo acertado', points: '2 pts', tier: 'PRO' },
  ];

  public readonly tourneyRows: ScoreRow[] = [
    { what: 'Campeón del Mundial', points: '25 pts' },
    { what: 'Pichichi (máximo goleador)', points: '15 pts' },
    { what: 'Los dos finalistas (cualquier orden)', points: '12 pts' },
    { what: 'Equipo del Pichichi', points: '6 pts' },
    { what: 'Cada semifinalista (máx. 16)', points: '4 pts', tier: 'PRO' },
    { what: 'MVP del torneo', points: '10 pts', tier: 'PRO' },
    { what: 'Portero menos goleado', points: '10 pts', tier: 'PRO' },
    { what: 'Equipo revelación', points: '8 pts', tier: 'PRO' },
    { what: 'Primer eliminado de grupos', points: '8 pts', tier: 'PRO' },
    { what: 'Total de goles del torneo (exacto)', points: '10 pts', tier: 'PRO' },
    { what: 'MVP de partido de eliminatorias', points: '5 pts', tier: 'PRO' },
    { what: 'Marcador exacto de la final', points: '30 pts', tier: 'PLATINUM' },
  ];

  public ngOnInit(): void {
    this.title.setTitle('Reglas y sistema de puntuación de la porra del Mundial 2026 | Sabios');
    this.meta.updateTag({
      name: 'description',
      content:
        'Sistema de puntuación de la porra del Mundial 2026: marcador exacto 5 pts, ganadores de grupo, ' +
        'campeón 25 pts, Pichichi 15 pts, joker ×2 y predicciones avanzadas. Reglas, niveles y desempates.',
    });
  }
}
