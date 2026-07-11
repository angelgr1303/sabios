import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { PlatformService } from '@domain/service/platform/platform.service';

@Component({
  selector: 'app-contact-page',
  standalone: true,
  imports: [CommonModule, IonicModule, SabiosHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-sabios-header title="Contacto" [backHref]="backHref" [transparent]="false"></app-sabios-header>
    <ion-content class="ion-padding">
      <div class="max-w-2xl mx-auto py-6 text-sabios-primary text-sm leading-relaxed">

        <h1 class="font-display text-2xl font-extrabold mb-6">Contacto</h1>

        <p class="mb-6">
          Si tienes dudas, sugerencias o necesitas ayuda con tu cuenta, estamos encantados
          de escucharte. Respondemos en menos de 24 horas.
        </p>

        <div class="space-y-4">
          <div class="p-5 rounded-2xl bg-sabios-bg">
            <div class="flex items-center gap-3 mb-2">
              <span class="text-2xl">📧</span>
              <h2 class="font-display text-lg font-bold">Email general</h2>
            </div>
            <p>Para cualquier consulta sobre la app, tu cuenta o tus ligas:</p>
            <a href="mailto:contacto@sabiosporra.com"
               class="inline-block mt-2 font-bold text-sabios-accent underline">contacto&#64;sabiosporra.com</a>
          </div>

          <div class="p-5 rounded-2xl bg-sabios-bg">
            <div class="flex items-center gap-3 mb-2">
              <span class="text-2xl">🔒</span>
              <h2 class="font-display text-lg font-bold">Privacidad y datos</h2>
            </div>
            <p>Solicitudes de acceso, rectificación o eliminación de datos personales (RGPD):</p>
            <a href="mailto:contacto@sabiosporra.com"
               class="inline-block mt-2 font-bold text-sabios-accent underline">contacto&#64;sabiosporra.com</a>
          </div>

          <div class="p-5 rounded-2xl bg-sabios-bg">
            <div class="flex items-center gap-3 mb-2">
              <span class="text-2xl">💳</span>
              <h2 class="font-display text-lg font-bold">Pagos y facturación</h2>
            </div>
            <p>Problemas con un pago, solicitudes de reembolso o preguntas sobre Liga PRO/PLATINUM:</p>
            <a href="mailto:contacto@sabiosporra.com"
               class="inline-block mt-2 font-bold text-sabios-accent underline">contacto&#64;sabiosporra.com</a>
          </div>
        </div>

        <div class="mt-8 p-5 rounded-2xl bg-sabios-bg">
          <h2 class="font-display text-lg font-bold mb-2">Datos del responsable</h2>
          <ul class="space-y-1 text-sabios-muted">
            <li><strong class="text-sabios-primary">Responsable</strong>: Angel Garcia</li>
            <li><strong class="text-sabios-primary">Domicilio fiscal</strong>: España</li>
            <li><strong class="text-sabios-primary">Sitio web</strong>: <a href="https://sabiosporra.com" class="text-sabios-accent underline">sabiosporra.com</a></li>
          </ul>
        </div>

      </div>
    </ion-content>
  `,
})
export class ContactPage {
  private readonly platform = inject(PlatformService);
  /** En nativo estas páginas se abren desde Ajustes — volver a /landing
   *  sacaría al usuario del contexto de la app. */
  protected readonly backHref = this.platform.isNative ? '/home/me' : '/landing';
}
