import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { SabiosHeaderComponent } from '@app/ui/shared/components/sabios-header.component';
import { PlatformService } from '@domain/service/platform/platform.service';

@Component({
  selector: 'app-privacy-page',
  standalone: true,
  imports: [CommonModule, IonicModule, SabiosHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-sabios-header title="Privacidad" [backHref]="backHref" [transparent]="false"></app-sabios-header>
    <ion-content class="ion-padding">
      <div class="max-w-2xl mx-auto py-6 text-sabios-primary text-sm leading-relaxed">

        <h1 class="font-display text-2xl font-extrabold mb-6">Política de Privacidad</h1>
        <p class="text-sabios-muted mb-4">Última actualización: 20 de julio de 2026</p>

        <p class="mb-4">
          <strong>Sabios</strong> ("la App") es un servicio de entretenimiento que permite a los usuarios
          crear porras de fútbol entre amigos. La App es operada por Angel Garcia
          (en adelante, "nosotros" o "el Responsable"), con domicilio fiscal en España.
          Email de contacto: <strong>contacto&#64;sabiosporra.com</strong>.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">1. Datos que recogemos</h2>
        <ul class="list-disc pl-5 space-y-1 mb-4">
          <li><strong>Cuenta</strong>: email, nombre visible (display name), contraseña (almacenada con hash BCrypt, nunca en texto plano).</li>
          <li><strong>Foto de perfil</strong>: si decides subirla (opcional, solo PRO/PLATINUM).</li>
          <li><strong>Predicciones y puntuaciones</strong>: tus apuestas dentro de las ligas y los puntos resultantes.</li>
          <li><strong>Datos técnicos</strong>: dirección IP en los registros de auditoría (login, registro) para seguridad. Tipo de dispositivo y navegador vía cabeceras HTTP estándar.</li>
          <li><strong>Notificaciones push</strong>: si las activas, almacenamos el endpoint de tu navegador (VAPID) o, en la app de iOS/Android, el token de dispositivo (APNs/FCM) para poder enviarte avisos.</li>
          <li><strong>Compras</strong>: registro de tus compras (plan de liga, packs de SabiCoins) sin datos de tarjeta — ver sección 5.</li>
        </ul>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">2. Base legal</h2>
        <ul class="list-disc pl-5 space-y-1 mb-4">
          <li><strong>Ejecución del contrato</strong> (art. 6.1.b RGPD): necesitamos tu email y nombre para crear tu cuenta y gestionar las ligas.</li>
          <li><strong>Interés legítimo</strong> (art. 6.1.f): registros de auditoría y seguridad (IP, intentos de login fallidos) para proteger el servicio.</li>
          <li><strong>Consentimiento</strong> (art. 6.1.a): notificaciones push y cookies publicitarias (Google AdSense). Puedes retirar tu consentimiento en cualquier momento desde la sección "Yo" de la App.</li>
        </ul>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">3. Cookies y publicidad</h2>
        <p class="mb-2">
          En la web utilizamos <strong>Google AdSense</strong> y en las apps de iOS/Android
          <strong>Google AdMob</strong> para mostrar anuncios a usuarios del plan gratuito.
          Google puede usar cookies o identificadores de publicidad del dispositivo para
          personalizar los anuncios. Puedes gestionar tu consentimiento en el aviso que aparece
          la primera vez (CMP de Google, conforme al art. 22 LSSI y la Directiva ePrivacy);
          en iOS, además, la app solo usa el identificador de publicidad si lo autorizas en el
          aviso de App Tracking Transparency del sistema.
        </p>
        <p class="mb-4">
          Más información sobre cómo Google usa los datos:
          <a href="https://policies.google.com/technologies/ads" target="_blank" rel="noopener"
             class="text-sabios-accent underline">Política de publicidad de Google</a>.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">4. Comunicaciones por email</h2>
        <p class="mb-4">
          Utilizamos <strong>Brevo</strong> (antes Sendinblue) como proveedor de correo transaccional.
          Te enviaremos emails únicamente para: verificación de cuenta, restablecimiento de contraseña,
          y notificaciones de actividad en tus ligas (si las tienes activadas). No enviamos newsletters
          ni correos comerciales a terceros. Puedes desactivar las notificaciones por email desde "Yo" → "Notificaciones email".
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">5. Pagos</h2>
        <p class="mb-4">
          Los pagos web (ligas PRO y PLATINUM) se procesan a través de <strong>Stripe</strong>.
          Las compras dentro de la app (packs de SabiCoins) se procesan a través del
          <strong>App Store</strong> o <strong>Google Play</strong>, con
          <strong>RevenueCat</strong> como plataforma de validación de recibos.
          Nosotros <strong>no almacenamos</strong> datos de tarjeta de crédito ni información bancaria.
          Cada procesador opera bajo su propia política de privacidad:
          <a href="https://stripe.com/privacy" target="_blank" rel="noopener"
             class="text-sabios-accent underline">Stripe</a> ·
          <a href="https://www.revenuecat.com/privacy" target="_blank" rel="noopener"
             class="text-sabios-accent underline">RevenueCat</a>.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">6. Dónde se almacenan tus datos</h2>
        <p class="mb-4">
          Los datos se alojan en un servidor <strong>Hetzner</strong> ubicado en Falkenstein, Alemania
          (Unión Europea). Las comunicaciones están cifradas con TLS 1.2/1.3. El frontend se sirve
          desde <strong>Cloudflare</strong> (red global con nodos en la UE). Todos los proveedores
          cumplen con el RGPD.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">7. Retención de datos</h2>
        <ul class="list-disc pl-5 space-y-1 mb-4">
          <li><strong>Cuenta activa</strong>: mientras mantengas tu cuenta abierta.</li>
          <li><strong>Auditoría (IPs, logins)</strong>: 12 meses máximo.</li>
          <li><strong>Cuenta eliminada</strong>: los datos personales se anonimizan de forma irreversible ("Usuario eliminado"). Las predicciones quedan como datos estadísticos sin identificar.</li>
        </ul>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">8. Tus derechos (RGPD)</h2>
        <p class="mb-2">Tienes derecho a:</p>
        <ul class="list-disc pl-5 space-y-1 mb-4">
          <li><strong>Acceso</strong>: ver qué datos tenemos sobre ti.</li>
          <li><strong>Rectificación</strong>: corregir tu nombre o email desde la App.</li>
          <li><strong>Supresión</strong>: borrar tu cuenta desde "Yo" → "Eliminar cuenta". La anonimización es inmediata e irreversible.</li>
          <li><strong>Portabilidad</strong>: solicitar una copia de tus datos en formato JSON.</li>
          <li><strong>Oposición / Limitación</strong>: contacta con nosotros.</li>
          <li><strong>Retirada del consentimiento</strong>: desactiva cookies publicitarias o notificaciones push en cualquier momento.</li>
        </ul>
        <p class="mb-4">
          Para ejercer cualquier derecho, escribe a
          <strong>contacto&#64;sabiosporra.com</strong>.
          Responderemos en un plazo máximo de 30 días. Si no quedas satisfecho, puedes presentar
          una reclamación ante la
          <a href="https://www.aepd.es" target="_blank" rel="noopener"
             class="text-sabios-accent underline">Agencia Española de Protección de Datos (AEPD)</a>.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">9. Menores</h2>
        <p class="mb-4">
          Sabios no está dirigido a menores de 14 años. No recopilamos intencionadamente datos
          de menores. Si eres padre/tutor y crees que tu hijo se ha registrado, contacta con
          nosotros y eliminaremos la cuenta.
        </p>

        <h2 class="font-display text-lg font-bold mt-8 mb-3">10. Cambios en esta política</h2>
        <p class="mb-4">
          Podemos actualizar esta política para reflejar cambios en el servicio o en la legislación.
          La fecha de "última actualización" indicará cuándo se modificó. Si los cambios son
          significativos, te avisaremos por email o mediante un aviso en la App.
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
export class PrivacyPage {
  private readonly platform = inject(PlatformService);
  /** En nativo estas páginas se abren desde Ajustes — volver a /landing
   *  sacaría al usuario del contexto de la app. */
  protected readonly backHref = this.platform.isNative ? '/home/me' : '/landing';
}
