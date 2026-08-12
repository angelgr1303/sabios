/**
 * Default (local) environment.
 *
 * - `apiBase` is the canonical key (per SABIOS.md). The legacy `apiHost` /
 *   `apiVersion` keys are kept for compatibility with the network layer that
 *   was scaffolded before the spec landed.
 * - `stripePublishableKey` is the TEST-mode publishable key. Safe to ship to
 *   the client (Stripe.js requires it). The secret key lives only in the
 *   backend `.env`. Rotate before publishing the app.
 */
export const environment = {
  production: false,
  env: 'local',
  apiBase: 'http://localhost:8185',
  apiHost: 'http://localhost:8185',
  apiVersion: 'v1',
  stripePublishableKey:
    'pk_test_51S4JRvIu0bCDbpHEM7rOzdLbonu1p9Q15MoU5acBigSMJoN80VqZIIix9jgUawr4yJgaVVzBE3VbUWhxOYTIccUF00zS0ItS6F',
  // PLACEHOLDER — replace with real VAPID public key from `npx web-push generate-vapid-keys`.
  vapidPublicKey: 'PLACEHOLDER_VAPID_PUBLIC_KEY_REPLACE_ME',
  // Google OAuth Client ID (tipo "Web application") — create at
  // https://console.cloud.google.com. Lo usan el login web (GIS) y el nativo
  // (el plugin lo pasa como serverClientId para que el id_token llegue con
  // esta audiencia y el backend lo valide con la misma propiedad).
  googleClientId: '',
  // Client ID de tipo "iOS" del MISMO proyecto de Google Cloud. Solo lo
  // necesita el SDK nativo de iOS; vacío = botón de Google oculto en iOS.
  googleIosClientId: '',
  // Sign in with Apple. Actívalo cuando la capability "Sign in with Apple"
  // esté habilitada en el App ID (developer.apple.com) — sin eso el diálogo
  // nativo falla. El botón solo se muestra en iOS con el flag a true.
  appleLoginEnabled: false,
  googleLoginEnabled: false, // OFF hasta completar OAuth (G7)
  // Push nativo (APNs/FCM). OFF hasta que exista la key de APNs en Apple y
  // google-services.json de Firebase en android/app — con el flag off la app
  // nunca lanza el diálogo de permiso del SO ni intenta registrarse.
  pushEnabled: false,
  // Google Analytics 4 Measurement ID (G-XXXXXXXXXX). Empty = analytics off.
  gaMeasurementId: '',
  // Native In-App Purchases (SabiCoins) via RevenueCat. `iapEnabled:false` keeps
  // native purchase OFF until store products + RevenueCat are configured —
  // Stripe stays the web-only path. The keys are public SDK keys (safe to ship).
  iapEnabled: false,
  revenueCatApiKeyApple: '',
  revenueCatApiKeyGoogle: '',
  // Native ads (AdMob). `adsEnabled:true` + Google's official TEST unit ids so
  // ads render in the simulator without a real account. Swap to real ids and
  // keep enabled for prod (prod env ships adsEnabled:false until then).
  adsEnabledIos: true,
  adsEnabledAndroid: true,
  admob: {
    bannerIos: 'ca-app-pub-3940256099942544/2934735716',
    bannerAndroid: 'ca-app-pub-3940256099942544/6300978111',
    interstitialIos: 'ca-app-pub-3940256099942544/4411468910',
    interstitialAndroid: 'ca-app-pub-3940256099942544/1033173712',
    rewardedIos: 'ca-app-pub-3940256099942544/1712485313',
    rewardedAndroid: 'ca-app-pub-3940256099942544/5224354917',
  },
};
