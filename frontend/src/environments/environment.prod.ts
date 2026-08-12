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
  googleIosClientId: '102695343543-e5t6sks6bb05kica9uhbmmct5b0mbldg.apps.googleusercontent.com',
  // Flip a true cuando la capability "Sign in with Apple" esté activada en el
  // App ID de developer.apple.com (obligatoria para App Review al ofrecer
  // login de Google).
  appleLoginEnabled: true,
  googleLoginEnabled: true,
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
  // Native ads (AdMob), real unit ids (G9 hecha 2026-07-30). Per-platform
  // flags because each flips ONLY when its binary carries the REAL
  // GADApplicationIdentifier / APPLICATION_ID (mixing the test app id with
  // real unit ids serves nothing):
  //  - iOS: flip when the 1.0.1 binary (real App ID ~4029759783) is approved.
  //  - Android: flip when production launches with versionCode 4.
  adsEnabledIos: true,
  adsEnabledAndroid: true,
  admob: {
    bannerIos: 'ca-app-pub-7167111924143466/1715421785',
    bannerAndroid: 'ca-app-pub-7167111924143466/3858635329',
    interstitialIos: 'ca-app-pub-7167111924143466/8472401821',
    interstitialAndroid: 'ca-app-pub-7167111924143466/9569292858',
    rewardedIos: 'ca-app-pub-7167111924143466/3068297835',
    rewardedAndroid: 'ca-app-pub-7167111924143466/1735603088',
  },
};
