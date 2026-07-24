export const environment = {
  production: true,
  env: 'prod',
  apiBase: 'https://api.sabiosporra.com',
  apiHost: 'https://api.sabiosporra.com',
  apiVersion: 'v1',
  // PLACEHOLDER — replace with real VAPID public key from `npx web-push generate-vapid-keys`.
  vapidPublicKey: 'BCr13cVFME3AQyv1KT5O6GgXHUn_3K8BBcB7EI_R5hfrAH5KcI7JW9p4KtTQ0XBmQO7cE1jyDtBa_NvlL3myUPE',
  // Google OAuth Client ID (Web) — usado por GIS en web y como serverClientId
  // del login nativo (el id_token llega con esta audiencia al backend).
  googleClientId: '102695343543-cm3o6m7jq0oeb2r40kkj2soc2ggmvkg0.apps.googleusercontent.com',
  // Client ID de tipo "iOS" del mismo proyecto de Google Cloud (crear en
  // console.cloud.google.com → Credentials → OAuth client ID → iOS, bundle
  // app.sabios). Vacío = botón de Google oculto en la app de iOS.
  googleIosClientId: '',
  // Flip a true cuando la capability "Sign in with Apple" esté activada en el
  // App ID de developer.apple.com (obligatoria para App Review al ofrecer
  // login de Google).
  appleLoginEnabled: false,
  // Push nativo (APNs/FCM). OFF hasta que exista la key de APNs en Apple y
  // google-services.json de Firebase en android/app — con el flag off la app
  // nunca lanza el diálogo de permiso del SO ni intenta registrarse.
  pushEnabled: false,
  // Google Analytics 4 Measurement ID (GA4 → Admin → Data Streams → Web).
  // Property: sabiosporra.com. Empty = analytics off.
  gaMeasurementId: 'G-G17GLV5CSP',
  // Native In-App Purchases (SabiCoins + tiers) via RevenueCat. iOS is LIVE
  // (App Store products + RevenueCat connected 2026-07-23); Android stays
  // hidden until its key lands — the service gates per-platform on the key.
  iapEnabled: true,
  revenueCatApiKeyApple: 'appl_FgngVuSbQXXvbVChzxVfhcTUtvv',
  revenueCatApiKeyGoogle: 'goog_kaoqUvytiREdPAwIdKlcwPSSKxp',
  // Native ads (AdMob). OFF until real AdMob app + unit ids are set; then flip
  // adsEnabled:true and replace the test ids below with the real ones.
  adsEnabled: false,
  admob: {
    bannerIos: 'ca-app-pub-3940256099942544/2934735716',
    bannerAndroid: 'ca-app-pub-3940256099942544/6300978111',
    interstitialIos: 'ca-app-pub-3940256099942544/4411468910',
    interstitialAndroid: 'ca-app-pub-3940256099942544/1033173712',
    rewardedIos: 'ca-app-pub-3940256099942544/1712485313',
    rewardedAndroid: 'ca-app-pub-3940256099942544/5224354917',
  },
};
