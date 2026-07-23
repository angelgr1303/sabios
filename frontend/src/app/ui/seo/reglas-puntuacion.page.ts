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
 * Original content unique to Sabios — the full weighted scoring table for the
 * club era (LaLiga + Champions). Values mirror SeedScoringRulesHandler (the
 * source of truth). Rendered statically for crawlers.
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
          Cuántos puntos vale cada acierto en tu porra de LaLiga o de la Champions.
        </p>

        <p class="mb-4">
          En Sabios cada predicción suma puntos según lo difícil que sea acertarla. El sistema está
          <strong>ponderado</strong>: clavar el marcador exacto de un partido vale más que acertar solo
          quién gana, un gol de un defensa vale más que uno de un delantero, y las predicciones de
          temporada —campeón, Pichichi, descenso— pueden decidir la porra en la última jornada.
          Aquí tienes el desglose completo.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">Puntos por partido</h2>
        <p class="mb-3">En cada partido de la jornada predices el marcador exacto:</p>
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
          pero no el resultado → puntos parciales; fallas → cero. Las predicciones de una jornada se
          cierran cuando arranca su primer partido.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">Picks del partido <span class="text-xs align-middle font-bold text-amber-600">PLATINUM</span></h2>
        <p class="mb-3">
          En las ligas PLATINUM cada partido tiene picks extra, y el goleador puntúa según la
          posición del jugador — cuanto más raro es el gol, más vale:
        </p>
        <div class="overflow-hidden rounded-2xl ring-1 ring-slate-200 mb-4">
          <table class="w-full text-left">
            <tbody>
              <tr *ngFor="let r of matchExtraRows; let i = index"
                  [class.bg-sabios-bg]="i % 2 === 1">
                <td class="p-3">{{ r.what }}</td>
                <td class="p-3 text-right font-bold whitespace-nowrap">{{ r.points }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="mb-4 text-sabios-muted">
          El goleador puntúa <strong>por cada gol</strong>: si tu jugador marca un doblete, cobras el
          valor dos veces. En el recuento de tarjetas, una roja cuenta como dos tarjetas.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">Eliminatorias de la Champions</h2>
        <p class="mb-3">
          En las rondas KO de la Champions, si predices empate también eliges quién pasa —
          y cómo:
        </p>
        <div class="overflow-hidden rounded-2xl ring-1 ring-slate-200 mb-4">
          <table class="w-full text-left">
            <tbody>
              <tr *ngFor="let r of knockoutRows; let i = index"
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
        <p class="mb-4 text-sabios-muted">
          En LaLiga no hay prórrogas ni penaltis, así que estos picks solo aparecen en las
          eliminatorias europeas.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">Predicciones de temporada</h2>
        <p class="mb-3">
          Se hacen antes de que arranque la competición y reparten los puntos más altos al final
          de temporada:
        </p>
        <div class="overflow-hidden rounded-2xl ring-1 ring-slate-200 mb-4">
          <table class="w-full text-left">
            <tbody>
              <tr *ngFor="let r of seasonRows; let i = index"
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
        <p class="mb-4 text-sabios-muted">
          El MVP del mes es un pick independiente cada mes: se cierra con el primer partido del mes
          y al resolverse se revela lo que votó cada miembro de la liga.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">Tramos de la temporada (solo LaLiga)</h2>
        <p class="mb-4">
          Una temporada de 38 jornadas es larga, así que en LaLiga la liga se puede partir en
          <strong>tramos</strong> (1, 3 o 4 bloques de jornadas) con su propia clasificación: quien
          empieza torcido puede ganar el siguiente tramo. La clasificación <strong>Total</strong> lo
          suma todo, y las predicciones de temporada cuentan solo para la general — nunca para un
          tramo. La Champions no tiene tramos.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">El joker (comodín ×2)</h2>
        <p class="mb-4">
          En PRO cada jornada dispone de un <strong>joker</strong> y en PLATINUM de <strong>dos</strong>:
          eliges una de tus predicciones y, si aciertas, sus puntos se multiplican por dos. Es la
          herramienta para dar la vuelta a un ranking ajustado, así que guárdalo para el partido en el
          que más confíes.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">SabiCoins y potenciadores</h2>
        <p class="mb-4">
          Jugando (aciertos, rachas, podios de jornada) se ganan <strong>SabiCoins</strong>, la moneda
          virtual de Sabios, que se gastan en potenciadores: escudo, sabotaje, doble o nada, espía,
          cambiar un pick fuera de plazo… El administrador de cada liga decide qué potenciadores están
          permitidos. Los SabiCoins no tienen valor monetario ni se canjean por dinero.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">Niveles de liga</h2>
        <p class="mb-3">
          El pago es <strong>único, por liga y por temporada</strong> (nunca por persona ni una
          suscripción), y solo desbloquea funciones de la app — nunca premios en dinero.
        </p>
        <ul class="list-disc pl-5 space-y-2 mb-4">
          <li><strong>FREE</strong> — gratis, hasta 5 miembros. Marcador exacto de cada jornada y el
              campeón de la temporada. Con anuncios.</li>
          <li><strong>PRO (9,99 €)</strong> — hasta 10 miembros, sin anuncios, joker, predicciones de
              temporada avanzadas (podio, Europa, descenso, Pichichi…) y personalización de la liga.</li>
          <li><strong>PLATINUM (14,99 €)</strong> — miembros ilimitados, todo lo de PRO más los picks de
              partido (goleador, asistente, MVP, tarjetas), la tabla final completa y los penaltis de
              las eliminatorias europeas.</li>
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
          o repasa la
          <a routerLink="/laliga/clasificacion" class="text-sabios-accent underline">clasificación de LaLiga</a>.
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

  public readonly matchExtraRows: ScoreRow[] = [
    { what: 'Goleador acertado — portero', points: '10 pts/gol' },
    { what: 'Goleador acertado — defensa', points: '7 pts/gol' },
    { what: 'Goleador acertado — centrocampista', points: '5 pts/gol' },
    { what: 'Goleador acertado — delantero', points: '3 pts/gol' },
    { what: 'Asistente del partido acertado', points: '4 pts/asistencia' },
    { what: 'MVP del partido acertado', points: '4 pts' },
    { what: 'Rango de tarjetas (<3, 3–5, >5)', points: '3 pts' },
  ];

  public readonly knockoutRows: ScoreRow[] = [
    { what: 'Quién pasa ganando en la prórroga', points: '6 pts', tier: 'PRO' },
    { what: 'Quién pasa en los penaltis', points: '6 pts', tier: 'PLATINUM' },
    { what: 'Acertar que hubo penaltis (ganador fallado)', points: '2 pts', tier: 'PLATINUM' },
  ];

  public readonly seasonRows: ScoreRow[] = [
    { what: 'Campeón de la temporada', points: '30 pts' },
    { what: 'Subcampeón', points: '20 pts', tier: 'PRO' },
    { what: 'Tercer clasificado', points: '15 pts', tier: 'PRO' },
    { what: 'Pichichi (máximo goleador)', points: '20 pts' },
    { what: 'Máximo asistente', points: '10 pts', tier: 'PRO' },
    { what: 'Cada equipo de Europa League acertado', points: '10 pts', tier: 'PRO' },
    { what: 'Equipo de Conference acertado', points: '10 pts', tier: 'PRO' },
    { what: 'Cada equipo del descenso acertado', points: '10 pts', tier: 'PRO' },
    { what: 'Primer entrenador destituido (equipo)', points: '15 pts', tier: 'PRO' },
    { what: 'MVP del mes (cada mes)', points: '8 pts', tier: 'PRO' },
    { what: 'Tabla final: cada posición exacta', points: '5 pts', tier: 'PLATINUM' },
  ];

  public ngOnInit(): void {
    this.title.setTitle('Reglas y sistema de puntuación de la porra de LaLiga y Champions | Sabios');
    this.meta.updateTag({
      name: 'description',
      content:
        'Sistema de puntuación de la porra de LaLiga 2026/27 y Champions: marcador exacto 5 pts, ' +
        'campeón 30 pts, Pichichi 20 pts, goleador por posición, joker ×2, tramos y SabiCoins. ' +
        'Reglas completas, niveles y desempates.',
    });
  }
}
