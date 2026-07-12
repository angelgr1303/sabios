import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.sabios',
  appName: 'Sabios',
  // Angular 18's application builder emits the app under `www/browser` (the
  // same directory the Cloudflare web deploy serves — see wrangler.toml), so
  // Capacitor's webDir must point there, NOT at `www`.
  webDir: 'www/browser',
  server: {
    androidScheme: 'https',
  },
  // Custom URL scheme `sabios://` is handled at runtime by `@capacitor/app`'s
  // `appUrlOpen` event (see `app.component.ts`). The actual scheme registration
  // lives in the native projects (iOS Info.plist / Android AndroidManifest.xml).
  plugins: {
    SplashScreen: {
      // We hide the splash manually once Angular has booted (see
      // app.component.ts → SplashScreen.hide with a fade), so the native splash
      // never lifts to a blank webview. launchAutoHide:false keeps it up until
      // we explicitly dismiss it.
      launchAutoHide: false,
      launchShowDuration: 3000,
      backgroundColor: '#0b1d3a',
      androidSplashResourceName: 'splash',
      splashFullScreen: true,
      splashImmersive: true,
    },
    Keyboard: {
      resize: 'body',
    },
    PushNotifications: {
      // Show heads-up banner + badge + sound while the app is in foreground.
      presentationOptions: ['badge', 'sound', 'alert'],
    },
    // Capgo OTA: ship JS/asset hotfixes without a full App Store / Play release.
    // autoUpdate pulls the latest bundle for the configured channel on launch;
    // app.component.ts calls notifyAppReady() so a bad bundle auto-rolls back.
    // OFF hasta tener cuenta de Capgo + app registrada (CAPGO_TOKEN): con true
    // y sin app dada de alta el plugin golpea api.capgo.app en cada arranque
    // para nada. Flip a true al registrar la app en el dashboard de Capgo.
    CapacitorUpdater: {
      autoUpdate: false,
      resetWhenUpdate: true,
      directUpdate: true,
    },
    // Route HttpClient/fetch/XHR through the native HTTP stack on device. This
    // bypasses webview CORS, mixed-content (capacitor:// → http://localhost) and
    // ATS-for-localhost, so the app talks to both the local backend (:8185) and
    // prod cleanly. Auth is a JWT bearer header (not cookies), so this is safe.
    CapacitorHttp: {
      enabled: true,
    },
  },
};

export default config;
