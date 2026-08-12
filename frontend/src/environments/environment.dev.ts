// Dev frontend hits the PROD backend (no separate dev API yet — when we
// add api-dev.sabiosporra.com, flip apiBase/apiHost back to it).
// Lives at https://sabios-dev.angel13almansa.workers.dev served by the
// `sabios-dev` Worker (see wrangler.toml [env.dev]).
export const environment = {
  production: false,
  env: 'dev',
  apiBase: 'https://api.sabiosporra.com',
  apiHost: 'https://api.sabiosporra.com',
  apiVersion: 'v1',
  // PLACEHOLDER — replace with real VAPID public key from `npx web-push generate-vapid-keys`.
  vapidPublicKey: 'BCr13cVFME3AQyv1KT5O6GgXHUn_3K8BBcB7EI_R5hfrAH5KcI7JW9p4KtTQ0XBmQO7cE1jyDtBa_NvlL3myUPE',
  // Google OAuth Client ID
  googleClientId: '102695343543-cm3o6m7jq0oeb2r40kkj2soc2ggmvkg0.apps.googleusercontent.com',
  googleLoginEnabled: false,
  // Google Analytics 4 Measurement ID. Keep empty on dev to avoid polluting
  // prod analytics with test traffic.
  gaMeasurementId: '',
  // Native In-App Purchases (SabiCoins) via RevenueCat — see environment.ts.
  iapEnabled: false,
  revenueCatApiKeyApple: '',
  revenueCatApiKeyGoogle: '',
  // Native ads (AdMob) — Google TEST unit ids; enabled on dev for verification.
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
