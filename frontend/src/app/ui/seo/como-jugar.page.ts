import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { Meta, Title } from '@angular/platform-browser';

import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { ContentFooterComponent } from './content-footer.component';

/**
 * Public SEO/content page: "Cómo jugar a la porra del Mundial 2026".
 *
 * Long-form, original Spanish content rendered statically (no @if guards, no
 * i18n keys) so the full text is in the DOM for crawlers and the AdSense
 * reviewer. Light, readable, ad-friendly layout — mirrors the about/contact
 * pages.
 */
@Component({
  selector: 'app-como-jugar-page',
  standalone: true,
  imports: [CommonModule, RouterLink, IonicModule, SabiosHeaderComponent, ContentFooterComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-sabios-header title="Cómo jugar" backHref="/" [transparent]="false"></app-sabios-header>
    <ion-content class="ion-padding">
      <article class="max-w-2xl mx-auto py-6 text-sabios-primary text-sm leading-relaxed">

        <h1 class="font-display text-2xl font-extrabold mb-2">
          Cómo jugar a la porra del Mundial 2026 con tus amigos
        </h1>
        <p class="text-sabios-muted mb-6">
          Guía completa para organizar tu peña, hacer tus predicciones y subir al ranking.
        </p>

        <p class="mb-4">
          Una <strong>porra del Mundial</strong> (también llamada quiniela o sweepstake) es la forma
          más divertida de vivir la Copa del Mundo: tú y tu grupo de amigos predecís los resultados de
          los partidos y de la competición, y quien más acierta gana. En <strong>Sabios</strong> todo
          ocurre dentro de la app: las predicciones se bloquean automáticamente al empezar cada partido,
          los puntos se calculan solos con cada gol y el ranking se actualiza en vivo. No hay papeles,
          ni hojas de cálculo, ni discusiones sobre quién apuntó qué.
        </p>
        <p class="mb-6">
          A continuación te explicamos, paso a paso, cómo montar tu porra y empezar a competir en
          menos de cinco minutos.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">1. Crea tu cuenta gratis</h2>
        <p class="mb-4">
          Regístrate con tu email y elige un nombre para que tu peña te reconozca en el ranking.
          La cuenta es gratuita y no necesitas tarjeta. Sabios no es una casa de apuestas: aquí no se
          juega con dinero real, solo con tu olfato futbolero.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">2. Abre una liga e invita a tu peña</h2>
        <p class="mb-4">
          Crea una <strong>liga privada</strong>, ponle nombre y comparte el <strong>código de invitación</strong>
          de 6 caracteres por WhatsApp. Cualquiera con el código entra al instante. Tú eres el
          administrador: controlas quién participa y, si quieres, personalizas el escudo, el color y el lema
          de tu peña.
        </p>
        <p class="mb-4">
          La liga gratuita admite hasta <strong>5 miembros</strong>. Si tu grupo es más grande, puedes
          ampliarla con un pago único por liga (no por persona): la liga <strong>PRO</strong> sube el
          aforo a 10 miembros y la <strong>PLATINUM</strong> lo deja ilimitado, además de desbloquear
          predicciones avanzadas. Tienes el detalle en
          <a routerLink="/reglas-puntuacion" class="text-sabios-accent underline">reglas y puntuación</a>.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">3. Haz tus predicciones</h2>
        <p class="mb-4">
          Aquí es donde se gana el campeonato. En Sabios no predices solo el marcador de cada partido:
          puedes apostar por el conjunto del torneo. Estas son las predicciones disponibles:
        </p>
        <ul class="list-disc pl-5 space-y-2 mb-4">
          <li><strong>Marcador exacto</strong> de cada partido de la fase de grupos.</li>
          <li><strong>Primero y segundo de cada grupo</strong> (las 12 llaves de A a L).</li>
          <li><strong>Campeón del Mundial</strong> y <strong>finalistas</strong>.</li>
          <li><strong>Pichichi</strong> (máximo goleador) y el equipo del Pichichi.</li>
          <li>Predicciones avanzadas en PRO/PLATINUM: <strong>semifinalistas</strong>, equipo revelación,
              MVP, portero menos goleado, total de goles del torneo y marcador exacto de la final.</li>
        </ul>
        <p class="mb-4">
          Puedes editar cada predicción tantas veces como quieras… hasta que llega su hora de cierre.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">4. Las predicciones se bloquean solas</h2>
        <p class="mb-4">
          Cada predicción tiene una <strong>hora de cierre</strong>: la del marcador de un partido se
          bloquea en el pitido inicial, y las del torneo (campeón, Pichichi…) al arrancar el Mundial.
          A partir de ahí ya no se puede tocar. Es la garantía de juego limpio: nadie predice con el
          partido empezado. Te avisamos con una notificación antes de que se cierre cada jornada para
          que no se te escape ninguna.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">5. Los puntos y el ranking, en automático</h2>
        <p class="mb-4">
          Conforme se juegan los partidos, Sabios recibe los resultados oficiales y calcula los puntos
          de cada predicción al instante. No hay que sumar nada a mano: el
          <strong>ranking de tu liga se actualiza en vivo</strong> con cada gol y verás cómo subes o
          bajas posiciones en tiempo real. Acertar un marcador exacto vale más que acertar solo el
          ganador, y las predicciones grandes —campeón, Pichichi— reparten los puntos decisivos.
          Consulta el desglose completo en
          <a routerLink="/reglas-puntuacion" class="text-sabios-accent underline">el sistema de puntuación</a>.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">Consejos para ganar tu porra</h2>
        <ul class="list-disc pl-5 space-y-2 mb-4">
          <li><strong>No te juegues todo al favorito.</strong> Clavar un marcador exacto difícil te
              distancia del resto más que acertar lo que adivina todo el mundo.</li>
          <li><strong>Mira los grupos antes de predecir.</strong> Repasa los
              <a routerLink="/mundial/grupos" class="text-sabios-accent underline">12 grupos del Mundial 2026</a>
              y el <a routerLink="/mundial/calendario" class="text-sabios-accent underline">calendario</a>
              para detectar partidos trampa.</li>
          <li><strong>En PRO, usa el joker.</strong> El comodín multiplica ×2 los puntos de una predicción
              por jornada: guárdalo para el partido en el que más confíes.</li>
          <li><strong>Acuerda el premio con tu peña.</strong> Una cena, una camiseta o derechos de presumir
              hasta 2030: el premio lo decidís vosotros, no la app.</li>
        </ul>

        <div class="mt-8 p-4 rounded-xl bg-sabios-bg">
          <p class="font-bold mb-1">¿Lista la peña?</p>
          <p class="text-sabios-muted">
            Crea tu liga gratis y comparte el código. En cinco minutos estáis compitiendo.
          </p>
        </div>

        <app-content-footer current="como-jugar"></app-content-footer>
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
export class ComoJugarPage implements OnInit {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);

  public ngOnInit(): void {
    this.title.setTitle('Cómo jugar a la porra del Mundial 2026 — Guía paso a paso | Sabios');
    this.meta.updateTag({
      name: 'description',
      content:
        'Aprende a organizar tu porra del Mundial 2026 con amigos: crear liga, invitar a tu peña, ' +
        'tipos de predicción, horas de cierre y cómo se calcula el ranking en vivo. Guía completa y gratis.',
    });
  }
}
