export const environment = {
  production: true,
  env: 'prod',
  apiBase: 'https://api.sabiosporra.com',
  apiHost: 'https://api.sabiosporra.com',
  apiVersion: 'v1',
  // PLACEHOLDER — replace with real VAPID public key from `npx web-push generate-vapid-keys`.
  vapidPublicKey: 'BCr13cVFME3AQyv1KT5O6GgXHUn_3K8BBcB7EI_R5hfrAH5KcI7JW9p4KtTQ0XBmQO7cE1jyDtBa_NvlL3myUPE',
  // Google OAuth Client ID — set via build/deploy pipeline
  googleClientId: '102695343543-cm3o6m7jq0oeb2r40kkj2soc2ggmvkg0.apps.googleusercontent.com',
  // Google Analytics 4 Measurement ID (GA4 → Admin → Data Streams → Web).
  // Property: sabiosporra.com. Empty = analytics off.
  gaMeasurementId: 'G-G17GLV5CSP',
  // Native In-App Purchases (SabiCoins) via RevenueCat — see environment.ts.
  // Flip iapEnabled:true once App Store / Play products + RevenueCat are live.
  iapEnabled: false,
  revenueCatApiKeyApple: '',
  revenueCatApiKeyGoogle: '',
};
