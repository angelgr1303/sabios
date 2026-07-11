import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { PlatformService } from '@domain/service/platform/platform.service';
import { ContentFooterComponent } from '@app/ui/seo/content-footer.component';

@Component({
  selector: 'app-about-page',
  standalone: true,
  imports: [CommonModule, IonicModule, SabiosHeaderComponent, ContentFooterComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-sabios-header title="Sobre nosotros" [backHref]="backHref" [transparent]="false"></app-sabios-header>
    <ion-content class="ion-padding">
      <div class="max-w-2xl mx-auto py-6 text-sabios-primary text-sm leading-relaxed">

        <h1 class="font-display text-2xl font-extrabold mb-6">Sobre Sabios</h1>

        <p class="mb-4">
          <strong>Sabios</strong> es una aplicación de entretenimiento creada para que grupos de amigos
          compitan prediciendo los resultados del fútbol. Sin apuestas con
          dinero real, sin casas de apuestas: solo tu conocimiento futbolero contra el de tu peña.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">Nuestra misión</h2>
        <p class="mb-4">
          Hacer que seguir el fútbol sea todavía más emocionante. Cada partido, cada gol,
          cada sorpresa se vive con más intensidad cuando tienes una predicción en juego.
          Sabios convierte a cada aficionado en un analista y a cada grupo de WhatsApp en
          una liga de predicciones.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">Cómo funciona</h2>
        <ul class="list-disc pl-5 space-y-2 mb-4">
          <li>Crea una cuenta gratuita en segundos.</li>
          <li>Abre una liga privada y comparte el código con tu grupo.</li>
          <li>Predice marcadores exactos, el campeón, el máximo goleador, semifinalistas y mucho más.</li>
          <li>Los puntos se calculan automáticamente con cada gol. El ranking se actualiza en vivo.</li>
        </ul>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">Quién está detrás</h2>
        <p class="mb-4">
          Sabios es un proyecto independiente desarrollado en España con pasión por el fútbol
          y la tecnología. No somos una casa de apuestas ni estamos afiliados a ninguna.
          El "premio" de tu porra lo decide tu peña: una cena, una camiseta, derechos de
          presumir... lo que queráis.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">Transparencia</h2>
        <ul class="list-disc pl-5 space-y-2 mb-4">
          <li><strong>Responsable</strong>: Angel Garcia, persona física con domicilio fiscal en España.</li>
          <li><strong>NIF</strong>: registrado en la Agencia Tributaria (modelo 037).</li>
          <li><strong>Datos de las competiciones</strong>: proporcionados por <a href="https://www.football-data.org" class="text-sabios-accent underline" target="_blank" rel="noopener">football-data.org</a>.</li>
          <li><strong>Pagos</strong>: gestionados de forma segura por <a href="https://stripe.com" class="text-sabios-accent underline" target="_blank" rel="noopener">Stripe</a>. No almacenamos datos de tarjeta.</li>
        </ul>

        <div class="mt-10 p-4 rounded-xl bg-sabios-bg text-center">
          <p class="font-bold">¿Tienes alguna pregunta?</p>
          <p class="text-sabios-muted mt-1">Escríbenos a <a href="mailto:contacto@sabiosporra.com" class="text-sabios-accent underline">contacto&#64;sabiosporra.com</a></p>
        </div>

        <app-content-footer></app-content-footer>
      </div>
    </ion-content>
  `,
})
export class AboutPage {
  private readonly platform = inject(PlatformService);
  /** En nativo estas páginas se abren desde Ajustes — volver a /landing
   *  sacaría al usuario del contexto de la app. */
  protected readonly backHref = this.platform.isNative ? '/home/me' : '/landing';
}
