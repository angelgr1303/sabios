import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { Meta, Title } from '@angular/platform-browser';

import { Router } from '@domain/ionic/router';
import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { ContentFooterComponent } from './content-footer.component';

interface Faq {
  q: string;
  /** Plain-text answer; rendered with [innerHTML] to allow internal links. */
  a: string;
}

/**
 * Public SEO/content page: "Preguntas frecuentes".
 *
 * All Q&As rendered open (no <details> collapse) so the full text is visible
 * to the reviewer and present in the DOM for crawlers.
 */
@Component({
  selector: 'app-preguntas-frecuentes-page',
  standalone: true,
  imports: [CommonModule, RouterLink, IonicModule, SabiosHeaderComponent, ContentFooterComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-sabios-header title="Preguntas frecuentes" backHref="/" [transparent]="false"></app-sabios-header>
    <ion-content class="ion-padding">
      <article class="max-w-2xl mx-auto py-6 text-sabios-primary text-sm leading-relaxed">

        <h1 class="font-display text-2xl font-extrabold mb-2">
          Preguntas frecuentes sobre Sabios y la porra de LaLiga
        </h1>
        <p class="text-sabios-muted mb-6">
          Todo lo que necesitas saber para jugar con tranquilidad.
        </p>

        <div class="space-y-6" (click)="onContentClick($event)">
          <section *ngFor="let f of faqs">
            <h2 class="font-display text-base font-bold mb-1">{{ f.q }}</h2>
            <p class="opacity-90" [innerHTML]="f.a"></p>
          </section>
        </div>

        <div class="mt-8 p-4 rounded-xl bg-sabios-bg">
          <p class="font-bold mb-1">¿No has encontrado tu respuesta?</p>
          <p class="text-sabios-muted">
            Escríbenos a
            <a href="mailto:contacto@sabiosporra.com" class="text-sabios-accent underline">contacto&#64;sabiosporra.com</a>
            o visita la página de
            <a routerLink="/contact" class="text-sabios-accent underline">contacto</a>.
            Respondemos en menos de 24 horas.
          </p>
        </div>

        <app-content-footer current="faq"></app-content-footer>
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
export class PreguntasFrecuentesPage implements OnInit {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly router = inject(Router);

  /**
   * Links inside answers are injected via [innerHTML], so Angular's routerLink
   * directive can't bind to them — they're rendered as plain <a href="/…">.
   * Intercept clicks on those internal links and route via the SPA router
   * instead of triggering a full page reload. External/mailto links fall
   * through to default browser handling.
   */
  public onContentClick(event: MouseEvent): void {
    const anchor = (event.target as HTMLElement | null)?.closest('a');
    if (!anchor) return;
    const href = anchor.getAttribute('href');
    if (href && href.startsWith('/')) {
      event.preventDefault();
      void this.router.navigateByUrl(href);
    }
  }

  public readonly faqs: Faq[] = [
    {
      q: '¿Qué es una porra de fútbol?',
      a:
        'Una porra (o quiniela) es un juego entre amigos en el que cada participante predice los resultados ' +
        'de los partidos y de la competición — en Sabios, LaLiga y la Champions. Quien más acierta, gana. ' +
        'Todo es digital: las predicciones, la puntuación y el ranking se gestionan solos dentro de la app.',
    },
    {
      q: '¿Sabios es una casa de apuestas? ¿Se juega con dinero real?',
      a:
        'No. Sabios <strong>no es una casa de apuestas</strong> y no se apuesta dinero real. Es una app de ' +
        'entretenimiento entre amigos. El "premio" de tu porra —una cena, una camiseta, derechos de presumir— ' +
        'lo decide tu peña fuera de la app; nosotros no gestionamos premios ni apuestas.',
    },
    {
      q: '¿Es gratis?',
      a:
        'Sí. Crear tu cuenta y montar una liga de hasta 5 miembros es totalmente gratis, sin tarjeta. Solo ' +
        'pagas si quieres ampliar el aforo o desbloquear funciones avanzadas con las ligas PRO o PLATINUM.',
    },
    {
      q: '¿Cómo creo una liga e invito a mis amigos?',
      a:
        'Desde la app, crea una liga, ponle nombre y comparte el código de invitación de 6 caracteres por ' +
        'WhatsApp. Quien tenga el código entra al instante. Lo tienes detallado en ' +
        '<a href="/como-jugar" class="text-sabios-accent underline">cómo jugar</a>.',
    },
    {
      q: '¿Cuántas personas pueden jugar en una liga?',
      a:
        'La liga gratuita admite hasta 5 miembros, la PRO hasta 10 y la PLATINUM no tiene límite. El aforo ' +
        'lo amplía un pago único por liga, no por persona.',
    },
    {
      q: '¿Qué puedo predecir?',
      a:
        'El marcador exacto de cada partido de la jornada y, a nivel de temporada, el campeón y el Pichichi. ' +
        'En PRO y PLATINUM se añaden el podio, los puestos de Europa, el descenso, el primer entrenador ' +
        'destituido, el MVP del mes y los picks de partido (goleador, asistente, MVP, tarjetas), entre otras. ' +
        'Consulta el ' +
        '<a href="/reglas-puntuacion" class="text-sabios-accent underline">sistema de puntuación</a>.',
    },
    {
      q: '¿Cuándo se cierran las predicciones?',
      a:
        'Cada predicción se bloquea en su hora de cierre: los marcadores de una jornada, cuando arranca su ' +
        'primer partido; las predicciones de temporada (campeón, Pichichi…), al arrancar la competición; y el ' +
        'MVP del mes, con el primer partido de ese mes. Una vez cerradas no se pueden modificar, para ' +
        'garantizar el juego limpio — aunque con SabiCoins existen potenciadores para cambiar un pick.',
    },
    {
      q: '¿Cómo se calculan los puntos?',
      a:
        'De forma automática. Sabios recibe los resultados oficiales y puntúa cada predicción al instante. ' +
        'El sistema es ponderado: acertar el marcador exacto vale más que acertar solo el ganador. Tienes la ' +
        'tabla completa en <a href="/reglas-puntuacion" class="text-sabios-accent underline">reglas y puntuación</a>.',
    },
    {
      q: '¿De dónde salen los resultados de los partidos?',
      a:
        'Los datos de LaLiga y de la Champions (equipos, calendario y resultados) provienen de ' +
        'football-data.org. Se actualizan automáticamente cada pocos minutos mientras hay partidos.',
    },
    {
      q: '¿Qué diferencia hay entre FREE, PRO y PLATINUM?',
      a:
        'FREE es gratis, hasta 5 miembros y con anuncios. PRO (9,99 €) amplía a 10 miembros, quita los anuncios y ' +
        'añade joker y predicciones de temporada avanzadas. PLATINUM (14,99 €) deja los miembros ilimitados y ' +
        'desbloquea los picks de partido y la tabla final completa. El pago es único, por liga y por temporada.',
    },
    {
      q: '¿Cómo se realiza el pago? ¿Es seguro?',
      a:
        'El pago se gestiona a través de Stripe, una de las plataformas de pago más seguras del mundo. Sabios ' +
        'no almacena los datos de tu tarjeta en ningún momento.',
    },
    {
      q: '¿Puedo pedir un reembolso?',
      a:
        'Si tienes cualquier problema con un pago web, escríbenos a contacto@sabiosporra.com y lo resolvemos. ' +
        'Las compras hechas dentro de la app (packs de SabiCoins) se gestionan además con las políticas de ' +
        'reembolso del App Store o de Google Play. Más detalles en la página de ' +
        '<a href="/contact" class="text-sabios-accent underline">contacto</a>.',
    },
    {
      q: '¿Necesito instalar una app?',
      a:
        'Sí: Sabios es una app para iPhone y Android, disponible en el App Store y en Google Play. La web te ' +
        'sirve para conocer el juego y consultar contenidos; la porra completa (predicciones, SabiCoins, ' +
        'notificaciones) vive en la app.',
    },
    {
      q: '¿Qué son los SabiCoins?',
      a:
        'La moneda virtual de Sabios. Se gana jugando (aciertos, rachas, podios de jornada) y se gasta en ' +
        'potenciadores: escudo, sabotaje, doble o nada, espía o cambiar un pick fuera de plazo. No tienen ' +
        'valor monetario ni se pueden canjear por dinero: son parte del juego.',
    },
    {
      q: '¿Puedo jugar LaLiga y la Champions a la vez?',
      a:
        'Sí. Cada liga de amigos se crea para una competición concreta (LaLiga o Champions), y puedes ' +
        'participar en tantas ligas como quieras — por ejemplo, una porra de LaLiga con tu peña y otra de ' +
        'Champions con los del trabajo.',
    },
    {
      q: '¿Qué pasa cuando acaba la temporada?',
      a:
        'La liga no se borra: queda archivada en modo consulta, con su clasificación final, la gráfica y el ' +
        'histórico de predicciones de todos los miembros. Para jugar la temporada siguiente se crea una liga ' +
        'nueva.',
    },
    {
      q: 'Jugué la porra del Mundial con Sabios, ¿me sirve la misma cuenta?',
      a:
        'Sí. Tu cuenta es la misma: entra en la app con tu email y contraseña (o con tu cuenta de Google) y ' +
        'encontrarás tu liga del Mundial archivada con todo su histórico, lista para presumir de palmarés. ' +
        'Y desde ahí, a por la porra de LaLiga.',
    },
    {
      q: '¿Qué pasa con mis datos personales?',
      a:
        'Solo usamos los datos imprescindibles para que la app funcione y cumplimos el RGPD. Puedes solicitar ' +
        'acceso, rectificación o eliminación de tus datos cuando quieras. Lee nuestra ' +
        '<a href="/privacy" class="text-sabios-accent underline">política de privacidad</a>.',
    },
    {
      q: '¿Quién está detrás de Sabios?',
      a:
        'Es un proyecto independiente desarrollado en España por aficionados al fútbol y la tecnología. ' +
        'Conoce más en <a href="/about" class="text-sabios-accent underline">sobre nosotros</a>.',
    },
  ];

  public ngOnInit(): void {
    this.title.setTitle('Preguntas frecuentes — Porra de LaLiga y Champions | Sabios');
    this.meta.updateTag({
      name: 'description',
      content:
        'Preguntas frecuentes sobre Sabios: cómo funciona la porra de LaLiga 2026/27 y de la Champions, si es ' +
        'gratis, niveles FREE/PRO/PLATINUM, SabiCoins, pagos, privacidad y juego limpio.',
    });
  }
}
