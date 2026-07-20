import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { RouterLink } from '@angular/router';
import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { PlatformService } from '@domain/service/platform/platform.service';

@Component({
  selector: 'app-terminos-page',
  standalone: true,
  imports: [CommonModule, IonicModule, RouterLink, SabiosHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-sabios-header title="Términos de uso" [backHref]="backHref" [transparent]="false"></app-sabios-header>
    <ion-content class="ion-padding">
      <div class="max-w-2xl mx-auto py-6 text-sabios-primary text-sm leading-relaxed">

        <h1 class="font-display text-2xl font-extrabold mb-6">Términos de uso</h1>
        <p class="text-sabios-muted mb-4">Última actualización: 20 de julio de 2026</p>

        <p class="mb-4">
          Estos términos regulan el uso de <strong>Sabios</strong> ("el Servicio"), una aplicación de
          entretenimiento para crear porras de fútbol entre amigos, operada por Angel Garcia
          ("nosotros"), con domicilio fiscal en España. Contacto:
          <strong>contacto&#64;sabiosporra.com</strong>. Al crear una cuenta aceptas estos términos.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">1. Qué es Sabios (y qué no es)</h2>
        <p class="mb-2">
          Sabios es un juego de predicciones deportivas <strong>entre amigos y sin dinero real en juego</strong>:
          se compite por puntos, clasificaciones y honor.
        </p>
        <ul class="list-disc pl-5 space-y-1 mb-4">
          <li>Sabios <strong>no es una casa de apuestas</strong> ni un servicio de juego con dinero real.</li>
          <li>El Servicio <strong>no gestiona premios en dinero</strong> ni bolsas de premios entre participantes.</li>
          <li>Los puntos, clasificaciones y SabiCoins <strong>no tienen valor monetario</strong> ni son canjeables por dinero.</li>
        </ul>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">2. Cuentas</h2>
        <ul class="list-disc pl-5 space-y-1 mb-4">
          <li>Necesitas una cuenta con un email válido. Eres responsable de mantener tu contraseña segura.</li>
          <li>Edad mínima: 14 años. Si detectamos cuentas de menores de esa edad, las eliminaremos.</li>
          <li>Puedes borrar tu cuenta en cualquier momento desde "Yo" → "Borrar cuenta" o siguiendo
            <a routerLink="/eliminar-cuenta" class="text-sabios-accent underline">estas instrucciones</a>.</li>
        </ul>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">3. Ligas de pago (PRO y PLATINUM)</h2>
        <ul class="list-disc pl-5 space-y-1 mb-4">
          <li>Crear una liga es gratis. Los planes PRO y PLATINUM desbloquean tipos de predicción y
            funciones extra para <strong>una liga concreta durante una temporada concreta</strong>: es un
            <strong>pago único por liga y por temporada</strong>, no una suscripción.</li>
          <li>Al terminar la temporada, la liga queda archivada en modo consulta (histórico visible);
            para jugar la temporada siguiente se crea una liga nueva.</li>
          <li>Los pagos web se procesan a través de Stripe. No almacenamos datos de tarjeta.</li>
          <li>Derecho de desistimiento: al comprar contenido digital de ejecución inmediata consientes
            su ejecución y aceptas que el desistimiento no aplica una vez activado el plan (art. 103.m
            del RDL 1/2007). Si algo ha ido mal con un pago, escríbenos y lo revisamos.</li>
        </ul>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">4. SabiCoins</h2>
        <ul class="list-disc pl-5 space-y-1 mb-4">
          <li>Los SabiCoins son una <strong>moneda virtual de entretenimiento</strong>: se ganan jugando y,
            opcionalmente, se pueden comprar en packs.</li>
          <li><strong>No tienen valor monetario</strong>, no son canjeables por dinero, no son transferibles
            entre usuarios y solo sirven dentro del Servicio (potenciadores, repeticiones de pick, etc.).</li>
          <li>Las compras dentro de la app se procesan a través del App Store o Google Play y se rigen
            también por sus condiciones. Los SabiCoins consumidos no son reembolsables, salvo lo que
            exija la ley o las políticas de esas plataformas.</li>
          <li>Si tu cuenta se elimina, el saldo de SabiCoins se pierde sin derecho a compensación.</li>
        </ul>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">5. Normas de conducta</h2>
        <ul class="list-disc pl-5 space-y-1 mb-4">
          <li>Nada de nombres, avatares o contenidos ofensivos, ilegales o que suplanten a terceros.</li>
          <li>Prohibido explotar errores, automatizar cuentas o manipular clasificaciones. Los potenciadores
            (sabotajes, escudos…) forman parte del juego <strong>solo</strong> a través de las mecánicas oficiales.</li>
          <li>Podemos suspender o eliminar cuentas que incumplan estas normas.</li>
        </ul>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">6. Datos de partidos y marcas</h2>
        <p class="mb-4">
          Los resultados y calendarios provienen de proveedores de datos deportivos y pueden contener
          errores o retrasos; las resoluciones de puntuación se basan en los datos disponibles en el
          momento de resolver. Sabios no está afiliado a LaLiga, UEFA, FIFA ni a ningún club; los
          nombres y escudos pertenecen a sus titulares y se usan con fines identificativos.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">7. Disponibilidad y cambios</h2>
        <p class="mb-4">
          Ofrecemos el Servicio "tal cual", sin garantía de disponibilidad continua. Podemos actualizar
          la app, las reglas de puntuación de futuras temporadas o estos términos; si el cambio es
          significativo, te avisaremos en la app o por email.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">8. Responsabilidad</h2>
        <p class="mb-4">
          En la medida en que la ley lo permita, nuestra responsabilidad se limita al importe pagado
          por la liga o los packs afectados. Nada en estos términos limita derechos que la legislación
          de consumo te reconozca de forma irrenunciable.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">9. Ley aplicable</h2>
        <p class="mb-4">
          Estos términos se rigen por la ley española. Cualquier disputa se someterá a los juzgados
          del domicilio del usuario cuando así lo disponga la normativa de consumo. Para usuarios de
          la app de iOS aplica además el EULA estándar de Apple
          (<a href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/" target="_blank"
              rel="noopener" class="text-sabios-accent underline">apple.com/legal/…/stdeula</a>)
          en lo que no contradiga estos términos.
        </p>

        <p class="mb-4">
          Consulta también nuestra
          <a routerLink="/privacy" class="text-sabios-accent underline">Política de Privacidad</a>.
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
export class TerminosPage {
  private readonly platform = inject(PlatformService);
  /** En nativo estas páginas se abren desde Ajustes — volver a /landing
   *  sacaría al usuario del contexto de la app. */
  protected readonly backHref = this.platform.isNative ? '/home/me' : '/landing';
}
