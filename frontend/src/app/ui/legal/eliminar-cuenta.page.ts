import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { RouterLink } from '@angular/router';
import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { PlatformService } from '@domain/service/platform/platform.service';

/**
 * Página PÚBLICA de borrado de cuenta. Google Play exige una URL accesible
 * sin login donde el usuario pueda ejercer (o solicitar) la eliminación;
 * esta ruta se declara en el formulario Data Safety de la consola.
 */
@Component({
  selector: 'app-eliminar-cuenta-page',
  standalone: true,
  imports: [CommonModule, IonicModule, RouterLink, SabiosHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-sabios-header title="Eliminar cuenta" [backHref]="backHref" [transparent]="false"></app-sabios-header>
    <ion-content class="ion-padding">
      <div class="max-w-2xl mx-auto py-6 text-sabios-primary text-sm leading-relaxed">

        <h1 class="font-display text-2xl font-extrabold mb-6">Cómo eliminar tu cuenta de Sabios</h1>

        <p class="mb-6">
          Puedes eliminar tu cuenta y tus datos personales en cualquier momento, por cualquiera
          de estas dos vías. La eliminación es <strong>inmediata e irreversible</strong>.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">Opción 1 — Desde la app (recomendada)</h2>
        <ol class="list-decimal pl-5 space-y-1 mb-4">
          <li>Abre Sabios e inicia sesión.</li>
          <li>Ve a la pestaña <strong>"Yo"</strong>.</li>
          <li>Baja hasta la sección <strong>Cuenta</strong> y pulsa <strong>"Borrar cuenta"</strong>.</li>
          <li>Confirma. La cuenta se anonimiza al instante y se cierra la sesión.</li>
        </ol>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">Opción 2 — Por email</h2>
        <p class="mb-4">
          Escribe a <strong>contacto&#64;sabiosporra.com</strong> desde el email con el que te
          registraste, con el asunto "Eliminar cuenta". Procesaremos la solicitud en un máximo
          de 30 días (normalmente el mismo día) y te confirmaremos por email.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">Qué se elimina y qué se conserva</h2>
        <ul class="list-disc pl-5 space-y-1 mb-4">
          <li><strong>Se elimina/anonimiza de forma irreversible</strong>: tu email, nombre visible,
            contraseña, foto de perfil, tokens de dispositivo (push) y cualquier dato que te identifique.
            Pasas a figurar como "Usuario eliminado".</li>
          <li><strong>Se conserva sin identificarte</strong>: las predicciones y puntuaciones dentro de las
            ligas (como datos estadísticos anónimos, para no romper las clasificaciones del resto de
            jugadores) y los registros contables de compras que la ley nos obliga a guardar.</li>
          <li>El saldo de SabiCoins se pierde al eliminar la cuenta y no es reembolsable.</li>
          <li>Si eras el único administrador de una liga, la liga se transfiere a otro miembro o se elimina.</li>
        </ul>

        <p class="mb-4">
          Más detalles en la
          <a routerLink="/privacy" class="text-sabios-accent underline">Política de Privacidad</a>
          (secciones 7 y 8). Para cualquier duda:
          <strong>contacto&#64;sabiosporra.com</strong>.
        </p>

        <div class="mt-10 pt-6 border-t border-slate-200 text-center text-sabios-muted text-xs">
          <p>Sabios — La porra de fútbol entre amigos</p>
          <p class="mt-1">Contacto: contacto&#64;sabiosporra.com</p>
        </div>
      </div>
    </ion-content>
  `,
  styles: [`
    ion-content { --background: #fff; }
    :host-context(.dark) ion-content { --background: #0f172a; }
    :host-context(.dark) .text-sabios-primary { color: #e2e8f0; }
  `],
})
export class EliminarCuentaPage {
  private readonly platform = inject(PlatformService);
  /** En nativo estas páginas se abren desde Ajustes — volver a /landing
   *  sacaría al usuario del contexto de la app. */
  protected readonly backHref = this.platform.isNative ? '/home/me' : '/landing';
}
