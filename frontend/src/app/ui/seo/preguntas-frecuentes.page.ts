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
          Preguntas frecuentes sobre Sabios y la porra del Mundial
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
      q: '¿Qué es una porra del Mundial?',
      a:
        'Una porra (o quiniela) es un juego entre amigos en el que cada participante predice los resultados ' +
        'de los partidos y de la competición. Quien más acierta, gana. En Sabios todo es digital: las ' +
        'predicciones, la puntuación y el ranking se gestionan solos dentro de la app.',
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
        'El marcador exacto de cada partido, el primero y segundo de cada grupo, el campeón, los finalistas y ' +
        'el Pichichi. En PRO y PLATINUM se añaden semifinalistas, MVP, equipo revelación, total de goles y el ' +
        'marcador de la final, entre otras. Consulta el ' +
        '<a href="/reglas-puntuacion" class="text-sabios-accent underline">sistema de puntuación</a>.',
    },
    {
      q: '¿Cuándo se cierran las predicciones?',
      a:
        'Cada predicción se bloquea en su hora de cierre: el marcador de un partido, en el pitido inicial; las ' +
        'predicciones de torneo (campeón, Pichichi…), al arrancar el Mundial. Una vez cerradas no se pueden ' +
        'modificar, para garantizar el juego limpio.',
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
        'Los datos del Mundial (equipos, partidos y resultados) provienen de football-data.org, que utiliza ' +
        'datos oficiales de la FIFA. Se actualizan automáticamente cada pocos minutos durante el torneo.',
    },
    {
      q: '¿Qué diferencia hay entre FREE, PRO y PLATINUM?',
      a:
        'FREE es gratis, hasta 5 miembros y con anuncios. PRO (€10) amplía a 10 miembros, quita los anuncios y ' +
        'añade joker y predicciones avanzadas. PLATINUM (€15) deja los miembros ilimitados y desbloquea el ' +
        'marcador de la final y el total de goles. El pago es único y por liga.',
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
        'Sí. Si tienes cualquier problema con un pago, escríbenos a contacto@sabiosporra.com y lo resolvemos. ' +
        'Encontrarás más detalles en la página de <a href="/contact" class="text-sabios-accent underline">contacto</a>.',
    },
    {
      q: '¿Necesito instalar una app?',
      a:
        'Sabios funciona desde el navegador y también se puede instalar en tu móvil como aplicación (PWA) para ' +
        'tenerla a mano en la pantalla de inicio. No ocupa apenas espacio.',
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
    this.title.setTitle('Preguntas frecuentes — Porra del Mundial 2026 | Sabios');
    this.meta.updateTag({
      name: 'description',
      content:
        'Preguntas frecuentes sobre Sabios: cómo funciona la porra del Mundial 2026, si es gratis, niveles ' +
        'FREE/PRO/PLATINUM, pagos, privacidad y juego limpio. Resolvemos todas tus dudas.',
    });
  }
}
