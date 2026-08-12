import { Injectable, inject } from '@angular/core';
import { SocialLogin } from '@capgo/capacitor-social-login';
import { environment } from '@env/environment';
import { PlatformService } from '@domain/service/platform/platform.service';
import { GoogleAuthService } from '@domain/service/google/google-auth.service';

/** Resultado de un login con Apple: el JWT a verificar en el backend y el
 *  nombre visible (Apple solo lo entrega en la PRIMERA autorización). */
export interface AppleLoginResult {
  identityToken: string;
  displayName: string | null;
}

/**
 * Punto único de entrada para el login social (Google + Apple) en web y nativo.
 *
 * - **Web**: Google va por Google Identity Services ({@link GoogleAuthService});
 *   Apple no se ofrece (no hay Services ID configurado).
 * - **Nativo**: ambos van por `@capgo/capacitor-social-login` (SDK de Google y
 *   AuthenticationServices de Apple). GIS NO funciona dentro del WKWebView —
 *   Google bloquea OAuth en webviews embebidos (`disallowed_useragent`) — así
 *   que el plugin nativo es obligatorio, no una optimización.
 *
 * Disponibilidad gateada por configuración (ver {@link googleAvailable} /
 * {@link appleAvailable}): sin keys, los botones se ocultan y la app nunca
 * lanza un diálogo que vaya a fallar.
 */
@Injectable({ providedIn: 'root' })
export class SocialAuthService {
  private readonly platform = inject(PlatformService);
  private readonly webGoogle = inject(GoogleAuthService);
  private initialized = false;

  /** True si el botón "Continuar con Google" debe mostrarse en esta plataforma. */
  public googleAvailable(): boolean {
    // Gate maestro: OFF hasta completar la config OAuth (client id iOS +
    // URL scheme invertido en Info.plist, y huella SHA-1 del APK registrada
    // en Google Cloud para Android). Sin esto el botón falla al pulsarlo.
    if (!environment.googleLoginEnabled) return false;
    if (!environment.googleClientId) return false;
    if (this.platform.isIOS) return !!environment.googleIosClientId;
    return true;
  }

  /**
   * True si el botón "Continuar con Apple" debe mostrarse. Solo iOS nativo:
   * Apple lo exige allí cuando se ofrece otro login social, y en web/Android
   * requeriría un Services ID + redirect que no está configurado.
   */
  public appleAvailable(): boolean {
    return this.platform.isNative && this.platform.isIOS && environment.appleLoginEnabled;
  }

  /**
   * Abre el diálogo de Google y resuelve con el `id_token` listo para
   * `POST /auth/google`. En nativo el plugin usa el client id web como
   * `serverClientId`, de modo que el token llega con la MISMA audiencia que
   * valida el backend (`app.auth.google-client-id`) — sin cambios de servidor.
   */
  public async loginGoogle(): Promise<string> {
    if (!this.platform.isNative) {
      return this.webGoogle.prompt();
    }
    await this.ensureInitialized();
    const { result } = await SocialLogin.login({
      provider: 'google',
      options: { scopes: ['profile', 'email'] },
    });
    if (result.responseType !== 'online' || !result.idToken) {
      throw new Error('Google no devolvió credenciales.');
    }
    return result.idToken;
  }

  /**
   * Abre el diálogo nativo de Sign in with Apple y resuelve con el
   * `identityToken` (JWT RS256 verificable contra el JWKS de Apple) más el
   * nombre si es la primera autorización.
   */
  public async loginApple(): Promise<AppleLoginResult> {
    await this.ensureInitialized();
    const { result } = await SocialLogin.login({
      provider: 'apple',
      options: { scopes: ['name', 'email'] },
    });
    if (!result.idToken) {
      throw new Error('Apple no devolvió credenciales.');
    }
    const name = [result.profile?.givenName, result.profile?.familyName]
      .filter(Boolean)
      .join(' ')
      .trim();
    return { identityToken: result.idToken, displayName: name || null };
  }

  private async ensureInitialized(): Promise<void> {
    if (this.initialized) return;
    // Apple solo se registra en iOS: en Android el SDK de Apple no existe y
    // pasarle `apple` al initialize revienta con un error de proveedor Apple
    // que además impide el login de Google.
    const config: Parameters<typeof SocialLogin.initialize>[0] = {
      google: {
        webClientId: environment.googleClientId,
        iOSClientId: environment.googleIosClientId,
        // El id_token debe venir con audiencia = client id web para que el
        // backend lo valide con app.auth.google-client-id.
        iOSServerClientId: environment.googleClientId,
      },
    };
    if (this.platform.isIOS) config.apple = {};
    await SocialLogin.initialize(config);
    this.initialized = true;
  }
}
